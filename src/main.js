import { setupMIDI } from './midi_handler.js';
import { setupAudio } from './audio_engine.js';
import { startRecording, stopRecording, exportMP3, handleRecordEvent } from './recorder.js';
import { setupTheory } from './theory_controller.js';
import { BeatsPlayer } from './beat_player.js';
import { BeatMachine } from './beat_machine.js';
import { ChordEngine } from './chord_engine.js';

const statusEl = document.getElementById('status');
const recordBtn = document.getElementById('record-btn');
const stopBtn = document.getElementById('stop-btn');
const exportBtn = document.getElementById('export-btn');
const refreshMidiBtn = document.getElementById('refresh-midi-btn');
const logEl = document.getElementById('midi-log');

let midiAccess = null;
let audioEngine = null;
let beatsPlayer = null;
let beatMachine = null;
let chordEngine = null;

function log(message) {
    const time = new Date().toLocaleTimeString();
    logEl.innerText = `[${time}] ${message}\n` + logEl.innerText.split('\n').slice(0, 10).join('\n');
}

async function init() {
    try {
        log('Initializing...');
        
        // Initialize MIDI
        const { access, onMIDIMessage, onMIDIConnection } = await setupMIDI();
        midiAccess = access;

        // Check for existing inputs
        const initialInputs = Array.from(midiAccess.inputs.values());
        if (initialInputs.length > 0) {
            updateStatus('connected', `Connected: ${initialInputs.map(i => i.name).join(', ')}`);
        } else {
            updateStatus('disconnected', 'No MIDI devices detected.');
        }

        // Initialize Audio (will resume context on first click if needed)
        audioEngine = await setupAudio();

        // Initialize Beats Player
        beatsPlayer = new BeatsPlayer(audioEngine.context, audioEngine.context.destination);

        // Initialize Beat Machine (T-8 Style)
        beatMachine = new BeatMachine(audioEngine.context, audioEngine.context.destination);
        setupBeatMachineUI();

        // Initialize Chord Sequencer (J-6 Style)
        chordEngine = new ChordEngine(audioEngine);
        setupChordSequencerUI();

        // Set up MIDI message handling
        onMIDIMessage((message) => {
            const [status, data1, data2] = message.data;
            const type = status & 0xf0;

            if (type === 0x90 && data2 > 0) {
                log(`MIDI: Note On ${data1}, Vel ${data2}`);
            } else if (type === 0x80 || (type === 0x90 && data2 === 0)) {
                log(`MIDI: Note Off ${data1}`);
            } else if (type === 0xB0) {
                log(`MIDI: Knob (CC) ${data1}, Val ${data2}`);
            } else {
                log(`MIDI: Other ${status}, ${data1}, ${data2}`);
            }
            
            // Route MIDI to audio engine
            audioEngine.handleMIDI(message);

            // Record MIDI data
            handleRecordEvent(message);
        });

        // Listen for connection changes
        onMIDIConnection((event) => {
            const currentInputs = Array.from(midiAccess.inputs.values());
            if (currentInputs.length > 0) {
                updateStatus('connected', `Connected: ${currentInputs.map(i => i.name).join(', ')}`);
            } else {
                updateStatus('disconnected', 'No MIDI devices detected.');
            }
            log(`MIDI Port ${event.port.name} is now ${event.port.state}`);
        });

        // Set up Synth UI Controls
        const controls = [
            'waveform', 'filterCutoff', 'filterResonance', 
            'attack', 'decay', 'sustain', 'release', 
            'delayTime', 'delayFeedback', 'delayMix', 'reverbMix', 
            'lfoRate', 'lfoAmount'
        ];
        controls.forEach(id => {
            const el = document.getElementById(id);
            el.addEventListener('input', (e) => {
                const value = e.target.type === 'range' ? parseFloat(e.target.value) : e.target.value;
                audioEngine.updateSetting(id, value);
            });
        });

        // Set up Beats Player UI Controls
        const beatToggleBtn = document.getElementById('beat-toggle-btn');
        const beatBpmInput = document.getElementById('beat-bpm');
        const bpmValueSpan = document.getElementById('bpm-value');
        const beatPatternSelect = document.getElementById('beat-pattern');
        const beatVolumeInput = document.getElementById('beat-volume');

        beatToggleBtn.addEventListener('click', async () => {
            if (audioEngine.context.state === 'suspended') {
                await audioEngine.context.resume();
            }
            const playing = beatsPlayer.toggle();
            beatToggleBtn.innerText = playing ? 'Stop Beat' : 'Start Beat';
            beatToggleBtn.style.background = playing ? '#f44336' : '#4caf50';
        });

        beatBpmInput.addEventListener('input', (e) => {
            const bpm = parseInt(e.target.value);
            bpmValueSpan.innerText = bpm;
            beatsPlayer.setBpm(bpm);
        });

        beatPatternSelect.addEventListener('change', (e) => {
            beatsPlayer.setPattern(e.target.value);
        });

        beatVolumeInput.addEventListener('input', (e) => {
            beatsPlayer.setVolume(parseFloat(e.target.value));
        });

        // Update UI when MIDI knobs are turned
        audioEngine.onSettingChange((key, value) => {
            const el = document.getElementById(key);
            if (el) el.value = value;
        });

        // Setup Music Theory Panel
        setupTheory(audioEngine);

        // Tab Switching Logic
        setupTabs();

    } catch (err) {
        console.error('Initialization failed:', err);
        updateStatus('disconnected', 'Error: ' + err.message);
        log('Error: ' + err.message);
    }
}

