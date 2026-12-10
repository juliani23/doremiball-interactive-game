// ==========================================
// VISUAL EFFECTS - Warna bola & mahkota AR
// ==========================================

import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

// ==========================================
// BALL COLOR (dipicu oleh alis)
// ==========================================

const BALL_COLORS = [
    { color: 0xffdf59, emissive: 0xffc928 },
    { color: 0xff6b9d, emissive: 0xff2d73 },
    { color: 0x5ec8ff, emissive: 0x1a9bff },
    { color: 0x7dffb0, emissive: 0x1fd16b },
    { color: 0xc59bff, emissive: 0x8a4dff }
];

export function createBallColorCycler(ballMaterial, glowMaterial) {

    let index = 0;

    const targetColor = new THREE.Color(BALL_COLORS[0].color);
    const targetEmissive = new THREE.Color(BALL_COLORS[0].emissive);

    return {

        next() {
            index = (index + 1) % BALL_COLORS.length;

            targetColor.set(BALL_COLORS[index].color);
            targetEmissive.set(BALL_COLORS[index].emissive);
        },

        // Transisi warna halus
        update(deltaTime) {
            const k = 1 - Math.exp(-deltaTime * 10);

            ballMaterial.color.lerp(targetColor, k);
            ballMaterial.emissive.lerp(targetEmissive, k);
            glowMaterial.color.lerp(targetColor, k);
        }
    };
}

// ==========================================
// AR CROWN (kanvas 2D di atas video, di bawah scene Three.js)
// ==========================================

const easeOutBack = t => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function drawCrown(ctx, w, h) {

    // Titik (0,0) = tengah dasar mahkota, digambar ke atas
    const x = w / 2;

    ctx.beginPath();
    ctx.moveTo(-x, 0);
    ctx.lineTo(-x, -h * 0.75);
    ctx.lineTo(-x * 0.45, -h * 0.4);
    ctx.lineTo(0, -h);
    ctx.lineTo(x * 0.45, -h * 0.4);
    ctx.lineTo(x, -h * 0.75);
    ctx.lineTo(x, 0);
    ctx.closePath();

    ctx.fillStyle = "#e8c15a";
    ctx.fill();

    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(2, w * 0.018);
    ctx.strokeStyle = "#a8832c";
    ctx.stroke();
}

export function createCrownEffect(video, parent) {

    const canvas = document.createElement("canvas");

    Object.assign(canvas.style, {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        pointerEvents: "none"
    });

    // Di belakang kanvas Three.js, agar bola tetap di depan
    parent.insertBefore(canvas, parent.firstChild);

    const ctx = canvas.getContext("2d");

    let cssWidth = 0;
    let cssHeight = 0;

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        cssWidth = parent.clientWidth;
        cssHeight = parent.clientHeight;

        canvas.width = cssWidth * dpr;
        canvas.height = cssHeight * dpr;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener("resize", resize);

    // Landmark ternormalisasi (0..1 pada frame video) -> koordinat layar.
    // Memperhitungkan object-fit: cover dan transform: scaleX(-1) pada video.
    function toScreen(landmark) {
        const vw = video.videoWidth;
        const vh = video.videoHeight;

        const scale = Math.max(cssWidth / vw, cssHeight / vh);

        const x = (cssWidth - vw * scale) / 2 + landmark.x * vw * scale;
        const y = (cssHeight - vh * scale) / 2 + landmark.y * vh * scale;

        return { x: cssWidth - x, y };
    }

    let pose = null;
    let alpha = 0;
    let popTime = 0;

    function update(face, active, deltaTime) {

        ctx.clearRect(0, 0, cssWidth, cssHeight);

        if (!active) {
            pose = null;
            alpha = 0;
            popTime = 0;
            return;
        }

        if (face.faceDetected && video.videoWidth) {

            const lm = face.landmarks;

            // 234 & 454: tepi pipi kiri/kanan, 10: puncak dahi
            const a = toScreen(lm[234]);
            const b = toScreen(lm[454]);
            const top = toScreen(lm[10]);

            const [left, right] = a.x < b.x ? [a, b] : [b, a];

            const width = Math.hypot(right.x - left.x, right.y - left.y);
            const angle = Math.atan2(right.y - left.y, right.x - left.x);

            // Arah "atas" kepala mengikuti kemiringan wajah
            const up = { x: Math.sin(angle), y: -Math.cos(angle) };

            const target = {
                x: top.x + up.x * width * 0.1,
                y: top.y + up.y * width * 0.1,
                w: width,
                angle
            };

            if (!pose) {
                pose = target;
            } else {
                const k = 1 - Math.exp(-deltaTime * 14);

                pose.x += (target.x - pose.x) * k;
                pose.y += (target.y - pose.y) * k;
                pose.w += (target.w - pose.w) * k;
                pose.angle += (target.angle - pose.angle) * k;
            }

            alpha = Math.min(1, alpha + deltaTime * 4);
            popTime += deltaTime;

        } else {
            alpha = Math.max(0, alpha - deltaTime * 3);
        }

        if (!pose || alpha <= 0) return;

        const pop = easeOutBack(Math.min(1, popTime / 0.6));

        ctx.save();

        ctx.globalAlpha = alpha;
        // Jaga agar mahkota tidak terpotong di tepi atas layar
        ctx.translate(pose.x, Math.max(pose.y, pose.w * 0.3 + 8));
        ctx.rotate(pose.angle);
        ctx.scale(pop, pop);

        drawCrown(ctx, pose.w * 0.7, pose.w * 0.3);

        ctx.restore();
    }

    return { update };
}
// ==========================================
// LEDAKAN PARTIKEL (ring tembus & kemenangan)
// ==========================================

