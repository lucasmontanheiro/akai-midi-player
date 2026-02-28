export function setupTheory(audioEngine) {
    const playChordBtns = document.querySelectorAll('.play-chord-btn');
    const playProgBtns = document.querySelectorAll('.play-prog-btn');

    const progressions = {
        'I-V-vi-IV': [
            [60, 64, 67], // C
            [67, 71, 74], // G
            [69, 72, 76], // Am
            [65, 69, 72]  // F
        ],
        'ii-V-I': [
            [62, 65, 69, 72], // Dm7
            [67, 71, 74, 77], // G7
            [60, 64, 67, 71]  // Cmaj7
        ],
        '12-bar-blues': [
            [60, 64, 67, 70], // C7
            [60, 64, 67, 70], // C7
            [60, 64, 67, 70], // C7
            [60, 64, 67, 70], // C7
            [65, 69, 72, 75], // F7
            [65, 69, 72, 75], // F7
            [60, 64, 67, 70], // C7
            [60, 64, 67, 70], // C7
            [67, 71, 74, 77], // G7
            [65, 69, 72, 75], // F7
            [60, 64, 67, 70], // C7
            [67, 71, 74, 77]  // G7
        ]
    };

    playChordBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const item = e.target.closest('.theory-item');
            const notes = item.dataset.notes.split(',').map(Number);
            playChord(notes);
        });
    });

    playProgBtns.forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const item = e.target.closest('.theory-item');
            const progKey = item.dataset.progression;
            const prog = progressions[progKey];
            if (prog) {
                btn.disabled = true;
                btn.innerText = '...';
                for (const chord of prog) {
                    await playChord(chord, 800);
                }
                btn.disabled = false;
                btn.innerText = '▶';
            }
        });
    });

    async function playChord(notes, duration = 1000) {
        if (audioEngine.context.state === 'suspended') {
            await audioEngine.context.resume();
        }

        notes.forEach(note => audioEngine.playNote(note, 0.5));
        
        return new Promise(resolve => {
            setTimeout(() => {
                notes.forEach(note => audioEngine.stopNote(note));
                resolve();
            }, duration);
        });
    }
}