function setupTabs() {
    const navButtons = document.querySelectorAll('.nav-btn');
    const synthTab = document.getElementById('synth-player-tab');
    const beatMachineTab = document.getElementById('beat-machine-tab');
    const chordSequencerTab = document.getElementById('chord-sequencer-tab');

    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            navButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const tab = btn.getAttribute('data-tab');
            synthTab.style.display = tab === 'synth' ? 'flex' : 'none';
            beatMachineTab.style.display = tab === 'beat-machine' ? 'flex' : 'none';
            chordSequencerTab.style.display = tab === 'chord-sequencer' ? 'flex' : 'none';
        });
    });
}

function addSequencerRow(parent, labelText, trackIndex, type, toggleFn, isBass = false) {
    const row = document.createElement('div');
    row.className = 'sequencer-row';
    
    const label = document.createElement('div');
    label.className = 'track-label';
    label.innerText = labelText;
    if (type !== 'step') {
        label.style.fontSize = '0.7rem';
        label.style.color = '#888';
        label.style.paddingLeft = '10px';
    }
    row.appendChild(label);

    const grid = document.createElement('div');
    grid.className = 'step-grid';
    
    for (let i = 0; i < 16; i++) {
        const step = document.createElement('div');
        step.className = `step ${type}`;
        if (isBass) step.classList.add('bass');
        
        // Check initial state
        const track = beatMachine.tracks[trackIndex];
        let isActive = false;
        if (type === 'step') isActive = track.steps[i];
        else if (type === 'accent') isActive = track.accents[i];
        else if (type === 'slide') isActive = track.slides[i];
        
        if (isActive) step.classList.add('active');

        step.dataset.track = trackIndex;
        step.dataset.step = i;
        step.dataset.type = type;
        
        step.addEventListener('click', () => {
            const active = toggleFn(trackIndex, i);
            step.classList.toggle('active', active);
        });
        
        grid.appendChild(step);
    }
    
    row.appendChild(grid);
    parent.appendChild(row);
}

