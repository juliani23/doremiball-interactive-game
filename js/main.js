import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

import { startMicrophone, getAudioData } from "./audio.js";
import { createGame, NOTES } from "./game.js";
import { initFaceDetection, detectFace } from "./face-detection.js";
import { createBallColorCycler, createCrownEffect, createRingBurst, createConfetti } from "./visual-effects.js";
import { requestRecordingCapture, startRecording, stopRecording } from "./recording.js";

// ==========================================
// HTML ELEMENTS
// ==========================================

const startButton = document.getElementById("start-button");
const statusText = document.getElementById("status");
const cameraPreview = document.getElementById("camera-preview");
const container = document.getElementById("three-container");
const gameArea = document.getElementById("game-area");

let cameraStream = null;

// ==========================================
// MODE TES TANPA AUDIO (buka halaman dengan ?mock)
// Tahan Spasi = "bernyanyi" dengan nada target yang tepat.
// ==========================================

const MOCK = new URLSearchParams(location.search).has("mock");

let mockHeld = false;

if (MOCK) {

    // Lencana kecil di pojok kiri atas: tanda mode tes aktif.
    // Berubah hijau selama "bernyanyi" (Spasi atau klik-tahan mouse).

    const badge = document.createElement("div");

    badge.textContent = "MODE TES: tahan SPASI atau klik-tahan mouse";

    Object.assign(badge.style, {
        position: "fixed",
        top: "8px",
        left: "8px",
        zIndex: "99",
        padding: "6px 12px",
        borderRadius: "14px",
        font: "bold 12px Arial",
        color: "#fff",
        background: "rgba(0, 0, 0, 0.6)",
        pointerEvents: "none"
    });

    document.body.appendChild(badge);

    const setHeld = held => {
        mockHeld = held;

        badge.style.background = held
            ? "rgba(30, 160, 80, 0.9)"
            : "rgba(0, 0, 0, 0.6)";
    };

    window.addEventListener("keydown", event => {
        if (event.code === "Space") {
            event.preventDefault();
            setHeld(true);
        }
    });

    window.addEventListener("keyup", event => {
        if (event.code === "Space") setHeld(false);
    });

    window.addEventListener("pointerdown", () => setHeld(true));
    window.addEventListener("pointerup", () => setHeld(false));
}

function readAudio() {

    if (!MOCK) return getAudioData();

    const level = game.getState().currentLevel;

    return mockHeld
        ? {
            voiceDetected: true,
            frequency: NOTES[level]?.frequency ?? 0,
            confidence: 1
        }
        : { voiceDetected: false, frequency: null, confidence: 0 };
}

// ==========================================
// WARNA & HELPER VISUAL
// ==========================================

// Satu warna pelangi untuk setiap nada
const NOTE_COLORS = [
    0xff4d4d, 0xff9f43, 0xffe14d, 0x4dff88,
    0x4dd2ff, 0x4d79ff, 0xb066ff, 0xff66cc
];

function hexString(color) {
    return "#" + new THREE.Color(color).getHexString();
}

function createGlowTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;

    const context = canvas.getContext("2d");
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);

    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.4, "rgba(255,255,255,0.35)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");

    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);

    return new THREE.CanvasTexture(canvas);
}

// Label yang selalu menghadap kamera
function createLabelSprite(text, color) {

    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;

    const context = canvas.getContext("2d");

    context.font = "bold 80px Arial";
    context.textAlign = "center";
    context.textBaseline = "middle";

    context.lineWidth = 12;
    context.strokeStyle = "rgba(0, 0, 0, 0.8)";
    context.strokeText(text.toUpperCase(), 128, 64);

    context.fillStyle = hexString(color);
    context.fillText(text.toUpperCase(), 128, 64);

    const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(canvas),
            transparent: true,
            depthTest: false
        })
    );

    sprite.scale.set(2.0, 1.0, 1);

    return sprite;
}

// ==========================================
// CAMERA
// ==========================================

async function activateCamera() {
    try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: "user",
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: false
        });

        cameraPreview.srcObject = cameraStream;
        await cameraPreview.play();

        return true;

    } catch (error) {
        console.error(error);
        statusText.textContent = "Kamera gagal diaktifkan.";
        return false;
    }
}

// ==========================================
// THREE.JS SCENE
// ==========================================

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
    42,
    container.clientWidth / container.clientHeight,
    0.1,
    100
);

