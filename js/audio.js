// ==========================================
// AUDIO PROCESSING
// ==========================================

import { detectPitch } from "./pitch-detection.js";

let audioContext;
let analyser;
let microphone;
let audioBuffer;

export async function startMicrophone() {

    try {

        const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false
            }
        });

        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        audioContext = new AudioContextClass();

        await audioContext.resume();

        microphone = audioContext.createMediaStreamSource(stream);

        analyser = audioContext.createAnalyser();

        analyser.fftSize = 4096;
        analyser.smoothingTimeConstant = 0;

        audioBuffer = new Float32Array(analyser.fftSize);

        microphone.connect(analyser);

        return {
            success: true,
            stream
        };

    } catch (error) {

        console.error("Microphone error:", error);

        return {
            success: false,
            error
        };
    }
}

// ==========================================
// READ MICROPHONE
// ==========================================

export function getAudioData() {

    if (!analyser) {
        return {
            frequency: null,
            rms: 0,
            voiceDetected: false
        };
    }

    analyser.getFloatTimeDomainData(audioBuffer);

    return detectPitch(
        audioBuffer,
        audioContext.sampleRate
    );
}