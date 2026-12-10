// ==========================================
// FACE DETECTION - MediaPipe Face Landmarker
// ==========================================

import {
    FaceLandmarker,
    FilesetResolver
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";

const WASM_URL =
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";

const MODEL_URL =
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

const CONFIG = {
    // detectForVideo berjalan sinkron dan memblokir main thread,
    // jadi dibatasi (~30 kali per detik).
    detectIntervalMs: 33,

    // Skor alis = rata-rata browInnerUp, browOuterUpLeft, browOuterUpRight.
    // Alis dianggap naik jika skor > baseline + onDelta,
    // dan dianggap turun lagi jika skor < baseline + offDelta (hysteresis).
    // NILAI INI PERLU DITUNING dengan wajah asli (lihat browScore).
    browOnDelta: 0.25,
    browOffDelta: 0.12,
    browCooldownMs: 600,

    // Baseline mengikuti wajah netral secara perlahan.
    baselineSmoothing: 0.02
};

let landmarker = null;
let lastVideoTime = -1;
let lastDetectAt = 0;

let baseline = null;
let browActive = false;
let lastTriggerAt = 0;

// Objek yang sama dipakai ulang di setiap panggilan.
const data = {
    faceDetected: false,
    landmarks: null,
    browScore: 0,
    browBaseline: 0,
    browRaised: false,
    browTriggered: false   // true hanya pada frame alis baru saja terangkat
};

// ==========================================
// INIT
// ==========================================

export async function initFaceDetection() {

    const vision = await FilesetResolver.forVisionTasks(WASM_URL);

    const options = {
        baseOptions: {
            modelAssetPath: MODEL_URL,
            delegate: "GPU"
        },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: true
    };

    try {
        landmarker = await FaceLandmarker.createFromOptions(vision, options);

    } catch (error) {
        console.warn("Delegate GPU gagal, memakai CPU:", error);

        options.baseOptions.delegate = "CPU";
        landmarker = await FaceLandmarker.createFromOptions(vision, options);
    }
}

// ==========================================
// EYEBROWS
// ==========================================

function readBrowScore(blendshapes) {

    const score = name =>
        blendshapes.categories.find(c => c.categoryName === name)?.score ?? 0;

    return (
        score("browInnerUp") +
        score("browOuterUpLeft") +
        score("browOuterUpRight")
    ) / 3;
}

function updateBrow(blendshapes, now) {

    const score = readBrowScore(blendshapes);

    if (baseline === null) baseline = score;

    const onLevel = baseline + CONFIG.browOnDelta;
    const offLevel = baseline + CONFIG.browOffDelta;

    if (!browActive) {

        if (score > onLevel) {

            browActive = true;

            if (now - lastTriggerAt > CONFIG.browCooldownMs) {
                data.browTriggered = true;
                lastTriggerAt = now;
            }

        } else {
            // Wajah netral: baseline ikut menyesuaikan perlahan
            baseline += (score - baseline) * CONFIG.baselineSmoothing;
        }

    } else if (score < offLevel) {
        browActive = false;
    }

    data.browScore = score;
    data.browBaseline = baseline;
    data.browRaised = browActive;
}

// ==========================================
// DETECT (panggil sekali per frame)
// ==========================================

export function detectFace(video, now = performance.now()) {

    data.browTriggered = false;

    if (!landmarker || video.readyState < 2) return data;

    if (
        now - lastDetectAt < CONFIG.detectIntervalMs ||
        video.currentTime === lastVideoTime
    ) {
        return data;
    }

    lastDetectAt = now;
    lastVideoTime = video.currentTime;

    const result = landmarker.detectForVideo(video, now);

    const landmarks = result.faceLandmarks?.[0];

    if (!landmarks) {
        data.faceDetected = false;
        data.landmarks = null;
        data.browRaised = false;
        browActive = false;
        return data;
    }

    data.faceDetected = true;
    data.landmarks = landmarks;

    const blendshapes = result.faceBlendshapes?.[0];

    if (blendshapes) updateBrow(blendshapes, now);

    return data;
}