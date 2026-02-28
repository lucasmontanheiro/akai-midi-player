import { setupMIDI } from './midi_handler.js';
import { setupAudio } from './audio_engine.js';
import { startRecording, stopRecording, exportMP3, handleRecordEvent } from './recorder.js';
import { setupTheory } from './theory_controller.js';
import { BeatsPlayer } from './beat_player.js';

const statusEl = document.getElementById('status');
const recordBtn = document.getElementById('record-btn');
const stopBtn = document.getElementById('stop-btn');
const exportBtn = document.getElementById('export-btn');
const refreshMidiBtn = document.getElementById('refresh-midi-btn');
const logEl = document.getElementById('midi-log');

let midiAccess = null;
let audioEngine = null;
let beatsPlayer = null;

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

    } catch (err) {
        console.error('Initialization failed:', err);
        updateStatus('disconnected', 'Error: ' + err.message);
        log('Error: ' + err.message);
    }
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