// Kamera dari arah serong depan.
// Sudut ini memperlihatkan lubang dan kedalaman ring.

camera.position.set(0, 2.2, 11);
camera.lookAt(0, 0, 0);

// Posisi kamera akhir dihitung otomatis oleh fitCamera() agar
// seluruh lintasan pas di area permainan (lihat bagian CAMERA FIT).

// ==========================================
// RENDERER
// ==========================================

const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true
});

renderer.setSize(
    container.clientWidth,
    container.clientHeight
);

renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 2)
);

renderer.setClearColor(0x000000, 0);

container.appendChild(renderer.domElement);

// ==========================================
// LIGHTING
// ==========================================

scene.add(
    new THREE.AmbientLight(0xffffff, 1.8)
);

const mainLight = new THREE.DirectionalLight(
    0xffffff,
    2.5
);

mainLight.position.set(-4, 8, 8);
scene.add(mainLight);

const pointLight = new THREE.PointLight(
    0xffdf59,
    2,
    15
);

pointLight.position.set(0, 4, 4);
scene.add(pointLight);

// ==========================================
// PLATFORM
// ==========================================

const platformMaterial = new THREE.MeshStandardMaterial({
    color: 0x1b2340,
    metalness: 0.3,
    roughness: 0.5,
    transparent: true,
    opacity: 0.78
});

const platform = new THREE.Mesh(
    new THREE.BoxGeometry(12.5, 0.25, 3.2),
    platformMaterial
);

platform.position.set(0, -1.85, 0);
scene.add(platform);

// ==========================================
// PLATFORM EDGES
// ==========================================

const goldMaterial = new THREE.MeshStandardMaterial({
    color: 0xffdf59,
    emissive: 0xffc928,
    emissiveIntensity: 1
});

function createEdge(z) {
    const edge = new THREE.Mesh(
        new THREE.BoxGeometry(12.5, 0.08, 0.08),
        goldMaterial
    );

    edge.position.set(0, -1.67, z);
    scene.add(edge);
}

createEdge(-1.6);
createEdge(1.6);

// ==========================================
// PLATFORM MARKERS
// ==========================================

for (let i = 0; i < 25; i++) {
    const marker = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.025, 3),
        new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.3
        })
    );

    marker.position.set(
        -6 + i * 0.5,
        -1.67,
        0
    );

    scene.add(marker);
}

// ==========================================
// BALL
// ==========================================

const ballMaterial = new THREE.MeshStandardMaterial({
    color: 0xffdf59,
    emissive: 0xffc928,
    emissiveIntensity: 1.8,
    metalness: 0.3,
    roughness: 0.2
});

const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 48, 48),
    ballMaterial
);

ball.position.set(-5.8, -0.95, 0);
ball.scale.setScalar(1.35);
scene.add(ball);

// Ball glow

const ballGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 32, 32),
    new THREE.MeshBasicMaterial({
        color: 0xffdf59,
        transparent: true,
        opacity: 0.15,
        depthWrite: false
    })
);

ball.add(ballGlow);

// Warna bola yang berganti saat alis diangkat

const ballColors = createBallColorCycler(
    ballMaterial,
    ballGlow.material
);

// ==========================================
// BALL TRAIL
// ==========================================

const TRAIL_LENGTH = 16;

const trailHistory = [];
const trailTexture = createGlowTexture();

const trail = [];

for (let i = 0; i < TRAIL_LENGTH; i++) {

    const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: trailTexture,
            color: 0xffdf59,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        })
    );

    sprite.visible = false;

    scene.add(sprite);
    trail.push(sprite);
}

function updateTrail() {

    trailHistory.unshift(ball.position.clone());

    if (trailHistory.length > TRAIL_LENGTH * 2) trailHistory.pop();

    trail.forEach((sprite, i) => {

        const source = trailHistory[
            Math.min((i + 1) * 2, trailHistory.length - 1)
        ];

        sprite.position.copy(source);

        const t = 1 - i / TRAIL_LENGTH;

        sprite.scale.setScalar(0.15 + 0.6 * t);
        sprite.material.opacity = 0.35 * t;
        sprite.material.color.copy(ballMaterial.color);

        // Saat bola diam, jejak menumpuk; sembunyikan
        sprite.visible =
            sprite.position.distanceTo(ball.position) > 0.05;
    });
}

// ==========================================
// RINGS
// ==========================================

const rings = [];
const labels = [];

