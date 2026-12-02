// ==========================================
// PITCH DETECTION - YIN ALGORITHM
// ==========================================

export function detectPitch(buffer, sampleRate) {

    const originalSize = buffer.length;

    // ======================================
    // 1. RMS / VOICE DETECTION
    // ======================================

    let mean = 0;

    for (let i = 0; i < originalSize; i++) {
        mean += buffer[i];
    }

    mean /= originalSize;

    let rms = 0;

    for (let i = 0; i < originalSize; i++) {
        const value = buffer[i] - mean;
        rms += value * value;
    }

    rms = Math.sqrt(rms / originalSize);

    if (rms < 0.012) {
        return {
            frequency: null,
            rms,
            confidence: 0,
            voiceDetected: false
        };
    }

    // ======================================
    // 2. DOWNSAMPLING
    // ======================================

    const factor = 4;

    const size = Math.floor(originalSize / factor);

    const data = new Float32Array(size);

    for (let i = 0; i < size; i++) {

        let sum = 0;

        for (let j = 0; j < factor; j++) {
            sum += buffer[i * factor + j];
        }

        data[i] = sum / factor - mean;
    }

    const effectiveRate = sampleRate / factor;

    // ======================================
    // 3. YIN CONFIGURATION
    // ======================================

    const minFrequency = 70;
    const maxFrequency = 800;

    const minTau = Math.floor(
        effectiveRate / maxFrequency
    );

    const maxTau = Math.min(
        Math.ceil(effectiveRate / minFrequency),
        Math.floor(size / 2)
    );

    const difference = new Float32Array(maxTau + 1);

    // ======================================
    // 4. DIFFERENCE FUNCTION
    // ======================================

    for (let tau = minTau; tau <= maxTau; tau++) {

        let sum = 0;

        for (let i = 0; i < size - tau; i++) {

            const delta = data[i] - data[i + tau];

            sum += delta * delta;

        }

        difference[tau] = sum;

    }

    // ======================================
    // 5. CUMULATIVE MEAN NORMALIZED DIFFERENCE
    // ======================================

    const cmnd = new Float32Array(maxTau + 1);

    cmnd[0] = 1;

    let runningSum = 0;

    for (let tau = 1; tau <= maxTau; tau++) {

        runningSum += difference[tau];

        cmnd[tau] = runningSum > 0
            ? difference[tau] * tau / runningSum
            : 1;

    }

    // ======================================
    // 6. FIND FUNDAMENTAL PERIOD
    // ======================================

    const threshold = 0.18;

    let bestTau = -1;

    for (let tau = minTau; tau <= maxTau; tau++) {

        if (cmnd[tau] < threshold) {

            while (
                tau + 1 <= maxTau &&
                cmnd[tau + 1] < cmnd[tau]
            ) {
                tau++;
            }

            bestTau = tau;
            break;

        }

    }

    // Fallback: cari nilai minimum

    if (bestTau === -1) {

        let minimum = Infinity;

        for (let tau = minTau; tau <= maxTau; tau++) {

            if (cmnd[tau] < minimum) {

                minimum = cmnd[tau];
                bestTau = tau;

            }

        }

        if (minimum > 0.30) {

            return {
                frequency: null,
                rms,
                confidence: 0,
                voiceDetected: true
            };

        }

    }

    // ======================================
    // 7. PARABOLIC INTERPOLATION
    // ======================================

    let refinedTau = bestTau;

    if (
        bestTau > minTau &&
        bestTau < maxTau
    ) {

        const left = cmnd[bestTau - 1];
        const center = cmnd[bestTau];
        const right = cmnd[bestTau + 1];

        const denominator =
            left - 2 * center + right;

        if (Math.abs(denominator) > 0.000001) {

            refinedTau +=
                0.5 * (left - right) / denominator;

        }

    }

    // ======================================
    // 8. FREQUENCY
    // ======================================

    const frequency = effectiveRate / refinedTau;

    const confidence = 1 - cmnd[bestTau];

    if (
        !Number.isFinite(frequency) ||
        frequency < minFrequency ||
        frequency > maxFrequency
    ) {

        return {
            frequency: null,
            rms,
            confidence: 0,
            voiceDetected: true
        };

    }

    return {
        frequency,
        rms,
        confidence,
        voiceDetected: true
    };

}