function addNoteSelectorRow(parent, trackIndex) {
    const row = document.createElement('div');
    row.className = 'sequencer-row';
    
    const label = document.createElement('div');
    label.className = 'track-label';
    label.innerText = 'Notes';
    label.style.fontSize = '0.7rem';
    label.style.color = '#888';
    label.style.paddingLeft = '10px';
    row.appendChild(label);

    const grid = document.createElement('div');
    grid.className = 'step-grid';
    
    for (let i = 0; i < 16; i++) {
        const select = document.createElement('select');
        select.style.width = '35px';
        select.style.fontSize = '0.6rem';
        select.style.background = '#222';
        select.style.color = '#ccc';
        select.style.border = '1px solid #444';
        
        const notes = [
            { n: 36, l: 'C1' }, { n: 37, l: 'C#1' }, { n: 38, l: 'D1' }, { n: 39, l: 'D#1' },
            { n: 40, l: 'E1' }, { n: 41, l: 'F1' }, { n: 42, l: 'F#1' }, { n: 43, l: 'G1' },
            { n: 44, l: 'G#1' }, { n: 45, l: 'A1' }, { n: 46, l: 'A#1' }, { n: 47, l: 'B1' },
            { n: 48, l: 'C2' }
        ];
        
        notes.forEach(note => {
            const opt = document.createElement('option');
            opt.value = note.n;
            opt.innerText = note.l;
            if (note.n === 36) opt.selected = true;
            select.appendChild(opt);
        });

        select.addEventListener('change', (e) => {
            beatMachine.setBassNote(i, parseInt(e.target.value));
        });

        if (i % 4 === 3) select.style.marginRight = '8px';
        grid.appendChild(select);
    }
    
    row.appendChild(grid);
    parent.appendChild(row);
}

