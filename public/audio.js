// Web Audio API placeholder sounds
let audioCtx;
let engineOscillator;
let engineGain;
let audioInitialized = false;

function initAudio() {
    if (audioInitialized) return;

    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContext();

        // Setup Engine Sound (Continuous)
        engineOscillator = audioCtx.createOscillator();
        engineGain = audioCtx.createGain();

        engineOscillator.type = 'sawtooth';
        engineOscillator.frequency.value = 50; // Idle RPM

        engineGain.gain.value = 0; // Muted initially
        engineOscillator.connect(engineGain);
        engineGain.connect(audioCtx.destination);
        engineOscillator.start();

        audioInitialized = true;
    } catch (e) {
        console.warn('Web Audio API not supported', e);
    }
}

function updateEngineSound(speed, maxSpeed) {
    if (!audioInitialized) return;

    // Map speed (0 to maxSpeed) to frequency (50 to 200)
    const ratio = Math.max(0, Math.min(speed / maxSpeed, 1));
    const targetFreq = 50 + (ratio * 150);

    // Smoothly transition frequency
    engineOscillator.frequency.setTargetAtTime(targetFreq, audioCtx.currentTime, 0.1);

    // Volume based on speed, but never completely silent if moving
    const volume = ratio > 0.05 ? 0.05 + (ratio * 0.1) : 0;
    engineGain.gain.setTargetAtTime(volume, audioCtx.currentTime, 0.1);
}

function playPowerupSound() {
    if (!audioInitialized) return;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.1);
    osc.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.3);

    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
}

function playCrashSound() {
    if (!audioInitialized) return;

    // Simple noise burst for crash
    const bufferSize = audioCtx.sampleRate * 0.2; // 200ms
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);

    // Basic lowpass filter
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1000;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    noise.start();
}

// Ensure audio context starts after a user gesture (browser requirement)
document.addEventListener('click', () => {
    if (!audioInitialized) {
        initAudio();
    } else if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}, { once: true });
