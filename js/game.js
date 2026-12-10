// ==========================================
// DOREMIBALL - GAME LOGIC
// ==========================================

export const NOTES = [
    { name: "Do", frequency: 261.63 },
    { name: "Re", frequency: 293.66 },
    { name: "Mi", frequency: 329.63 },
    { name: "Fa", frequency: 349.23 },
    { name: "Sol", frequency: 392.00 },
    { name: "La", frequency: 440.00 },
    { name: "Si", frequency: 493.88 },
    { name: "Do", frequency: 523.25 }
];

const CONFIG = {
    // Toleransi dalam cents. 100 cents = 1 semitone = nada tetangga
    // (Mi<->Fa dan Si<->Do), jadi harus < 100.
    toleranceCents: 50,
    confidenceThreshold: 0.70,

    // Nada benar harus bertahan (ms). Glitch pendek <= graceMs diabaikan.
    holdMs: 200,
    graceMs: 120,

    // Lintasan
    startX: -5.8,
    movementSpeed: 2.2,      // unit/detik saat pemain bersuara
    approachDistance: 0.5,   // jarak berhenti sebelum pusat ring
    exitDistance: 0.5,       // jarak keluar setelah pusat ring
    passingDuration: 0.55,   // detik untuk menembus ring
    hopHeight: 0.18          // lengkung kecil antar ring
};

const ease = t => t * t * (3 - 2 * t);

