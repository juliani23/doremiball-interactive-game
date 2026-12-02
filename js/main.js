import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

import { startMicrophone, getAudioData } from "./audio.js";
import { createGame, NOTES } from "./game.js";

// ==========================================
// HTML ELEMENTS
// ==========================================

const startButton = document.getElementById("start-button");
const statusText = document.getElementById("status");
const cameraPreview = document.getElementById("camera-preview");
const container = document.getElementById("three-container");

let cameraStream = null;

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

camera.position.set(8, 5.5, 11);
camera.lookAt(0, 0, 0);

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
    color: 0x30394d,
    metalness: 0.4,
    roughness: 0.5
});

const platform = new THREE.Mesh(
    new THREE.BoxGeometry(12.5, 0.25, 3.2),
    platformMaterial
);

platform.position.set(0, -1.5, 0);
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

    edge.position.set(0, -1.32, z);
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
        -1.32,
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

// ==========================================
// RINGS
// ==========================================

const rings = [];

for (let i = 0; i < NOTES.length; i++) {

    // Posisi ring dari kiri ke kanan

    const x = -4.5 + i * 1.28;

    // Setiap ring semakin tinggi

    const y = -0.95 + i * 0.30;

    const material = new THREE.MeshStandardMaterial({
        color: 0xffdf59,
        emissive: 0xffc928,
        emissiveIntensity: 0.3,
        metalness: 0.45,
        roughness: 0.2
    });

    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(
            0.58,
            0.085,
            24,
            96
        ),
        material
    );

    ring.position.set(x, y, 0);

    // PENTING:
    // Ring diputar 90 derajat.
    // Lubang menghadap arah gerakan bola pada sumbu X.

    ring.rotation.y = Math.PI / 2;

    scene.add(ring);
    rings.push(ring);

    // ======================================
    // RING SUPPORT
    // ======================================

    const supportHeight = y - 0.58 + 1.32;

    if (supportHeight > 0) {

        const support = new THREE.Mesh(
            new THREE.BoxGeometry(0.07, supportHeight, 0.07),
            goldMaterial
        );

        support.position.set(
            x,
            -1.32 + supportHeight / 2,
            0
        );

        scene.add(support);
    }

    // ======================================
    // RING LABEL
    // ======================================

    const canvas = document.createElement("canvas");

    canvas.width = 256;
    canvas.height = 128;

    const context = canvas.getContext("2d");

    context.fillStyle = "#ffe47a";
    context.font = "bold 55px Arial";
    context.textAlign = "center";
    context.textBaseline = "middle";

    context.fillText(
        NOTES[i].name.toUpperCase(),
        128,
        64
    );

    const texture = new THREE.CanvasTexture(canvas);

    const label = new THREE.Mesh(
        new THREE.PlaneGeometry(0.8, 0.4),
        new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            side: THREE.DoubleSide
        })
    );

    // Label berada di atas ring
    label.position.set(0, 0.85, 0.12);

    ring.add(label);
}

// ==========================================
// GAME SYSTEM
// ==========================================

const game = createGame(ball, rings);

// ==========================================
// ANIMATION
// ==========================================

const clock = new THREE.Clock();

function animate() {

    requestAnimationFrame(animate);

    const deltaTime = Math.min(
        clock.getDelta(),
        0.05
    );

    const elapsed = clock.elapsedTime;

    const audioData = getAudioData();

    game.update(audioData, deltaTime);

    // Bola berputar

    ball.rotation.x += 0.025;
    ball.rotation.y += 0.025;

    // Ring aktif berdenyut

    const state = game.getState();

    rings.forEach((ring, index) => {

        if (index === state.currentLevel) {

            const pulse =
                1 + Math.sin(elapsed * 4) * 0.035;

            ring.scale.setScalar(pulse);

            ring.material.emissiveIntensity =
                1.5 + Math.sin(elapsed * 4) * 0.5;

        } else {
            ring.scale.setScalar(1);
        }

    });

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
});

// ==========================================
// START GAME
// ==========================================

startButton.addEventListener("click", async () => {

    startButton.disabled = true;

    statusText.textContent =
        "Mengaktifkan kamera dan mikrofon...";

    const cameraReady = await activateCamera();

    if (!cameraReady) {
        startButton.disabled = false;
        return;
    }

    const microphoneResult = await startMicrophone();

    if (!microphoneResult.success) {

        statusText.textContent =
            "Mikrofon gagal diaktifkan.";

        startButton.disabled = false;
        return;
    }

    game.start();

    startButton.style.display = "none";
});