function setupChordSequencerUI() {
    const sequencerEl = document.getElementById('cs-sequencer');
    const toggleBtn = document.getElementById('cs-toggle-btn');
    const bpmInput = document.getElementById('cs-bpm');
    const bpmValue = document.getElementById('cs-bpm-value');
    const chordSetSelect = document.getElementById('cs-chord-set');
    const styleSelect = document.getElementById('cs-style');

    // Create sequencer row
    const row = document.createElement('div');
    row.className = 'sequencer-row';
    const label = document.createElement('div');
    label.className = 'track-label';
    label.innerText = 'Chords';
    row.appendChild(label);

    const grid = document.createElement('div');
    grid.className = 'step-grid';
    
    for (let i = 0; i < 16; i++) {
        const select = document.createElement('select');
        select.style.width = '45px';
        select.style.fontSize = '0.7rem';
        select.style.background = '#222';
        select.style.color = '#ccc';
        select.style.border = '1px solid #444';
        select.className = 'cs-step-select';
        
        const options = [
            { v: null, l: '-' },
            { v: 0, l: 'Ch 1' },
            { v: 1, l: 'Ch 2' },
            { v: 2, l: 'Ch 3' },
            { v: 3, l: 'Ch 4' }
        ];
        
        options.forEach(opt => {
            const o = document.createElement('option');
            o.value = opt.v === null ? 'null' : opt.v;
            o.innerText = opt.l;
            if (chordEngine.sequence[i] === opt.v) o.selected = true;
            select.appendChild(o);
        });

        select.addEventListener('change', (e) => {
            const val = e.target.value === 'null' ? null : parseInt(e.target.value);
            chordEngine.sequence[i] = val;
        });

        if (i % 4 === 3) select.style.marginRight = '8px';
        grid.appendChild(select);
    }
    row.appendChild(grid);
    sequencerEl.appendChild(row);

    // Controls
    toggleBtn.addEventListener('click', async () => {
        if (audioEngine.context.state === 'suspended') await audioEngine.context.resume();
        const playing = chordEngine.toggle();
        toggleBtn.innerText = playing ? 'Stop' : 'Start';
        toggleBtn.style.background = playing ? '#f44336' : '#4caf50';
    });

    bpmInput.addEventListener('input', (e) => {
        const bpm = parseInt(e.target.value);
        bpmValue.innerText = bpm;
        chordEngine.setBpm(bpm);
    });

    chordSetSelect.addEventListener('change', (e) => chordEngine.setChordSet(e.target.value));
    styleSelect.addEventListener('change', (e) => chordEngine.setStyle(e.target.value));

    // Step highlight
    chordEngine.onStepChange = (currentStep) => {
        const selects = sequencerEl.querySelectorAll('.cs-step-select');
        selects.forEach((select, i) => {
            select.style.borderColor = i === currentStep ? '#4caf50' : '#444';
            select.style.boxShadow = i === currentStep ? '0 0 5px #4caf50' : 'none';
        });
    };
}
    const sequencerEl = document.getElementById('bm-sequencer');
    const toggleBtn = document.getElementById('bm-toggle-btn');
    const bpmInput = document.getElementById('bm-bpm');
    const bpmValue = document.getElementById('bm-bpm-value');

    // Create sequencer tracks
    beatMachine.tracks.forEach((track, trackIndex) => {
        addSequencerRow(sequencerEl, track.name, trackIndex, 'step', (idx, i) => beatMachine.toggleStep(idx, i), track.type === 'synth');
        
        // Add Accent and Slide rows for Bass
        if (track.type === 'synth') {
            addSequencerRow(sequencerEl, 'Accent', trackIndex, 'accent', (_, i) => beatMachine.toggleAccent(i));
            addSequencerRow(sequencerEl, 'Slide', trackIndex, 'slide', (_, i) => beatMachine.toggleSlide(i));
            
            // Add Note selection row for Bass
            addNoteSelectorRow(sequencerEl, trackIndex);
        }
    });

    // Toggle Play/Stop
    toggleBtn.addEventListener('click', async () => {
        if (audioEngine.context.state === 'suspended') {
            await audioEngine.context.resume();
        }
        const playing = beatMachine.toggle();
        toggleBtn.innerText = playing ? 'Stop' : 'Start';
        toggleBtn.style.background = playing ? '#f44336' : '#4caf50';
    });

    // BPM control
    bpmInput.addEventListener('input', (e) => {
        const bpm = parseInt(e.target.value);
        bpmValue.innerText = bpm;
        beatMachine.setBpm(bpm);
    });

    // Bass synth controls
    const bassControls = [
        { id: 'bm-bass-cutoff', key: 'cutoff' },
        { id: 'bm-bass-resonance', key: 'resonance' },
        { id: 'bm-bass-envmod', key: 'envMod' },
        { id: 'bm-bass-decay', key: 'decay' },
        { id: 'bm-bass-waveform', key: 'waveform' }
    ];

    bassControls.forEach(ctrl => {
        const el = document.getElementById(ctrl.id);
        el.addEventListener('input', (e) => {
            const val = e.target.type === 'range' ? parseFloat(e.target.value) : e.target.value;
            beatMachine.updateBassSetting(ctrl.key, val);
        });
    });

    // Step highlighting
    beatMachine.onStepChange = (currentStep) => {
        const allSteps = sequencerEl.querySelectorAll('.step');
        allSteps.forEach(step => {
            const stepIdx = parseInt(step.dataset.step);
            step.classList.toggle('current', stepIdx === currentStep);
        });
    };
}

function updateStatus(state, message) {
    statusEl.innerText = message;
    statusEl.className = 'status ' + state;
}

recordBtn.addEventListener('click', async () => {
    // Resume audio context on first click if needed
    if (audioEngine && audioEngine.context.state === 'suspended') {
        await audioEngine.context.resume();
    }
    startRecording();
    recordBtn.disabled = true;
    stopBtn.disabled = false;
});

stopBtn.addEventListener('click', () => {
    stopRecording();
    recordBtn.disabled = false;
    stopBtn.disabled = true;
    exportBtn.disabled = false;
});

exportBtn.addEventListener('click', () => {
    exportMP3();
});

refreshMidiBtn.addEventListener('click', () => {
    log('Refreshing MIDI connection...');
    init();
});

// Start initialization
init();