export function createGame(ball, rings) {

    let currentLevel = 0;
    let score = 0;

    // idle | travel | hold | pass | victory
    let phase = "idle";

    let from = { x: CONFIG.startX, y: 0 };
    let travelProgress = 0;
    let passProgress = 0;

    let correctMs = 0;
    let missMs = 0;

    const byId = id => document.getElementById(id);

    const levelElement = byId("level");
    const targetElement = byId("target-note");
    const scoreElement = byId("score");
    const statusElement = byId("status");
    const victoryElement = byId("victory-screen");

    // ======================================
    // TRACK POINTS
    // ======================================

    function approachPoint(index) {
        const p = rings[index].position;
        return { x: p.x - CONFIG.approachDistance, y: p.y };
    }

    function exitPoint(index) {
        const p = rings[index].position;
        return { x: p.x + CONFIG.exitDistance, y: p.y };
    }

    // Untuk menggambar garis panduan di main.js
    function getTrackPoints() {
        const points = [{ x: CONFIG.startX, y: rings[0].position.y }];

        rings.forEach((_, i) => {
            points.push(approachPoint(i), exitPoint(i));
        });

        return points;
    }

    // ======================================
    // HUD & RING APPEARANCE
    // ======================================

    function updateHUD() {
        levelElement.textContent = currentLevel + 1;
        targetElement.textContent = NOTES[currentLevel].name;
        scoreElement.textContent = score;
    }

    function updateRingAppearance() {
        rings.forEach((ring, index) => {
            const active = index === currentLevel;

            ring.material.emissiveIntensity = active ? 2 : 0.3;
            ring.material.opacity = active ? 1 : 0.55;
            ring.material.transparent = !active;
        });
    }

    // ======================================
    // PITCH VALIDATION
    // ======================================

    function isPitchCorrect(frequency) {
        if (!frequency || frequency <= 0) return false;

        const cents = 1200 * Math.log2(
            frequency / NOTES[currentLevel].frequency
        );

        return Math.abs(cents) <= CONFIG.toleranceCents;
    }

    // ======================================
    // BALL POSITION
    // ======================================

    function placeBallOnTravel() {
        const to = approachPoint(currentLevel);

        // x linear (kecepatan konstan), y halus + lengkung kecil
        ball.position.x = from.x + (to.x - from.x) * travelProgress;

        ball.position.y =
            from.y + (to.y - from.y) * ease(travelProgress) +
            Math.sin(Math.PI * travelProgress) * CONFIG.hopHeight;

        ball.position.z = 0;
    }

    function beginTravel(startPoint) {
        from = { x: startPoint.x, y: startPoint.y };
        travelProgress = 0;
        correctMs = 0;
        missMs = 0;
        phase = "travel";
        placeBallOnTravel();
    }

    // ======================================
    // PHASE TRANSITIONS
    // ======================================

    function start() {
        currentLevel = 0;
        score = 0;

        rings.forEach(ring => { ring.visible = true; });

        victoryElement?.classList.add("hidden");

        beginTravel({ x: CONFIG.startX, y: rings[0].position.y });

        updateHUD();
        updateRingAppearance();

        statusElement.textContent = "Bersuaralah agar bola bergerak, lalu nyanyikan nada Do!";
    }

    function arriveAtTarget() {
        const target = approachPoint(currentLevel);

        ball.position.x = target.x;
        ball.position.y = target.y;

        correctMs = 0;
        missMs = 0;
        phase = "hold";

        statusElement.textContent =
            `Target ${NOTES[currentLevel].name}: nyanyikan nada yang sesuai.`;
    }

    function beginPassing() {
        phase = "pass";
        passProgress = 0;
        score += 100;

        updateHUD();

        statusElement.textContent =
            `Nada ${NOTES[currentLevel].name} benar! Bola melewati lubang.`;
    }

    function nextLevel() {
        const exit = exitPoint(currentLevel);

        currentLevel++;

        if (currentLevel >= NOTES.length) {
            winGame();
            return;
        }

        beginTravel(exit);
        updateHUD();
        updateRingAppearance();

        statusElement.textContent =
            `Target berikutnya: ${NOTES[currentLevel].name}`;
    }

    function winGame() {
        phase = "victory";

        statusElement.textContent = "Selamat! Semua nada berhasil dilewati!";
        victoryElement?.classList.remove("hidden");
    }

    // ======================================
    // PHASE UPDATES
    // ======================================

    function updateTravel(audioData, dt) {
        const to = approachPoint(currentLevel);
        const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;

        if (audioData.voiceDetected) {
            travelProgress = Math.min(
                1,
                travelProgress + (CONFIG.movementSpeed * dt) / length
            );
        }

        placeBallOnTravel();

        if (travelProgress >= 1) arriveAtTarget();
    }

    function updateHold(audioData, dt) {
        const ok =
            audioData.voiceDetected &&
            audioData.confidence >= CONFIG.confidenceThreshold &&
            isPitchCorrect(audioData.frequency);

        if (ok) {
            correctMs += dt * 1000;
            missMs = 0;
        } else {
            missMs += dt * 1000;
            if (missMs > CONFIG.graceMs) correctMs = 0;
        }

        if (correctMs >= CONFIG.holdMs) beginPassing();
    }

    function updatePass(dt) {
        const a = approachPoint(currentLevel);
        const b = exitPoint(currentLevel);

        passProgress = Math.min(1, passProgress + dt / CONFIG.passingDuration);

        ball.position.x = a.x + (b.x - a.x) * ease(passProgress);
        ball.position.y = a.y;
        ball.position.z = 0;

        if (passProgress >= 1) nextLevel();
    }

    // ======================================
    // MAIN UPDATE
    // ======================================

    function update(audioData = {}, deltaTime = 0) {
        switch (phase) {
            case "travel": updateTravel(audioData, deltaTime); break;
            case "hold":   updateHold(audioData, deltaTime);   break;
            case "pass":   updatePass(deltaTime);              break;
        }
    }

    return {
        start,
        update,
        getTrackPoints,

        getState() {
            return {
                currentLevel,
                score,
                phase,
                isPlaying: phase !== "idle" && phase !== "victory",
                isHolding: phase === "hold",
                isPassing: phase === "pass",
                isVictory: phase === "victory",
                holdProgress: Math.min(1, correctMs / CONFIG.holdMs)
            };
        }
    };
}