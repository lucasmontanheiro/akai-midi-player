export class BeatsPlayer {
    constructor(audioCtx, destination) {
        this.audioCtx = audioCtx;
        this.destination = destination;
        this.isPlaying = false;
        this.bpm = 120;
        this.currentStep = 0;
        this.nextNoteTime = 0;
        this.lookahead = 25.0; // How frequently to call scheduling function (in milliseconds)
        this.scheduleAheadTime = 0.1; // How far ahead to schedule audio (in seconds)
        this.timerID = null;
        this.volume = 0.5;

        this.patterns = {
            'Basic 4/4': [
                { instrument: 'kick', steps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
                { instrument: 'snare', steps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
                { instrument: 'hihat', steps: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }
            ],
            'Rock': [
                { instrument: 'kick', steps: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0] },
                { instrument: 'snare', steps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
                { instrument: 'hihat', steps: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] }
            ],
            'Funk': [
                { instrument: 'kick', steps: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0] },
                { instrument: 'snare', steps: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0] },
                { instrument: 'hihat', steps: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }
            ],
            'Hip Hop': [
                { instrument: 'kick', steps: [1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0] },
                { instrument: 'snare', steps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1] },
                { instrument: 'hihat', steps: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }
            ]
        };

        this.currentPattern = 'Basic 4/4';
        this.beatGain = this.audioCtx.createGain();
        this.beatGain.gain.value = this.volume;
        this.beatGain.connect(this.destination);
    }

    setBpm(bpm) {
        this.bpm = bpm;
    }

    setVolume(volume) {
        this.volume = volume;
        this.beatGain.gain.setTargetAtTime(volume, this.audioCtx.currentTime, 0.05);
    }

    setPattern(patternName) {
        if (this.patterns[patternName]) {
            this.currentPattern = patternName;
        }
    }

    nextStep() {
        const secondsPerBeat = 60.0 / this.bpm;
        const secondsPerStep = secondsPerBeat / 4; // 16th notes
        this.nextNoteTime += secondsPerStep;
        this.currentStep = (this.currentStep + 1) % 16;
    }

    scheduleNote(step, time) {
        const pattern = this.patterns[this.currentPattern];
        pattern.forEach(inst => {
            if (inst.steps[step]) {
                this.playInstrument(inst.instrument, time);
            }
        });
    }

    playInstrument(instrument, time) {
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
        osc.frequency.exponentialRampToValueAtTime(40, time + 0.5);

        gain.gain.setValueAtTime(1, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5);

        osc.connect(gain);
        gain.connect(this.beatGain);

        osc.start(time);
        osc.stop(time + 0.5);
    }

    playSnare(time) {
        const noiseBuffer = this.createNoiseBuffer();
        const noiseSource = this.audioCtx.createBufferSource();
        noiseSource.buffer = noiseBuffer;

        const noiseFilter = this.audioCtx.createBiquadFilter();
        noiseFilter.type = 'highpass';
        noiseFilter.frequency.setValueAtTime(1000, time);

        const noiseEnvelope = this.audioCtx.createGain();
        noiseEnvelope.gain.setValueAtTime(1, time);
        noiseEnvelope.gain.exponentialRampToValueAtTime(0.01, time + 0.2);

        noiseSource.connect(noiseFilter);
        noiseFilter.connect(noiseEnvelope);
        noiseEnvelope.connect(this.beatGain);

        const osc = this.audioCtx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(100, time);

        const oscEnvelope = this.audioCtx.createGain();
        oscEnvelope.gain.setValueAtTime(0.7, time);
        oscEnvelope.gain.exponentialRampToValueAtTime(0.01, time + 0.1);

        osc.connect(oscEnvelope);
        oscEnvelope.connect(this.beatGain);

        noiseSource.start(time);
        noiseSource.stop(time + 0.2);
        osc.start(time);
        osc.stop(time + 0.1);
    }

    playHiHat(time) {
        const noiseBuffer = this.createNoiseBuffer();
        const noiseSource = this.audioCtx.createBufferSource();
        noiseSource.buffer = noiseBuffer;

        const noiseFilter = this.audioCtx.createBiquadFilter();
        noiseFilter.type = 'highpass';
        noiseFilter.frequency.setValueAtTime(7000, time);

        const noiseEnvelope = this.audioCtx.createGain();
        noiseEnvelope.gain.setValueAtTime(0.3, time);
        noiseEnvelope.gain.exponentialRampToValueAtTime(0.01, time + 0.05);

        noiseSource.connect(noiseFilter);
        noiseFilter.connect(noiseEnvelope);
        noiseEnvelope.connect(this.beatGain);

        noiseSource.start(time);
        noiseSource.stop(time + 0.05);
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

    toggle() {
        this.isPlaying = !this.isPlaying;
        if (this.isPlaying) {
            this.currentStep = 0;
            this.nextNoteTime = this.audioCtx.currentTime;
            this.scheduler();
            return true;
        } else {
            clearTimeout(this.timerID);
            return false;
        }
    }
}
