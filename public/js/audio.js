/**
 * Web Audio Ambient Soundscapes Synthesizer
 * Generates relaxing nature sounds procedurally without any external audio files!
 */

class SoundscapeEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.activeSound = null;
    this.isPlaying = false;
    this.volume = 0.4;
    this.intervalId = null;
    this.nodes = [];
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  stopCurrent() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.nodes.forEach(node => {
      try {
        if (node.stop) node.stop();
        if (node.disconnect) node.disconnect();
      } catch (e) {}
    });
    this.nodes = [];
    this.isPlaying = false;
  }

  playSound(type) {
    this.init();
    this.stopCurrent();
    this.activeSound = type;
    this.isPlaying = true;

    switch (type) {
      case 'birds':
        this.startBirds();
        break;
      case 'rain':
        this.startRain();
        break;
      case 'fire':
        this.startFire();
        break;
      case 'ocean':
        this.startOcean();
        break;
      default:
        break;
    }
  }

  // --- Rain Generator (Pink noise + Lowpass Filter) ---
  startRain() {
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1000, this.ctx.currentTime);

    whiteNoise.connect(filter);
    filter.connect(this.masterGain);
    whiteNoise.start();

    this.nodes.push(whiteNoise, filter);
  }

  // --- Fireplace Generator (Crackles + Low rumble) ---
  startFire() {
    // Low rumble
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(45, this.ctx.currentTime);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(120, this.ctx.currentTime);
    const rumbleGain = this.ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.08, this.ctx.currentTime);

    osc.connect(filter);
    filter.connect(rumbleGain);
    rumbleGain.connect(this.masterGain);
    osc.start();
    this.nodes.push(osc, filter, rumbleGain);

    // Random crackles
    this.intervalId = setInterval(() => {
      if (!this.isPlaying || !this.ctx) return;
      if (Math.random() > 0.4) {
        const crackle = this.ctx.createOscillator();
        const crackleGain = this.ctx.createGain();
        crackle.type = 'triangle';
        crackle.frequency.setValueAtTime(400 + Math.random() * 1200, this.ctx.currentTime);
        crackleGain.gain.setValueAtTime(0.05 + Math.random() * 0.08, this.ctx.currentTime);
        crackleGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.08);

        crackle.connect(crackleGain);
        crackleGain.connect(this.masterGain);
        crackle.start();
        crackle.stop(this.ctx.currentTime + 0.09);
      }
    }, 120);
  }

  // --- Birds Chirp Generator ---
  startBirds() {
    // Gentle background breeze
    this.startRain(); // subtle ambient layer
    if (this.nodes[1]) {
      this.nodes[1].frequency.setValueAtTime(400, this.ctx.currentTime); // make it softer
    }

    const chirp = () => {
      if (!this.isPlaying || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      const startFreq = 2200 + Math.random() * 1200;
      const endFreq = startFreq + (Math.random() > 0.5 ? 600 : -600);
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.12);
      
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.16);
    };

    this.intervalId = setInterval(() => {
      if (Math.random() > 0.45) {
        chirp();
        setTimeout(chirp, 160);
      }
    }, 1800);
  }

  // --- Ocean Waves Generator (Modulated Pink Noise) ---
  startOcean() {
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * 0.1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(300, this.ctx.currentTime);
    filter.Q.setValueAtTime(1.5, this.ctx.currentTime);

    // LFO to simulate waves rolling in and out
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.12, this.ctx.currentTime); // 8-second wave cycle

    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(250, this.ctx.currentTime);

    lfo.connect(filter.frequency);

    const waveGain = this.ctx.createGain();
    waveGain.gain.setValueAtTime(0.18, this.ctx.currentTime);

    noise.connect(filter);
    filter.connect(waveGain);
    waveGain.connect(this.masterGain);

    noise.start();
    lfo.start();

    this.nodes.push(noise, filter, lfo, lfoGain, waveGain);
  }
}

export const soundscapes = new SoundscapeEngine();
