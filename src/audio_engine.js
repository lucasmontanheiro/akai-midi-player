export async function setupAudio() {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    
    // Global synth settings
    const settings = {
        waveform: 'sawtooth',
        filterCutoff: 2000,
        filterResonance: 1,
        attack: 0.05,
        decay: 0.2,
        sustain: 0.4,
        release: 0.8,
        delayTime: 0.3,
        delayFeedback: 0.4,
        delayMix: 0.1,
        reverbMix: 0.2,
        lfoRate: 5,
        lfoAmount: 1000
    };

    let onSettingChangeCallback = null;
    const oscillators = new Map();

    // --- Audio Chain ---
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(settings.filterCutoff, audioCtx.currentTime);

    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(settings.lfoRate, audioCtx.currentTime);
    lfoGain.gain.setValueAtTime(settings.lfoAmount, audioCtx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const delay = audioCtx.createDelay(1.0);
    const delayFeedback = audioCtx.createGain();
    const delayMix = audioCtx.createGain();
    delay.delayTime.setValueAtTime(settings.delayTime, audioCtx.currentTime);
    delayFeedback.gain.setValueAtTime(settings.delayFeedback, audioCtx.currentTime);
    delayMix.gain.setValueAtTime(settings.delayMix, audioCtx.currentTime);
    delay.connect(delayFeedback);
    delayFeedback.connect(delay);

    const reverb = audioCtx.createConvolver();
    const reverbMix = audioCtx.createGain();
    reverbMix.gain.setValueAtTime(settings.reverbMix, audioCtx.currentTime);
    const createReverbBuffer = () => {
        const length = audioCtx.sampleRate * 2.5;
        const buffer = audioCtx.createBuffer(2, length, audioCtx.sampleRate);
        for (let channel = 0; channel < 2; channel++) {
            const data = buffer.getChannelData(channel);
            for (let i = 0; i < length; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2);
            }
        }
        return buffer;
    };
    reverb.buffer = createReverbBuffer();

    const dryGain = audioCtx.createGain();
    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.4, audioCtx.currentTime);

    filter.connect(dryGain);
    filter.connect(delay);
    filter.connect(reverb);
    delay.connect(delayMix);
    reverb.connect(reverbMix);
    dryGain.connect(masterGain);
    delayMix.connect(masterGain);
    reverbMix.connect(masterGain);
    masterGain.connect(audioCtx.destination);

    const handleMIDI = (message) => {
        const [status, data1, data2] = message.data;
        const type = status & 0xf0;

        if (type === 0x90 && data2 > 0) { // Note on
            playNote(data1, data2 / 127);
        } else if (type === 0x80 || (type === 0x90 && data2 === 0)) { // Note off
            stopNote(data1);
        } else if (type === 0xB0) { // Control Change (Knobs)
            handleCC(data1, data2);
        }
    };

    const handleCC = (cc, value) => {
        const normalized = value / 127;
        
        // Akai MPK mini can vary. 70/71 are standard, but 1/2 are often used for modulation/breath.
        if (cc === 70 || cc === 1) { // K1 or Mod Wheel -> LFO Rate
            const rate = 0.1 + (normalized * 19.9);
            updateSetting('lfoRate', rate, true);
        } else if (cc === 71 || cc === 2) { // K2 or Breath -> LFO Amount
            const amount = normalized * 5000;
            updateSetting('lfoAmount', amount, true);
        }
    };

    const playNote = (note, velocity) => {
        if (oscillators.has(note)) stopNote(note);
        const osc = audioCtx.createOscillator();
        const amp = audioCtx.createGain();
        osc.type = settings.waveform;
        osc.frequency.setValueAtTime(440 * Math.pow(2, (note - 69) / 12), audioCtx.currentTime);
        const now = audioCtx.currentTime;
        amp.gain.setValueAtTime(0, now);
        amp.gain.linearRampToValueAtTime(velocity, now + settings.attack);
        amp.gain.exponentialRampToValueAtTime(settings.sustain * velocity + 0.001, now + settings.attack + settings.decay);
        osc.connect(amp);
        amp.connect(filter);
        osc.start();
        oscillators.set(note, { osc, amp });
    };

    const stopNote = (note) => {
        const voice = oscillators.get(note);
        if (voice) {
            const now = audioCtx.currentTime;
            voice.amp.gain.cancelScheduledValues(now);
            voice.amp.gain.setValueAtTime(voice.amp.gain.value, now);
            voice.amp.gain.exponentialRampToValueAtTime(0.001, now + settings.release);
            voice.osc.stop(now + settings.release + 0.1);
            oscillators.delete(note);
        }
    };

    const updateSetting = (key, value, fromMIDI = false) => {
        if (key in settings) {
            settings[key] = value;
            const now = audioCtx.currentTime;
            switch(key) {
                case 'filterCutoff': filter.frequency.setTargetAtTime(value, now, 0.1); break;
                case 'filterResonance': filter.Q.setTargetAtTime(value, now, 0.1); break;
                case 'lfoRate': lfo.frequency.setTargetAtTime(value, now, 0.1); break;
                case 'lfoAmount': lfoGain.gain.setTargetAtTime(value, now, 0.1); break;
                case 'delayMix': delayMix.gain.setTargetAtTime(value, now, 0.1); break;
                case 'delayTime': delay.delayTime.setTargetAtTime(value, now, 0.1); break;
                case 'delayFeedback': delayFeedback.gain.setTargetAtTime(value, now, 0.1); break;
                case 'reverbMix': reverbMix.gain.setTargetAtTime(value, now, 0.1); break;
            }
            if (fromMIDI && onSettingChangeCallback) {
                onSettingChangeCallback(key, value);
            }
        }
    };

    return { 
        context: audioCtx, 
        handleMIDI, 
        updateSetting,
        onSettingChange: (cb) => { onSettingChangeCallback = cb; },
        playNote,
        stopNote
    };
}
