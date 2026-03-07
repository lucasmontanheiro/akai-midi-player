export class BeatMachine {
    constructor(audioCtx, destination) {
        this.audioCtx = audioCtx;
        this.destination = destination;
        this.isPlaying = false;
        this.bpm = 120;
        this.currentStep = 0;
        this.nextNoteTime = 0;
        this.lookahead = 25.0;
        this.scheduleAheadTime = 0.1;
        this.timerID = null;

        this.tracks = [
            { name: 'Kick', type: 'drum', instrument: 'kick', steps: new Array(16).fill(0) },
            { name: 'Snare', type: 'drum', instrument: 'snare', steps: new Array(16).fill(0) },
            { name: 'HiHat', type: 'drum', instrument: 'hihat', steps: new Array(16).fill(0) },
            { name: 'Bass', type: 'synth', steps: new Array(16).fill(0), notes: new Array(16).fill(36), accents: new Array(16).fill(0), slides: new Array(16).fill(0) }
        ];

        // Bass Synth Settings
        this.bassSettings = {
            cutoff: 400,
            resonance: 10,
            envMod: 500,
            decay: 0.2,
            accent: 0.5,
            waveform: 'sawtooth'
        };

        this.mainGain = this.audioCtx.createGain();
        this.mainGain.gain.value = 0.7;
        this.mainGain.connect(this.destination);

        // Pre-fill a simple pattern
        this.tracks[0].steps[0] = 1;
        this.tracks[0].steps[4] = 1;
        this.tracks[0].steps[8] = 1;
        this.tracks[0].steps[12] = 1;
        this.tracks[1].steps[4] = 1;
        this.tracks[1].steps[12] = 1;
        this.tracks[2].steps.fill(1);
    }

    setBpm(bpm) {
        this.bpm = bpm;
    }

    toggleStep(trackIndex, stepIndex) {
        this.tracks[trackIndex].steps[stepIndex] = this.tracks[trackIndex].steps[stepIndex] === 0 ? 1 : 0;
        return this.tracks[trackIndex].steps[stepIndex];
    }

    toggleAccent(stepIndex) {
        this.tracks[3].accents[stepIndex] = this.tracks[3].accents[stepIndex] === 0 ? 1 : 0;
        return this.tracks[3].accents[stepIndex];
    }

    toggleSlide(stepIndex) {
        this.tracks[3].slides[stepIndex] = this.tracks[3].slides[stepIndex] === 0 ? 1 : 0;
        return this.tracks[3].slides[stepIndex];
    }

    setBassNote(stepIndex, note) {
        this.tracks[3].notes[stepIndex] = note;
    }

    updateBassSetting(key, value) {
        if (this.bassSettings.hasOwnProperty(key)) {
            this.bassSettings[key] = value;
        }
    }

    nextStep() {
        const secondsPerBeat = 60.0 / this.bpm;
        const secondsPerStep = secondsPerBeat / 4;
        this.nextNoteTime += secondsPerStep;
        this.currentStep = (this.currentStep + 1) % 16;
        
        // Notify UI of step change
        if (this.onStepChange) {
            this.onStepChange(this.currentStep);
        }
    }

    scheduleNote(step, time) {
        this.tracks.forEach((track, index) => {
            if (track.steps[step]) {
                if (track.type === 'drum') {
                    this.playDrum(track.instrument, time);
                } else if (track.type === 'synth') {
                    const isAccented = track.accents ? track.accents[step] : false;
                    this.playBass(track.notes[step], time, isAccented);
                }
            }
        });
    }

    playDrum(instrument, time) {
        switch (instrument) {
            case 'kick': this.playKick(time); break;
            case 'snare': this.playSnare(time); break;
            case 'hihat': this.playHiHat(time); break;
        }
    }

    playKick(time) {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.frequency.setValueAtTime(150, time);
        osc.frequency.exponentialRampToValueAtTime(40, time + 0.1);
        gain.gain.setValueAtTime(1, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5);
        osc.connect(gain);
        gain.connect(this.mainGain);
        osc.start(time);
        osc.stop(time + 0.5);
    }

    playSnare(time) {
        const noise = this.audioCtx.createBufferSource();
        noise.buffer = this.createNoiseBuffer();
        const filter = this.audioCtx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 1000;
        const gain = this.audioCtx.createGain();
        gain.gain.setValueAtTime(0.5, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.mainGain);
        noise.start(time);
        noise.stop(time + 0.2);

        const osc = this.audioCtx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180, time);
        const oscGain = this.audioCtx.createGain();
        oscGain.gain.setValueAtTime(0.3, time);
        oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.1);
        osc.connect(oscGain);
        oscGain.connect(this.mainGain);
        osc.start(time);
        osc.stop(time + 0.1);
    }

    playHiHat(time) {
        const noise = this.audioCtx.createBufferSource();
        noise.buffer = this.createNoiseBuffer();
        const filter = this.audioCtx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 7000;
        const gain = this.audioCtx.createGain();
        gain.gain.setValueAtTime(0.2, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.05);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.mainGain);
        noise.start(time);
        noise.stop(time + 0.05);
    }

    playBass(midiNote, time, accented = false) {
        const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
        const osc = this.audioCtx.createOscillator();
        osc.type = this.bassSettings.waveform;
        osc.frequency.setValueAtTime(freq, time);

        const filter = this.audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = accented ? this.bassSettings.resonance * 1.5 : this.bassSettings.resonance;
        
        const baseCutoff = this.bassSettings.cutoff;
        const modAmount = accented ? this.bassSettings.envMod * 2 : this.bassSettings.envMod;
        filter.frequency.setValueAtTime(baseCutoff, time);
        filter.frequency.exponentialRampToValueAtTime(baseCutoff + modAmount, time + 0.01);
        filter.frequency.exponentialRampToValueAtTime(baseCutoff, time + this.bassSettings.decay);

        const gain = this.audioCtx.createGain();
        const baseGain = accented ? 0.6 : 0.4;
        gain.gain.setValueAtTime(baseGain, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + this.bassSettings.decay);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.mainGain);

        osc.start(time);
        osc.stop(time + this.bassSettings.decay);
    }

    createNoiseBuffer() {
        const bufferSize = this.audioCtx.sampleRate * 2;
        const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
        const output = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }
        return buffer;
    }

    scheduler() {
        while (this.nextNoteTime < this.audioCtx.currentTime + this.scheduleAheadTime) {
            this.scheduleNote(this.currentStep, this.nextNoteTime);
            this.nextStep();
        }
        this.timerID = setTimeout(() => this.scheduler(), this.lookahead);
    }

    start() {
        if (this.isPlaying) return;
        this.isPlaying = true;
        this.currentStep = 0;
        this.nextNoteTime = this.audioCtx.currentTime;
        this.scheduler();
    }

    stop() {
        this.isPlaying = false;
        clearTimeout(this.timerID);
    }

    toggle() {
        if (this.isPlaying) {
            this.stop();
        } else {
            this.start();
        }
        return this.isPlaying;
    }
}