for (let i = 0; i < NOTES.length; i++) {

    // Posisi ring dari kiri ke kanan.
    // Jarak 1.4 memberi ruang untuk lintasan antar ring.

    const x = -4.6 + i * 1.4;

    // Setiap ring semakin tinggi

    const y = -0.95 + i * 0.30;

    const noteColor = NOTE_COLORS[i];

    const material = new THREE.MeshStandardMaterial({
        color: noteColor,
        emissive: noteColor,
        emissiveIntensity: 0.3,
        metalness: 0.45,
        roughness: 0.2
    });

    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(
            0.66,
            0.13,
            24,
            96
        ),
        material
    );

    ring.position.set(x, y, 0);

    // PENTING:
    // Ring diputar 90 derajat.
    // Lubang menghadap arah gerakan bola pada sumbu X.

    // Sedikit diputar ke arah pemain agar bentuk ring jelas
    ring.rotation.y = 1.0;

    scene.add(ring);
    rings.push(ring);

    // ======================================
    // RING SUPPORT
    // ======================================

    const supportHeight = y - 0.66 + 1.67;

    if (supportHeight > 0) {

        const support = new THREE.Mesh(
            new THREE.BoxGeometry(0.07, supportHeight, 0.07),
            new THREE.MeshStandardMaterial({
                color: noteColor,
                emissive: noteColor,
                emissiveIntensity: 0.6
            })
        );

        support.position.set(
            x,
            -1.67 + supportHeight / 2,
            0
        );

        scene.add(support);
    }

    // ======================================
    // GLOW PAD DI LANTAI
    // ======================================

    const pad = new THREE.Mesh(
        new THREE.CircleGeometry(0.45, 40),
        new THREE.MeshBasicMaterial({
            color: noteColor,
            transparent: true,
            opacity: 0.5,
            side: THREE.DoubleSide,
            depthWrite: false
        })
    );

    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, -1.66, 0);
    scene.add(pad);

    // ======================================
    // RING LABEL (sprite, selalu menghadap kamera)
    // ======================================

    const label = createLabelSprite(NOTES[i].name, noteColor);

    label.position.set(x, y + 1.15, 0);
    scene.add(label);
    labels.push(label);
}

// ==========================================
// GAME SYSTEM
// ==========================================

const game = createGame(ball, rings);

// ==========================================
// TRACK GUIDE LINE
// ==========================================

const guidePoints = game.getTrackPoints()
    .map(p => new THREE.Vector3(p.x, p.y, 0));

const guide = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(guidePoints),
    new THREE.LineDashedMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.35,
        dashSize: 0.12,
        gapSize: 0.1
    })
);

guide.computeLineDistances();
scene.add(guide);

// ==========================================
// CAMERA FIT
// Menyesuaikan jarak kamera otomatis agar seluruh lintasan
// pas di area permainan, berapa pun ukuran layarnya.
// ==========================================

const VIEW_DIRECTION = new THREE.Vector3(0, 2.2, 11).normalize();

const fitBox = new THREE.Box3();

scene.updateMatrixWorld(true);

[platform, ...rings, ...labels].forEach(object => {
    fitBox.expandByObject(object);
});

function fitCamera() {

    const center = fitBox.getCenter(new THREE.Vector3());
    const { min, max } = fitBox;

    const corners = [];

    for (const x of [min.x, max.x]) {
        for (const y of [min.y, max.y]) {
            for (const z of [min.z, max.z]) {
                corners.push(new THREE.Vector3(x, y, z));
            }
        }
    }

    const fits = distance => {

        camera.position.copy(center).addScaledVector(VIEW_DIRECTION, distance);
        camera.lookAt(center);
        camera.updateMatrixWorld();

        return corners.every(corner => {
            const p = corner.clone().project(camera);
            return Math.abs(p.x) <= 0.98 && Math.abs(p.y) <= 0.95;
        });
    };

    let near = 2;
    let far = 80;

    for (let i = 0; i < 30; i++) {
        const middle = (near + far) / 2;

        if (fits(middle)) far = middle;
        else near = middle;
    }

    fits(far);
}

fitCamera();

// ==========================================
// FACE DETECTION & CROWN
// ==========================================

const crown = createCrownEffect(cameraPreview, gameArea);

// Model dimuat di latar belakang. Game tetap bisa dimainkan
// walaupun deteksi wajah gagal dimuat.

