export async function setupMIDI() {
    if (!navigator.requestMIDIAccess) {
        throw new Error('Web MIDI API is not supported in this browser.');
    }

    try {
        const midiAccess = await navigator.requestMIDIAccess({ sysex: true });
        let messageHandler = null;
        let connectionHandler = null;

        const onMIDIMessage = (handler) => {
            messageHandler = handler;
        };

        const onMIDIConnection = (handler) => {
            connectionHandler = handler;
        };

        const handleInput = (event) => {
            if (messageHandler) {
                messageHandler(event);
            }
        };

        // Connect to all inputs initially
        const inputs = Array.from(midiAccess.inputs.values());
        for (const input of inputs) {
            console.log(`MIDI Input detected: ${input.name} [${input.id}]`);
            input.onmidimessage = handleInput;
        }

        // Listen for connection changes
        midiAccess.onstatechange = (event) => {
            if (event.port.type === 'input') {
                if (event.port.state === 'connected') {
                    console.log(`MIDI Input connected: ${event.port.name}`);
                    event.port.onmidimessage = handleInput;
                } else {
                    console.log(`MIDI Input disconnected: ${event.port.name}`);
                }
                
                if (connectionHandler) {
                    connectionHandler(event);
                }
            }
        };

        return { access: midiAccess, onMIDIMessage, onMIDIConnection };
    } catch (err) {
        throw new Error('Could not access your MIDI devices: ' + err.message);
    }
}