export function createRingBurst(scene, texture) {

    const particles = [];

    return {

        emit(position, color, count = 28) {

            for (let i = 0; i < count; i++) {

                const sprite = new THREE.Sprite(
                    new THREE.SpriteMaterial({
                        map: texture,
                        color,
                        transparent: true,
                        blending: THREE.AdditiveBlending,
                        depthWrite: false
                    })
                );

                const angle = (i / count) * Math.PI * 2;
                const speed = 1.5 + Math.random() * 2;

                sprite.position.copy(position);
                scene.add(sprite);

                particles.push({
                    sprite,
                    life: 1,
                    velocity: new THREE.Vector3(
                        Math.cos(angle) * speed,
                        Math.sin(angle) * speed,
                        (Math.random() - 0.5) * 2
                    )
                });
            }
        },

        update(deltaTime) {

            for (let i = particles.length - 1; i >= 0; i--) {

                const p = particles[i];

                p.life -= deltaTime * 1.2;

                if (p.life <= 0) {
                    scene.remove(p.sprite);
                    p.sprite.material.dispose();
                    particles.splice(i, 1);
                    continue;
                }

                p.velocity.y -= deltaTime * 2.5;
                p.sprite.position.addScaledVector(p.velocity, deltaTime);
                p.sprite.scale.setScalar(0.4 * p.life);
                p.sprite.material.opacity = p.life;
            }
        }
    };
}

// ==========================================
// CONFETTI / SPRINKLE KEMENANGAN
// ==========================================

export function createConfetti(parent) {

    const canvas = document.createElement("canvas");

    Object.assign(canvas.style, {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: "11"
    });

    parent.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    const colors = ["#ff4d4d", "#ff9f43", "#ffe14d", "#4dff88",
        "#4dd2ff", "#b066ff", "#ff66cc"];

    let pieces = [];
    let started = false;
    let time = 0;

    return {

        start() {
            if (started) return;
            started = true;
        },

        update(deltaTime) {

            if (!started) return;

            const width = parent.clientWidth;
            const height = parent.clientHeight;

            if (canvas.width !== width || canvas.height !== height) {
                canvas.width = width;
                canvas.height = height;
            }

            time += deltaTime;

            // Hujan sprinkle selama 6 detik
            if (time < 6) {
                for (let i = 0; i < 5; i++) {
                    pieces.push({
                        x: Math.random() * width,
                        y: -20,
                        vx: (Math.random() - 0.5) * 80,
                        vy: 150 + Math.random() * 200,
                        angle: Math.random() * Math.PI * 2,
                        spin: (Math.random() - 0.5) * 10,
                        color: colors[Math.floor(Math.random() * colors.length)]
                    });
                }
            }

            ctx.clearRect(0, 0, width, height);

            pieces = pieces.filter(p => p.y < height + 20);

            pieces.forEach(p => {
                p.x += p.vx * deltaTime;
                p.y += p.vy * deltaTime;
                p.angle += p.spin * deltaTime;

                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.angle);
                ctx.fillStyle = p.color;
                ctx.fillRect(-7, -3, 14, 6);
                ctx.restore();
            });
        }
    };
}
