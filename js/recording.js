// ==========================================
// DOREMIBALL - RECORDING (VIDEO + AUDIO)
// Merekam tab permainan, kamera, suara mikrofon,
// dan audio game menjadi satu file video WebM.
// ==========================================

let recorder = null;
let captureStream = null;
let mixedAudioContext = null;
let mixedAudioDestination = null;
let chunks = [];
let stopRequested = false;

export async function requestRecordingCapture() {
    if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new Error("Perekaman tab tidak didukung browser ini.");
    }

    // Pilih "This Tab" dan aktifkan "Share tab audio"
    // pada dialog Chrome/Edge agar suara game ikut terekam.
    return navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 30 } },
        audio: true
    });
}

export async function startRecording(tabStream, microphoneStream = null) {
    if (!tabStream?.getVideoTracks?.().length) {
        throw new Error("Stream video tab tidak tersedia.");
    }
    if (typeof MediaRecorder === "undefined") {
        throw new Error("MediaRecorder tidak didukung browser ini.");
    }

    stopRequested = false;
    chunks = [];
    captureStream = tabStream;

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    mixedAudioContext = new AudioContextClass();
    await mixedAudioContext.resume();
    mixedAudioDestination = mixedAudioContext.createMediaStreamDestination();

    // Audio dari tab: lagu kemenangan dan efek suara game.
    const tabAudioTracks = tabStream.getAudioTracks();
    if (tabAudioTracks.length) {
        const source = mixedAudioContext.createMediaStreamSource(
            new MediaStream(tabAudioTracks)
        );
        source.connect(mixedAudioDestination);
    }

    // Audio mikrofon: suara pemain saat bernyanyi.
    if (microphoneStream?.getAudioTracks?.().length) {
        const source = mixedAudioContext.createMediaStreamSource(
            new MediaStream(microphoneStream.getAudioTracks())
        );
        source.connect(mixedAudioDestination);
    }

    const outputStream = new MediaStream([
        ...tabStream.getVideoTracks(),
        ...mixedAudioDestination.stream.getAudioTracks()
    ]);

    const mimeCandidates = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm"
    ];
    const mimeType = mimeCandidates.find(type =>
        MediaRecorder.isTypeSupported(type)
    );

    recorder = new MediaRecorder(
        outputStream,
        mimeType ? { mimeType } : undefined
    );

    recorder.ondataavailable = event => {
        if (event.data?.size > 0) chunks.push(event.data);
    };

    recorder.onerror = event => {
        console.error("Kesalahan perekaman:", event.error || event);
    };

    recorder.onstop = () => {
        const blob = new Blob(chunks, {
            type: recorder?.mimeType || "video/webm"
        });

        if (blob.size > 0) {
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            const timestamp = new Date().toISOString().replace(/[:.]/g, "-");

            link.href = url;
            link.download = `DoReMiBall-${timestamp}.webm`;
            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(() => URL.revokeObjectURL(url), 60000);
            console.info("Video DoReMiBall berhasil disimpan.");
        } else {
            console.warn("Rekaman kosong; tidak ada video yang disimpan.");
        }

        cleanup();
    };

    recorder.start(1000);

    tabStream.getVideoTracks()[0].addEventListener(
        "ended",
        () => stopRecording(),
        { once: true }
    );

    return true;
}

export function stopRecording() {
    if (stopRequested) return;
    stopRequested = true;

    if (recorder && recorder.state !== "inactive") {
        recorder.stop();
    } else {
        cleanup();
    }
}

function cleanup() {
    if (captureStream) {
        captureStream.getTracks().forEach(track => {
            if (track.readyState !== "ended") track.stop();
        });
        captureStream = null;
    }

    if (mixedAudioContext && mixedAudioContext.state !== "closed") {
        mixedAudioContext.close().catch(console.warn);
    }

    mixedAudioContext = null;
    mixedAudioDestination = null;
    recorder = null;
    chunks = [];
}
