export class ChordEngine {
    constructor(audioEngine) {
        this.audioEngine = audioEngine;
        this.isPlaying = false;
        this.bpm = 120;
        this.currentStep = 0;
        this.nextNoteTime = 0;
        this.lookahead = 25.0;
        this.scheduleAheadTime = 0.1;
        this.timerID = null;

        this.currentChordSet = 'House';
        this.currentStyle = 'Basic';
        this.variation = 0;

        this.chordSets = {
            'House': [
                [60, 63, 67, 70], // Cm7
                [65, 68, 72, 75], // Fm7
                [67, 70, 74, 77], // Gm7
                [63, 67, 70, 74]  // Ebmaj7
            ],
            'Jazz': [
                [62, 65, 69, 72], // Dm7
                [67, 71, 74, 77], // G7
                [60, 64, 67, 71], // Cmaj7
                [69, 72, 76, 79]  // Am7
            ],
            'Pop': [
                [60, 64, 67],     // C
                [67, 71, 74],     // G
                [69, 72, 76],     // Am
                [65, 69, 72]      // F
            ]
        };

        this.styles = {
            'Basic': [
                { time: 0, duration: 0.9, velocity: 0.6 }
            ],
            'Arp': [
                { time: 0, duration: 0.2, velocity: 0.7, noteIdx: 0 },
                { time: 0.25, duration: 0.2, velocity: 0.6, noteIdx: 1 },
                { time: 0.5, duration: 0.2, velocity: 0.6, noteIdx: 2 },
                { time: 0.75, duration: 0.2, velocity: 0.5, noteIdx: 3 }
            ],
            'Stab': [
                { time: 0, duration: 0.1, velocity: 0.8 },
                { time: 0.5, duration: 0.1, velocity: 0.7 }
            ]
        };

        this.sequence = new Array(16).fill(null).map((_, i) => i % 4 === 0 ? i / 4 : null);
    }

    setBpm(bpm) {
        this.bpm = bpm;
    }

    setChordSet(set) {
        if (this.chordSets[set]) this.currentChordSet = set;
    }

    setStyle(style) {
        if (this.styles[style]) this.currentStyle = style;
    }

    playChord(chordIdx, time) {
        const chord = this.chordSets[this.currentChordSet][chordIdx];
        if (!chord) return;

        const style = this.styles[this.currentStyle];
        const secondsPerBeat = 60.0 / this.bpm;

        style.forEach(event => {
            const eventTime = time + (event.time * secondsPerBeat);
            const duration = event.duration * secondsPerBeat;
            
            if (event.hasOwnProperty('noteIdx')) {
                const note = chord[event.noteIdx % chord.length];
                this.audioEngine.playNote(note, event.velocity, eventTime);
                this.audioEngine.stopNote(note, eventTime + duration);
            } else {
                chord.forEach(note => {
                    this.audioEngine.playNote(note, event.velocity, eventTime);
                    this.audioEngine.stopNote(note, eventTime + duration);
                });
            }
        });
    }

    nextStep() {
        const secondsPerBeat = 60.0 / this.bpm;
        this.nextNoteTime += secondsPerBeat;
        this.currentStep = (this.currentStep + 1) % 16;
        if (this.onStepChange) this.onStepChange(this.currentStep);
    }

    scheduler() {
        while (this.nextNoteTime < this.audioEngine.context.currentTime + this.scheduleAheadTime) {
            const chordIdx = this.sequence[this.currentStep];
            if (chordIdx !== null) {
                this.playChord(chordIdx, this.nextNoteTime);
            }
            this.nextStep();
        }
        this.timerID = setTimeout(() => this.scheduler(), this.lookahead);
    }

    toggle() {
        this.isPlaying = !this.isPlaying;
        if (this.isPlaying) {
            this.currentStep = 0;
            this.nextNoteTime = this.audioEngine.context.currentTime;
            this.scheduler();
        } else {
            clearTimeout(this.timerID);
        }
        return this.isPlaying;
    }
}