initFaceDetection().catch(error => {
    console.warn("Face detection gagal dimuat:", error);
});

// ==========================================
// ANIMATION
// ==========================================

const clock = new THREE.Clock();

const burst = createRingBurst(scene, createGlowTexture());
let lastLevel = 0;
const confetti = createConfetti(document.querySelector(".game-screen"));

const victoryScreen = document.getElementById("victory-screen");

// "Main Lagi" memuat ulang halaman agar semua kondisi kembali ke awal
document.getElementById("replay-button")
    .addEventListener("click", () => location.reload());

// ==========================================
// LAGU KEMENANGAN (Do sampai Do tinggi)
// ==========================================

const NOTE_DURATION = 0.35; // detik per nada

let songContext = null;
let songStart = null;

// Dipanggil saat tombol Start diklik, karena browser hanya
// mengizinkan suara setelah ada klik dari pemain
function prepareSong() {
    songContext = songContext || new AudioContext();
    songContext.resume();
}

function playVictorySong() {

    if (!songContext || songStart !== null) return;

    songStart = songContext.currentTime + 0.5;

    NOTES.forEach((note, i) => {

        const time = songStart + i * NOTE_DURATION;

        const oscillator = songContext.createOscillator();
        const volume = songContext.createGain();

        oscillator.type = "triangle";
        oscillator.frequency.value = note.frequency;

        // Nada terakhir dibuat lebih panjang
        const length = i === NOTES.length - 1 ? 1.2 : NOTE_DURATION;

        volume.gain.setValueAtTime(0.0001, time);
        volume.gain.exponentialRampToValueAtTime(0.3, time + 0.03);
        volume.gain.exponentialRampToValueAtTime(0.0001, time + length);

        oscillator.connect(volume).connect(songContext.destination);
        oscillator.start(time);
        oscillator.stop(time + length);
    });
}

// Nomor ring yang sedang "bernyanyi", atau -1 kalau tidak ada
function songRing() {

    if (songStart === null) return -1;

    const i = Math.floor(
        (songContext.currentTime - songStart) / NOTE_DURATION
    );

    return i >= 0 && i < NOTES.length ? i : -1;
}

// Efek mantul saat bola menunggu nada yang benar
let gameStarted = false;
let recordingStopTimer = null;
let bounceOffset = 0;
let bounceTime = 0;
const lastBallPosition = new THREE.Vector3();

function applyBounce(deltaTime, isVictory) {

    // Bola dianggap menunggu kalau hampir tidak bergerak
    const speed = ball.position.distanceTo(lastBallPosition) /
        Math.max(deltaTime, 0.001);

    lastBallPosition.copy(ball.position);

    const waiting = gameStarted && !isVictory && speed < 0.2;

    bounceTime = waiting ? bounceTime + deltaTime : 0;

    const target = waiting
        ? Math.abs(Math.sin(bounceTime * 5)) * 0.45
        : 0;

    bounceOffset = waiting
        ? target
        : bounceOffset * Math.exp(-deltaTime * 12);

    ball.position.y += bounceOffset;
}

// ==========================================
// METERAN NADA
// ==========================================

// Samakan dengan toleransi di game.js (satuan: cent, 100 cent = setengah nada)
const TOLERANCE_CENTS = 50;
const METER_RANGE = 300;

const meterDot = document.getElementById("pitch-dot");
const meterHint = document.getElementById("pitch-hint");
const meterZone = document.getElementById("pitch-zone");

meterZone.style.height = (TOLERANCE_CENTS / METER_RANGE * 100) + "%";

function updatePitchMeter(audio, state) {

    const target = NOTES[state.currentLevel]?.frequency;
    const active = audio.voiceDetected && audio.frequency > 0 && target;

    meterDot.style.opacity = active ? "1" : "0.25";

    if (!active) {
        meterDot.style.bottom = "50%";
        meterHint.textContent = "Bernyanyilah";
        return;
    }

    const cents = 1200 * Math.log2(audio.frequency / target);
    const clamped = Math.max(-METER_RANGE, Math.min(METER_RANGE, cents));

    meterDot.style.bottom = (50 + clamped / METER_RANGE * 50) + "%";

    meterHint.textContent =
        Math.abs(cents) <= TOLERANCE_CENTS ? "Pas!" :
        cents < 0 ? "Naikkan ▲" : "Turunkan ▼";
}

