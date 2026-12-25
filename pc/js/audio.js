/* 全部音效与背景音乐均由 WebAudio 实时合成，不依赖任何外部音频文件。 */
(function (B) {
  'use strict';

  const midiToFreq = m => 440 * Math.pow(2, (m - 69) / 12);

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.sfxBus = null;
      this.musicBus = null;
      this.enabled = true;
      this.lastPlay = Object.create(null);
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicNext = 0;
      this.scene = 'home';
      this.intensity = 0;
      this.duck = 1;
      this.tracks = this.createTracks();
      this.melody = [
        0, -1, 2, -1, 4, 3, -1, 2,
        -1, 1, 2, -1, 3, 4, -1, 5,
        4, -1, 3, 2, -1, 1, 2, -1,
        0, -1, 2, 3, -1, 4, 3, -1
      ];
      this.scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
      this.chords = [
        [110, 164.81, 220, 261.63],
        [87.31, 130.81, 174.61, 220],
        [130.81, 196, 261.63, 329.63],
        [98, 146.83, 196, 246.94]
      ];
      this.boundTick = this.tickMusic.bind(this);
    }

    init() {
      if (this.ctx) return true;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.enabled ? 0.62 : 0;
        this.master.connect(this.ctx.destination);

        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 5;
        comp.attack.value = 0.004;
        comp.release.value = 0.22;
        comp.connect(this.master);

        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = 0.72;
        this.sfxBus.connect(comp);

        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = 0.5 * (this.duck == null ? 1 : this.duck);
        this.musicBus.connect(comp);
        return true;
      } catch (err) {
        this.ctx = null;
        return false;
      }
    }

    resume() {
      if (!this.init()) return;
      try {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        this.startMusic();
      } catch (err) { /* 忽略浏览器音频限制 */ }
    }

    setEnabled(v) {
      this.enabled = !!v;
      if (this.ctx && this.master) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(this.enabled ? 0.62 : 0, now, 0.03);
        if (this.enabled) this.musicNext = now + 0.12;
      }
    }

    tone(opt) {
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx;
      const when = opt.when == null ? ctx.currentTime : opt.when;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = opt.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, opt.freq), when);
      if (opt.freqEnd) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opt.freqEnd), when + (opt.dur || 0.1));
      }
      const vol = Math.max(0.0001, opt.gain || 0.08);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(vol, when + Math.min(0.015, (opt.dur || 0.1) * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, when + (opt.dur || 0.1));
      osc.connect(g);
      g.connect(opt.bus || this.sfxBus);
      osc.start(when);
      osc.stop(when + (opt.dur || 0.1) + 0.03);
    }

    noise(opt) {
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx;
      const when = opt.when == null ? ctx.currentTime : opt.when;
      const dur = opt.dur || 0.15;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = opt.filter || 'bandpass';
      filter.frequency.value = opt.freq || 900;
      filter.Q.value = opt.q || 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(opt.gain || 0.08, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(opt.bus || this.sfxBus);
      src.start(when);
    }

    sfx(name) {
      if (!this.enabled || !this.ctx) return;
      const now = performance.now();
      let gap = 0;
      if (name.startsWith('shoot')) gap = 36;
      else if (name === 'hit') gap = 30;
      else if (name === 'gold') gap = 48;
      else if (name === 'explode') gap = 95;
      else if (name === 'kill') gap = 45;
      else if (name === 'slash' || name === 'stab' || name === 'spore') gap = 34;
      else if (name === 'orbit') gap = 95;
      else if (name === 'bell') gap = 130;
      else if (name === 'impact_light' || name === 'impact_thrust') gap = 35;
      else if (name === 'impact_heavy') gap = 60;
      else if (name === 'impact_crit') gap = 70;
      else if (name === 'impact_blocked') gap = 80;
      else if (name === 'impact_pop') gap = 50;
      if (gap && this.lastPlay[name] && now - this.lastPlay[name] < gap) return;
      this.lastPlay[name] = now;
      const t = this.ctx.currentTime;
      try {
        switch (name) {
          case 'click':
            this.tone({ freq: 660, freqEnd: 880, type: 'sine', dur: 0.06, gain: 0.07 });
            break;
          case 'buy':
            this.tone({ freq: 740, type: 'triangle', dur: 0.1, gain: 0.1 });
            this.tone({ freq: 988, type: 'triangle', dur: 0.16, gain: 0.09, when: t + 0.08 });
            this.tone({ freq: 1480, type: 'sine', dur: 0.16, gain: 0.04, when: t + 0.08 });
            break;
          case 'merge':
            [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.2, gain: 0.1, when: t + i * 0.07 }));
            break;
          case 'levelup':
            [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone({ freq: f, type: 'sine', dur: 0.34, gain: 0.09, when: t + i * 0.085 }));
            break;
          case 'waveStart':
            this.tone({ freq: 196, freqEnd: 294, type: 'triangle', dur: 0.36, gain: 0.11 });
            this.tone({ freq: 392, type: 'sine', dur: 0.5, gain: 0.06, when: t + 0.16 });
            break;
          case 'waveClear':
            [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.42, gain: 0.085, when: t + i * 0.095 }));
            break;
          case 'boss':
            this.tone({ freq: 98, freqEnd: 55, type: 'sawtooth', dur: 0.95, gain: 0.13 });
            this.tone({ freq: 147, freqEnd: 82, type: 'triangle', dur: 0.9, gain: 0.1 });
            this.noise({ dur: 0.65, gain: 0.1, freq: 180, filter: 'lowpass' });
            break;
          case 'hazard':
            this.tone({ freq: 225, freqEnd: 128, type: 'triangle', dur: 0.46, gain: 0.085 });
            this.tone({ freq: 590, freqEnd: 420, type: 'sine', dur: 0.3, gain: 0.042, when: t + 0.12 });
            this.noise({ dur: 0.3, gain: 0.038, freq: 520, q: 0.7 });
            break;
          case 'bless':
            [659.25, 880, 1174.66].forEach((f, i) => this.tone({ freq: f, type: 'sine', dur: 0.34, gain: 0.06, when: t + i * 0.085 }));
            this.tone({ freq: 329.63, type: 'triangle', dur: 0.5, gain: 0.035 });
            break;
          case 'shoot_gun':
            this.tone({ freq: 620, freqEnd: 240, type: 'square', dur: 0.055, gain: 0.035 });
            break;
          case 'shoot_sling':
            this.tone({ freq: 420, freqEnd: 190, type: 'triangle', dur: 0.09, gain: 0.06 });
            break;
          case 'shoot_staff':
            this.tone({ freq: 720, freqEnd: 1180, type: 'sine', dur: 0.16, gain: 0.06 });
            break;
          case 'shoot_spray':
            this.noise({ dur: 0.08, gain: 0.045, freq: 1500, q: 0.6 });
            break;
          case 'shoot_frost':
            this.tone({ freq: 1680, freqEnd: 980, type: 'sine', dur: 0.07, gain: 0.035 });
            break;
          case 'shoot_thunder':
            this.noise({ dur: 0.12, gain: 0.075, freq: 2600, q: 1.2 });
            this.tone({ freq: 180, freqEnd: 70, type: 'sawtooth', dur: 0.12, gain: 0.05 });
            break;
          case 'shoot_bomb':
            this.tone({ freq: 180, freqEnd: 320, type: 'triangle', dur: 0.12, gain: 0.06 });
            break;
          case 'slash':
            this.noise({ dur: 0.12, gain: 0.09, freq: 1250, q: 0.8 });
            this.tone({ freq: 290, freqEnd: 130, type: 'sine', dur: 0.11, gain: 0.035 });
            break;
          case 'hammer':
            this.tone({ freq: 150, freqEnd: 55, type: 'triangle', dur: 0.19, gain: 0.12 });
            this.noise({ dur: 0.1, gain: 0.08, freq: 340, filter: 'lowpass' });
            break;
          case 'stab':
            this.tone({ freq: 1050, freqEnd: 480, type: 'triangle', dur: 0.055, gain: 0.045 });
            break;
          case 'spear':
            this.tone({ freq: 480, freqEnd: 820, type: 'triangle', dur: 0.09, gain: 0.055 });
            break;
          case 'boomerang':
            this.tone({ freq: 580, freqEnd: 720, type: 'sine', dur: 0.12, gain: 0.045 });
            this.tone({ freq: 660, freqEnd: 420, type: 'sine', dur: 0.12, gain: 0.04, when: t + 0.1 });
            break;
          case 'orbit':
            this.tone({ freq: 860, freqEnd: 1220, type: 'sine', dur: 0.08, gain: 0.032 });
            break;
          case 'bell':
            this.tone({ freq: 740, type: 'sine', dur: 0.32, gain: 0.075 });
            this.tone({ freq: 1110, type: 'triangle', dur: 0.24, gain: 0.035, when: t + 0.015 });
            this.noise({ dur: 0.08, gain: 0.035, freq: 2400, q: 1.2 });
            break;
          case 'shoot_mortar':
            this.tone({ freq: 130, freqEnd: 68, type: 'triangle', dur: 0.18, gain: 0.085 });
            this.noise({ dur: 0.12, gain: 0.045, freq: 380, filter: 'lowpass' });
            break;
          case 'shoot_bow':
            this.tone({ freq: 900, freqEnd: 310, type: 'triangle', dur: 0.14, gain: 0.055 });
            this.noise({ dur: 0.09, gain: 0.03, freq: 2800, q: 1.2 });
            break;
          case 'shoot_void':
            this.tone({ freq: 210, freqEnd: 58, type: 'sine', dur: 0.35, gain: 0.1 });
            this.tone({ freq: 540, freqEnd: 210, type: 'triangle', dur: 0.3, gain: 0.04 });
            break;
          case 'shoot_snare':
            this.tone({ freq: 320, freqEnd: 470, type: 'triangle', dur: 0.12, gain: 0.05 });
            this.noise({ dur: 0.12, gain: 0.04, freq: 900, q: 0.8 });
            break;
          case 'hit':
            this.tone({ freq: 190, freqEnd: 105, type: 'triangle', dur: 0.05, gain: 0.035 });
            break;
          case 'crit':
            this.tone({ freq: 980, freqEnd: 1580, type: 'triangle', dur: 0.1, gain: 0.065 });
            break;
          case 'gold':
            this.tone({ freq: 990, freqEnd: 1480, type: 'sine', dur: 0.06, gain: 0.035 });
            break;
          case 'heal':
            this.tone({ freq: 523.25, freqEnd: 659.25, type: 'sine', dur: 0.16, gain: 0.06 });
            this.tone({ freq: 783.99, type: 'sine', dur: 0.22, gain: 0.035, when: t + 0.08 });
            break;
          case 'hurt':
            this.tone({ freq: 210, freqEnd: 72, type: 'sawtooth', dur: 0.24, gain: 0.12 });
            this.noise({ dur: 0.16, gain: 0.08, freq: 550, q: 0.5 });
            break;
          case 'dodge':
            this.noise({ dur: 0.12, gain: 0.055, freq: 2600, q: 1.4 });
            break;
          case 'dash':
            this.noise({ dur: 0.17, gain: 0.085, freq: 1600, q: 0.55 });
            this.tone({ freq: 420, freqEnd: 1150, type: 'triangle', dur: 0.15, gain: 0.055 });
            break;
          case 'explode':
            this.noise({ dur: 0.34, gain: 0.16, freq: 240, filter: 'lowpass' });
            this.tone({ freq: 130, freqEnd: 42, type: 'triangle', dur: 0.32, gain: 0.15 });
            break;
          case 'kill':
            this.tone({ freq: 520, freqEnd: 800, type: 'triangle', dur: 0.07, gain: 0.035 });
            break;
          case 'spawn':
            this.tone({ freq: 140, freqEnd: 210, type: 'sawtooth', dur: 0.12, gain: 0.025 });
            break;
          case 'win':
            [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.6, gain: 0.1, when: t + i * 0.13 }));
            break;
          case 'lose':
            [392, 329.63, 261.63, 196].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.55, gain: 0.09, when: t + i * 0.16 }));
            break;
          case 'impact_light':
            this.tone({ freq: 660, freqEnd: 520, type: 'triangle', dur: 0.045, gain: 0.045 });
            this.noise({ dur: 0.045, gain: 0.032, freq: 1900, filter: 'highpass' });
            break;
          case 'impact_thrust':
            this.noise({ dur: 0.07, gain: 0.035, freq: 2400, filter: 'bandpass', q: 1.2 });
            this.tone({ freq: 880, freqEnd: 560, type: 'triangle', dur: 0.04, gain: 0.035 });
            break;
          case 'impact_heavy':
            this.tone({ freq: 84, freqEnd: 42, type: 'sine', dur: 0.16, gain: 0.15 });
            this.noise({ dur: 0.11, gain: 0.065, freq: 430, filter: 'lowpass' });
            this.tone({ freq: 2400, type: 'square', dur: 0.022, gain: 0.022 });
            break;
          case 'impact_crit':
            this.tone({ freq: 1568, type: 'triangle', dur: 0.12, gain: 0.05 });
            this.tone({ freq: 2093, type: 'sine', dur: 0.17, gain: 0.042, when: t + 0.035 });
            break;
          case 'impact_blocked':
            this.tone({ freq: 880, freqEnd: 660, type: 'triangle', dur: 0.07, gain: 0.05 });
            this.noise({ dur: 0.055, gain: 0.025, freq: 2600, filter: 'highpass' });
            break;
          case 'impact_pop':
            this.tone({ freq: 430, freqEnd: 240, type: 'sine', dur: 0.095, gain: 0.055 });
            this.noise({ dur: 0.05, gain: 0.022, freq: 1200, filter: 'bandpass' });
            break;
          default:
            break;
        }
      } catch (err) { /* 忽略音频节点异常 */ }
    }

    createTracks() {
      const arpDawn = [69, 72, 76, 72, 69, 72, 76, 72, 69, 72, 76, 79, 76, 72, 69, 72];
      return {
        home: {
          bpm: 76, stepsPerBar: 8, padType: 'triangle', padGain: 1.05, leadType: 'sine', leadGain: 0.05, leadDur: 3.2,
          chords: [[57, 60, 64, 67], [57, 60, 64, 69], [55, 59, 62, 67], [53, 57, 60, 64]],
          melody: [76, -1, 79, -1, 81, -1, 79, 76, -1, 74, 76, -1, 72, -1, -1, -1, 69, -1, 72, -1, 76, -1, 74, 72, -1, 69, 71, -1, 72, -1, -1, -1],
          bass: [45, -1, -1, -1, -1, -1, -1, -1, 41, -1, -1, -1, -1, -1, -1, -1, 43, -1, -1, -1, -1, -1, -1, -1, 40, -1, -1, -1, -1, -1, -1, -1],
          bassType: 'sine', bassGain: 0.034, bassDur: 3.0, hat: [2, 6], hatGain: 0.006, drumLen: 8
        },
        field_dawn: {
          bpm: 112, stepsPerBar: 8, padType: 'triangle', padGain: 0.82, leadType: 'triangle', leadGain: 0.036, leadDur: 1.15,
          chords: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67], [52, 55, 59, 62]],
          melody: [69, 72, 76, 72, 74, 72, 69, -1, 72, 76, 79, 76, 74, 72, 69, -1, 69, 72, 76, 72, 79, 76, 74, 72, 71, 74, 79, 74, 71, 69, -1, -1],
          bass: [45, -1, 45, -1, 45, -1, 45, -1, 41, -1, 41, -1, 41, -1, 41, -1, 43, -1, 43, -1, 43, -1, 43, -1, 40, -1, 40, -1, 40, -1, 40, -1],
          bassType: 'triangle', bassGain: 0.03, bassDur: 1.0, kick: [0, 4], snare: [2, 6], hat: [1, 3, 5, 7], hatHigh: true, drumLen: 8,
          arp: arpDawn, arpGain: 0.014, arpDur: 0.8
        },
        field_night: {
          bpm: 124, stepsPerBar: 8, padType: 'triangle', padGain: 0.64, leadType: 'sawtooth', leadGain: 0.023, leadDur: 1.0,
          chords: [[50, 53, 57, 60], [48, 52, 55, 59], [46, 50, 53, 58], [48, 52, 57, 60]],
          melody: [74, 77, 81, 77, 79, 77, 74, -1, 77, 81, 84, 81, 79, 77, 74, -1, 74, 77, 81, 77, 84, 81, 79, 77, 76, 79, 84, 79, 76, 74, -1, -1],
          bass: [38, -1, 38, -1, 50, -1, 38, -1, 36, -1, 36, -1, 48, -1, 36, -1, 34, -1, 34, -1, 46, -1, 34, -1, 36, -1, 36, -1, 48, -1, 50, -1],
          bassType: 'square', bassGain: 0.022, bassDur: 0.72, kick: [0, 4], snare: [2, 6], hat: [1, 3, 5, 7], hatHigh: true, drumLen: 8,
          arpAlways: true, arp: [74, 77, 81, 77, 79, 77, 74, 77, 74, 77, 81, 84, 81, 77, 74, -1], arpGain: 0.016, arpDur: 0.7
        },
        boss_crown: {
          bpm: 136, stepsPerBar: 8, padType: 'sawtooth', padGain: 0.47, leadType: 'sawtooth', leadGain: 0.027, leadDur: 1.5,
          chords: [[50, 53, 57, 60, 38], [50, 53, 57, 62, 38], [48, 51, 55, 60, 36], [50, 53, 57, 62, 38]],
          melody: [62, -1, 65, -1, 69, -1, 71, -1, 69, -1, 65, -1, 62, -1, -1, -1, 63, -1, 67, -1, 70, -1, 74, -1, 72, -1, 69, -1, 65, -1, -1, -1],
          bass: [38, -1, 38, 38, -1, 38, -1, 38, 36, -1, 36, 36, -1, 36, -1, 36, 38, -1, 38, 38, -1, 38, -1, 38, 38, -1, 41, -1, 38, -1, -1, 38],
          bassType: 'sawtooth', bassGain: 0.024, bassDur: 1.3, kick: [0, 3, 4, 6], snare: [2, 6], hat: [1, 3, 5, 7], hatHigh: true, drumLen: 8, drive: true
        },
        boss_wither: {
          bpm: 154, stepsPerBar: 6, padType: 'triangle', padGain: 0.68, leadType: 'square', leadGain: 0.022, leadDur: 1.6,
          chords: [[38, 50, 53, 57], [38, 50, 56, 60], [36, 48, 51, 55], [37, 49, 52, 56]],
          melody: [74, -1, 77, 74, -1, 72, 74, -1, 77, 81, -1, 78, 76, -1, 72, 76, -1, 72, 73, -1, 76, 80, -1, 76],
          bass: [38, -1, 38, 38, -1, 50, 38, -1, 38, 38, -1, 49, 36, -1, 36, 48, -1, 36, 37, -1, 37, 49, -1, 37],
          bassType: 'square', bassGain: 0.021, bassDur: 1.2, kick: [0, 3], snare: [3], hat: [1, 2, 4, 5], hatHigh: true, drumLen: 6,
          arpAlways: true, arp: [62, 65, 69, 65, 62, 65, 62, 65, 69, 72, 69, 65, 60, 64, 67, 64, 60, 64, 61, 64, 68, 64, 61, 64], arpGain: 0.015, arpDur: 0.7, drive: true
        },
        guard_watch: {
          bpm: 100, stepsPerBar: 8, padType: 'triangle', padGain: 0.85, leadType: 'sine', leadGain: 0.039, leadDur: 2.6,
          chords: [[52, 55, 59, 64], [48, 52, 55, 60], [50, 54, 57, 62], [47, 50, 55, 59]],
          melody: [64, -1, 67, -1, 71, -1, 69, 67, -1, 64, -1, 62, -1, 64, -1, -1, 64, -1, 67, -1, 74, -1, 72, 71, -1, 67, -1, 64, -1, 62, -1, -1],
          bass: [40, -1, -1, -1, 40, -1, -1, -1, 36, -1, -1, -1, 36, -1, -1, -1, 38, -1, -1, -1, 38, -1, -1, -1, 35, -1, -1, -1, 35, -1, -1, -1],
          bassType: 'sine', bassGain: 0.033, bassDur: 2.4, kick: [0, 4], snare: [2, 6], hat: [2, 6], hatGain: 0.009, drumLen: 8,
          bell: true, bellNote: 76, bellSteps: [0]
        },
        guard_siege: {
          bpm: 122, stepsPerBar: 8, padType: 'triangle', padGain: 0.68, leadType: 'triangle', leadGain: 0.029, leadDur: 1.25,
          chords: [[52, 55, 59, 64], [48, 52, 55, 60], [50, 54, 57, 62], [47, 50, 55, 59]],
          melody: [64, 67, 71, 67, 69, 71, 74, 71, 67, 71, 74, 71, 69, 67, 64, -1, 64, 67, 71, 76, 74, 71, 69, 67, 66, 69, 74, 69, 66, 64, -1, -1],
          bass: [40, -1, 40, 40, -1, 40, -1, 40, 36, -1, 36, 36, -1, 36, -1, 36, 38, -1, 38, 38, -1, 38, -1, 38, 35, -1, 35, 35, -1, 35, -1, 35],
          bassType: 'square', bassGain: 0.023, bassDur: 0.9, kick: [0, 3, 4, 6], snare: [2, 6], hat: [1, 3, 5, 7], hatHigh: true, drumLen: 8,
          arp: [64, 67, 71, 67, 64, 67, 71, 67, 64, 67, 71, 74, 71, 67, 64, 67], arpGain: 0.013, arpDur: 0.65, bell: true, bellNote: 76, bellSteps: [0, 4]
        },
        shop_rest: {
          bpm: 68, stepsPerBar: 8, padType: 'triangle', padGain: 1.0, leadType: 'sine', leadGain: 0.04, leadDur: 3.0,
          chords: [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]],
          melody: [72, -1, 76, -1, 79, -1, 76, -1, 74, -1, 72, -1, 71, -1, 72, -1, 69, -1, 72, -1, 76, -1, 79, 76, 74, -1, 72, -1, 67, -1, -1, -1],
          bass: [36, -1, -1, -1, 36, -1, -1, -1, 33, -1, -1, -1, 33, -1, -1, -1, 29, -1, -1, -1, 29, -1, -1, -1, 31, -1, -1, -1, 31, -1, -1, -1],
          bassType: 'sine', bassGain: 0.034, bassDur: 3.0, hat: [2, 6], hatGain: 0.006, drumLen: 8
        }
      };
    }

    setScene(sceneId) {
      if (!this.tracks || !this.tracks[sceneId] || this.scene === sceneId) return;
      this.scene = sceneId;
      this.musicStep = 0;
      this.intensity = 0;
      if (this.ctx) {
        const now = this.ctx.currentTime;
        this.musicNext = now + 0.28;
        if (this.musicBus) {
          const g = this.musicBus.gain;
          g.cancelScheduledValues(now);
          g.setValueAtTime(g.value, now);
          g.linearRampToValueAtTime(0.02, now + 0.12);
          g.linearRampToValueAtTime(0.5 * (this.duck == null ? 1 : this.duck), now + 0.58);
        }
      }
    }

    setIntensity(value) {
      this.intensity = Math.max(0, Math.min(2, Math.round(Number(value) || 0)));
    }

    setDuck(value) {
      this.duck = Math.max(0, Math.min(1, Number(value)));
      if (this.ctx && this.musicBus) {
        const now = this.ctx.currentTime;
        this.musicBus.gain.cancelScheduledValues(now);
        this.musicBus.gain.setTargetAtTime(0.5 * this.duck, now, 0.12);
      }
    }

    startMusic() {
      if (!this.ctx || this.musicTimer) return;
      this.musicNext = this.ctx.currentTime + 0.15;
      this.musicTimer = setInterval(this.boundTick, 120);
    }

    tickMusic() {
      if (!this.ctx) return;
      if (!this.enabled) { this.musicNext = this.ctx.currentTime + 0.1; return; }
      const track = this.tracks[this.scene] || this.tracks.home;
      if (!track) return;
      if (this.musicNext < this.ctx.currentTime - 0.5) this.musicNext = this.ctx.currentTime + 0.08;
      const stepDur = 60 / track.bpm / 2;
      const horizon = this.ctx.currentTime + 0.22;
      while (this.musicNext < horizon) {
        const s = this.musicStep;
        const when = this.musicNext;
        const pos = s % track.stepsPerBar;
        const bar = Math.floor(s / track.stepsPerBar);
        if (pos === 0) {
          const chord = track.chords[bar % track.chords.length];
          this.padChord(chord.map(midiToFreq), when, stepDur * track.stepsPerBar, track.padType, track.padGain);
        }
        const mel = track.melody[s % track.melody.length];
        if (mel >= 0) {
          this.melodyNote(midiToFreq(mel), when, stepDur * (track.leadDur || 2.1), track.leadGain || 0.04, track.leadType || 'triangle');
          if (this.intensity >= 2 && track.drive) {
            this.melodyNote(midiToFreq(mel + 12), when, stepDur * 0.9, (track.leadGain || 0.04) * 0.35, 'triangle');
          }
        }
        const bass = track.bass[s % track.bass.length];
        if (bass >= 0) this.melodyNote(midiToFreq(bass), when, stepDur * (track.bassDur || 1.8), track.bassGain || 0.03, track.bassType || 'sine');
        if (track.arp && (track.arpAlways || this.intensity >= 1)) {
          const arp = track.arp[s % track.arp.length];
          if (arp >= 0) this.melodyNote(midiToFreq(arp), when, stepDur * (track.arpDur || 0.8), (track.arpGain || 0.015) * (this.intensity >= 2 ? 1.25 : 1), 'sine');
        }
        if (track.bell && track.bellSteps && track.bellSteps.includes(pos)) {
          this.melodyNote(midiToFreq(track.bellNote || 76), when, stepDur * 4, 0.022, 'sine');
        }
        const dp = s % (track.drumLen || track.stepsPerBar);
        if (track.kick && track.kick.includes(dp)) {
          this.tone({ freq: 82, freqEnd: 43, type: 'sine', dur: 0.12, gain: track.kickGain || 0.075, when, bus: this.musicBus });
        }
        if (track.snare && track.snare.includes(dp)) {
          this.noise({ dur: 0.075, gain: track.snareGain || 0.03, freq: 1700, filter: 'bandpass', q: 0.7, when, bus: this.musicBus });
        }
        if ((track.hat && track.hat.includes(dp)) || (this.intensity >= 1 && track.hatHigh)) {
          this.noise({ dur: 0.045, gain: track.hatGain || 0.011, freq: 6400, filter: 'highpass', when, bus: this.musicBus });
        }
        this.musicStep++;
        this.musicNext += stepDur;
      }
    }

    padChord(freqs, when, dur, type, gainScale) {
      const ctx = this.ctx;
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type || (i === 0 ? 'sine' : 'triangle');
        osc.frequency.value = f;
        const vol = (i === 0 ? 0.035 : 0.022) * (gainScale == null ? 1 : gainScale);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(vol, when + 0.9);
        g.gain.setValueAtTime(vol, when + dur - 0.9);
        g.gain.linearRampToValueAtTime(0.0001, when + dur + 0.5);
        osc.connect(g);
        g.connect(this.musicBus);
        osc.start(when);
        osc.stop(when + dur + 0.6);
      });
    }

    melodyNote(freq, when, dur, vol, type) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(vol, when + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(when);
      osc.stop(when + dur + 0.05);
    }
  }

  B.SoundEngine = SoundEngine;
  B.audio = new SoundEngine();
})(window.BUD);
