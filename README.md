# Akai MIDI Player

A web-based MIDI player designed for the Akai MPK mini. This application allows users to connect their MIDI controller, perform with a built-in synthesizer, and explore music theory.

## Features

- **MIDI Connectivity:** Seamless connection to the Akai MPK mini using the Web MIDI API.
- **Advanced Synthesizer:**
    - **Oscillator:** Multiple waveforms (Sine, Square, Sawtooth, Triangle).
    - **Filter & Modulation:** Low-pass filter with resonance and LFO (Rate/Amount) modulation.
    - **Envelope:** Full ADSR (Attack, Decay, Sustain, Release) control.
    - **Effects:** Integrated Delay (Time, Feedback, Mix) and Reverb.
- **Beats Player:** Built-in drum machine with multiple patterns (Rock, Funk, Hip Hop) and BPM control.
- **Music Theory Panel:** Interactive reference for common chord formulas and popular progressions.
- **Session Recording:** Record your MIDI performance and track events in real-time.
- **MP3 Export:** Render and export the final performance (coming soon).

## Tech Stack

- **Frontend:** HTML5, CSS3, JavaScript (Vanilla ES6 modules)
- **Audio Engine:** Web Audio API
- **MIDI Input:** Web MIDI API

## Getting Started

### Prerequisites

- A modern web browser (Chrome, Edge, or Opera) with Web MIDI support.
- An Akai MPK mini MIDI controller.

### Installation

1. Clone the repository.
2. Open `index.html` in your browser.

## Planned Roadmap

- [x] Basic Web MIDI connection for Akai MPK mini.
- [x] Initial Web Audio API synthesizer with ADSR and Filter.
- [x] Grouped and structured Synth UI.
- [x] Built-in Beats Player with pattern selection.
- [x] Music Theory reference and play panel.
- [ ] Full Multi-track MIDI recorder and track management.
- [ ] MP3 export functionality (using LAME.js).
- [ ] Visual MIDI monitor / Piano Roll view.

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

## License

MIT