function animate() {

    requestAnimationFrame(animate);

    const deltaTime = Math.min(
        clock.getDelta(),
        0.05
    );

    const elapsed = clock.elapsedTime;

    const audioData = readAudio();

    // Lepas dulu efek mantul supaya logika game.js tidak terganggu
    ball.position.y -= bounceOffset;

    game.update(audioData, deltaTime);

    applyBounce(deltaTime, game.getState().isVictory);

    // Bola berputar

    ball.rotation.x += 0.025;
    ball.rotation.y += 0.025;

    updateTrail();

    const state = game.getState();

    // Deteksi wajah: alis mengganti warna bola,
    // mahkota muncul saat permainan dimenangkan

    const face = detectFace(cameraPreview);

    if (face.browTriggered) {
        ballColors.next();
    }

    ballColors.update(deltaTime);

    crown.update(face, state.isVictory, deltaTime);

    // Hanya ring target yang menyala; ring lain diredupkan
    rings.forEach((ring, index) => {

        const active = index === state.currentLevel && !state.isVictory;
        const passed = index < state.currentLevel || state.isVictory;

        ring.scale.setScalar(
            active ? 1.15 + Math.sin(elapsed * 4) * 0.05 : 1
        );

        ring.material.emissiveIntensity =
            active ? 1.3 + Math.sin(elapsed * 4) * 0.4 : passed ? 0.7 : 0.1;

        ring.material.transparent = true;
        ring.material.opacity = active || passed ? 1 : 0.5;

        // Ring membesar mengikuti lagu kemenangan
        if (index === songRing()) {
            ring.scale.setScalar(1.3);
            ring.material.emissiveIntensity = 2;
        }
    });

    // Efek ledakan saat ring berhasil ditembus
    if (state.currentLevel > lastLevel) {
        burst.emit(rings[lastLevel].position, NOTE_COLORS[lastLevel]);
    }
    lastLevel = state.currentLevel;

    // Perayaan menang
    if (state.isVictory) {
        victoryScreen.classList.remove("hidden");
        confetti.start();
        playVictorySong();

        // Tunggu lagu kemenangan selesai sebelum menyimpan video.
        if (recordingStopTimer === null) {
            recordingStopTimer = setTimeout(() => {
                stopRecording();
                statusText.textContent =
                    "Permainan selesai. Video sedang disimpan...";
            }, 5000);
        }
    }

    confetti.update(deltaTime);

    burst.update(deltaTime);
    updatePitchMeter(audioData, state);

    renderer.render(scene, camera);
}

animate();

// ==========================================
// RESPONSIVE
// ==========================================

window.addEventListener("resize", () => {

    const width = container.clientWidth;
    const height = container.clientHeight;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    renderer.setSize(width, height);

    fitCamera();
});

// ==========================================
// START GAME
// ==========================================

startButton.addEventListener("click", async () => {

    startButton.disabled = true;
    prepareSong();

    statusText.textContent =
        "Pilih tab DoReMiBall untuk mulai merekam...";

    let tabStream = null;

    // Screen/tab capture harus diminta langsung dari klik pengguna.
    try {
        tabStream = await requestRecordingCapture();
    } catch (error) {
        console.error("Izin perekaman tab ditolak/gagal:", error);
        statusText.textContent =
            "Perekaman dibatalkan. Izinkan perekaman tab untuk melanjutkan.";
        startButton.disabled = false;
        return;
    }

    statusText.textContent = "Mengaktifkan kamera...";

    const cameraReady = await activateCamera();

    if (!cameraReady) {
        tabStream.getTracks().forEach(track => track.stop());
        startButton.disabled = false;
        return;
    }

    const microphoneResult = MOCK
        ? { success: true, stream: null }
        : await startMicrophone();

    if (!microphoneResult.success) {
        statusText.textContent = "Mikrofon gagal diaktifkan.";
        tabStream.getTracks().forEach(track => track.stop());
        startButton.disabled = false;
        return;
    }

    try {
        await startRecording(tabStream, microphoneResult.stream);
    } catch (error) {
        console.error("Perekaman gagal dimulai:", error);
        statusText.textContent = "Perekaman gagal dimulai.";
        tabStream.getTracks().forEach(track => track.stop());
        startButton.disabled = false;
        return;
    }

    game.start();
    gameStarted = true;
    recordingStopTimer = null;

    startButton.style.display = "none";
    statusText.textContent =
        "REC ● Permainan sedang direkam. Nyanyikan nada Do!";
});
