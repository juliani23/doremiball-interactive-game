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
    toleranceSemitones: 1,

    sampleWindow: 5,
    requiredStableSamples: 3,

    movementSpeed: 2.5,
    passingSpeed: 4,

    startX: -5.8,
    approachDistance: 0.85,

    confidenceThreshold: 0.70
};

export function createGame(ball, rings) {

    let currentLevel = 0;
    let score = 0;

    let isPlaying = false;
    let isHolding = false;
    let isPassing = false;
    let isVictory = false;

    let pitchHistory = [];

    const levelElement =
        document.getElementById("level");

    const targetElement =
        document.getElementById("target-note");

    const scoreElement =
        document.getElementById("score");

    const statusElement =
        document.getElementById("status");

    const victoryElement =
        document.getElementById("victory-screen");

    // ======================================
    // TARGET POSITION
    // ======================================

    function getTargetX(index) {
        return rings[index].position.x;
    }

    function getTargetY(index) {
        return rings[index].position.y;
    }

    function getApproachX(index) {
        return getTargetX(index) -
            CONFIG.approachDistance;
    }

    // ======================================
    // HUD
    // ======================================

    function updateHUD() {

        levelElement.textContent =
            currentLevel + 1;

        targetElement.textContent =
            NOTES[currentLevel].name;

        scoreElement.textContent = score;
    }

    // ======================================
    // RING APPEARANCE
    // ======================================

    function updateRingAppearance() {

        rings.forEach((ring, index) => {

            const active = index === currentLevel;

            ring.material.emissiveIntensity =
                active ? 2 : 0.3;

            ring.material.opacity =
                active ? 1 : 0.55;

            ring.material.transparent = !active;
        });
    }

    // ======================================
    // PITCH VALIDATION
    // ======================================

    function isPitchCorrect(frequency) {

        if (!frequency || frequency <= 0) {
            return false;
        }

        const targetFrequency =
            NOTES[currentLevel].frequency;

        const cents =
            1200 * Math.log2(
                frequency / targetFrequency
            );

        const tolerance =
            CONFIG.toleranceSemitones * 100;

        return Math.abs(cents) <= tolerance;
    }

    // ======================================
    // DIAGONAL PATH
    // ======================================

    function getPathHeight(x, level) {

        const targetX =
            getApproachX(level);

        const targetY =
            getTargetY(level);

        // Level pertama

        if (level === 0) {
            return targetY;
        }

        const previousRing =
            rings[level - 1];

        // Posisi bola setelah keluar ring sebelumnya

        const previousX =
            previousRing.position.x + 0.85;

        const previousY =
            previousRing.position.y;

        const progress = Math.max(
            0,
            Math.min(
                1,
                (x - previousX) /
                (targetX - previousX)
            )
        );

        return previousY +
            (targetY - previousY) * progress;
    }

    // ======================================
    // START GAME
    // ======================================

    function start() {

        currentLevel = 0;
        score = 0;

        isPlaying = true;
        isHolding = false;
        isPassing = false;
        isVictory = false;

        pitchHistory = [];

        ball.position.set(
            CONFIG.startX,
            getTargetY(0),
            0
        );

        rings.forEach(ring => {
            ring.visible = true;
        });

        victoryElement?.classList.add("hidden");

        updateHUD();
        updateRingAppearance();

        statusElement.textContent =
            "Nyanyikan nada Do untuk memulai!";
    }

    // ======================================
    // STOP BEFORE RING
    // ======================================

    function arriveAtTarget() {

        isHolding = true;

        // Hapus sampel nada sebelumnya

        pitchHistory = [];

        // Bola berhenti tepat sebelum ring

        ball.position.x =
            getApproachX(currentLevel);

        ball.position.y =
            getTargetY(currentLevel);

        statusElement.textContent =
            `Target ${NOTES[currentLevel].name}: nyanyikan nada yang sesuai.`;
    }

    // ======================================
    // PASS THROUGH RING
    // ======================================

    function beginPassing() {

        if (isPassing) return;

        isPassing = true;
        isHolding = false;

        score += 100;

        updateHUD();

        statusElement.textContent =
            `Nada ${NOTES[currentLevel].name} benar! Bola melewati lubang.`;
    }

    // ======================================
    // NEXT LEVEL
    // ======================================

    function nextLevel() {

        currentLevel++;

        if (currentLevel >= NOTES.length) {

            winGame();
            return;
        }

        isPassing = false;
        isHolding = false;

        pitchHistory = [];

        updateHUD();
        updateRingAppearance();

        statusElement.textContent =
            `Target berikutnya: ${NOTES[currentLevel].name}`;
    }

    // ======================================
    // VICTORY
    // ======================================

    function winGame() {

        isPlaying = false;
        isHolding = false;
        isPassing = false;
        isVictory = true;

        statusElement.textContent =
            "Selamat! Semua nada berhasil dilewati!";

        victoryElement?.classList.remove("hidden");
    }

    // ======================================
    // MAIN UPDATE
    // ======================================

    function update(audioData, deltaTime) {

        if (!isPlaying || isVictory) return;

        const ring = rings[currentLevel];

        // ==================================
        // PASSING ANIMATION
        // ==================================

        if (isPassing) {

            // Bola menembus bidang ring pada sumbu X

            ball.position.x +=
                CONFIG.passingSpeed * deltaTime;

            // Sejajarkan bola dengan pusat lubang

            ball.position.y = ring.position.y;
            ball.position.z = ring.position.z;

            // Bola sudah keluar dari ring

            if (
                ball.position.x >
                ring.position.x + 0.85
            ) {

                nextLevel();
            }

            return;
        }

        // ==================================
        // MOVEMENT
        // ==================================

        if (audioData.voiceDetected && !isHolding) {

            ball.position.x +=
                CONFIG.movementSpeed * deltaTime;

            // Gerakan diagonal naik

            const pathY = getPathHeight(
                ball.position.x,
                currentLevel
            );

            ball.position.y +=
                (pathY - ball.position.y) *
                Math.min(1, deltaTime * 8);
        }

        // ==================================
        // REACH TARGET
        // ==================================

        if (
            !isHolding &&
            ball.position.x >= getApproachX(currentLevel)
        ) {

            arriveAtTarget();
        }

        // ==================================
        // VALIDATE PITCH
        // ==================================

        if (isHolding && audioData.voiceDetected) {

            if (
                audioData.frequency &&
                audioData.confidence >=
                CONFIG.confidenceThreshold
            ) {

                pitchHistory.push(
                    audioData.frequency
                );

                if (
                    pitchHistory.length >
                    CONFIG.sampleWindow
                ) {

                    pitchHistory.shift();
                }
            }

            const correctSamples =
                pitchHistory.filter(
                    frequency =>
                        isPitchCorrect(frequency)
                );

            if (
                correctSamples.length >=
                CONFIG.requiredStableSamples
            ) {

                beginPassing();
            }
        }
    }

    return {
        start,
        update,

        getState() {
            return {
                currentLevel,
                score,
                isPlaying,
                isHolding,
                isPassing,
                isVictory
            };
        }
    };
}