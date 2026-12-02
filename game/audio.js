// audio.js — procedural WebAudio sound. Zero audio files: every sound is
// synthesised — engine hum, drift noise, start beeps, lap chime, finish
// fanfare. All nodes are created lazily on the first user gesture, so the
// autoplay policy never blocks and headless capture stays silent.
// Written fresh for the full build.
'use strict';

function makeAudio() {
  return {
    ctx: null,
    master: null,
    engineOscA: null,
    engineOscB: null,
    engineGain: null,
    engineFilter: null,
    driftSrc: null,
    driftGain: null,
    muted: false,
  };
}

// Create the audio graph on the first gesture. Safe to call repeatedly.
function audioInit(audio) {
  if (audio.ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.25;
    audio.master.connect(audio.ctx.destination);
    // Engine: two detuned oscillators through a lowpass filter.
    audio.engineOscA = audio.ctx.createOscillator();
    audio.engineOscA.type = 'sawtooth';
    audio.engineOscB = audio.ctx.createOscillator();
    audio.engineOscB.type = 'square';
    audio.engineOscB.detune.value = 9;
    audio.engineFilter = audio.ctx.createBiquadFilter();
    audio.engineFilter.type = 'lowpass';
    audio.engineFilter.frequency.value = 900;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineOscA.connect(audio.engineFilter);
    audio.engineOscB.connect(audio.engineFilter);
    audio.engineFilter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engineOscA.start();
    audio.engineOscB.start();
    return true;
  } catch (err) {
    audio.ctx = null;
    return false;
  }
}

// Engine pitch follows speed, gain follows throttle.
function audioEngine(audio, speedKmh, throttle) {
  if (!audio.ctx || audio.muted) return;
  const f = 55 + speedKmh * 0.55;
  audio.engineOscA.frequency.value = f;
  audio.engineOscB.frequency.value = f * 0.5;
  audio.engineFilter.frequency.value = 500 + speedKmh * 4;
  audio.engineGain.gain.value = 0.05 + throttle * 0.09;
}

// Filtered noise while drifting; call every frame with on/off.
function audioDrift(audio, on) {
  if (!audio.ctx) return;
  if (on && !audio.driftSrc) {
    const len = audio.ctx.sampleRate * 0.5;
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    audio.driftSrc = audio.ctx.createBufferSource();
    audio.driftSrc.buffer = buf;
    audio.driftSrc.loop = true;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    audio.driftGain = audio.ctx.createGain();
    audio.driftGain.gain.value = audio.muted ? 0 : 0.12;
    audio.driftSrc.connect(filter);
    filter.connect(audio.driftGain);
    audio.driftGain.connect(audio.master);
    audio.driftSrc.start();
  } else if (!on && audio.driftSrc) {
    try { audio.driftSrc.stop(); } catch (err) { /* already stopped */ }
    audio.driftSrc = null;
    audio.driftGain = null;
  }
}

function audioBeep(audio, freq, dur, when) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime + (when || 0);
  const osc = audio.ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0.22, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// Start: three low beeps, then a high GO beep.
function audioStart(audio) {
  audioBeep(audio, 440, 0.16, 0);
  audioBeep(audio, 440, 0.16, 0.5);
  audioBeep(audio, 440, 0.16, 1.0);
  audioBeep(audio, 880, 0.4, 1.5);
}

// Lap: short two-note chime.
function audioLap(audio) {
  audioBeep(audio, 660, 0.12, 0);
  audioBeep(audio, 990, 0.18, 0.12);
}

// Finish: four-note fanfare.
function audioFinish(audio) {
  audioBeep(audio, 523, 0.16, 0);
  audioBeep(audio, 659, 0.16, 0.16);
  audioBeep(audio, 784, 0.16, 0.32);
  audioBeep(audio, 1046, 0.4, 0.48);
}

function audioToggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.25;
  return audio.muted;
}
