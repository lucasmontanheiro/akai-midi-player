let isRecording = false;
let startTime = 0;
let recordedData = [];

export function startRecording() {
    isRecording = true;
    startTime = Date.now();
    recordedData = [];
    console.log('Recording started...');
}

export function stopRecording() {
    isRecording = false;
    console.log('Recording stopped. Total events:', recordedData.length);
}

export function exportMP3() {
    console.log('Exporting MP3 (placeholder logic)...');
    alert('MP3 Export logic will be implemented in the next phase!');
}

export function handleRecordEvent(message) {
    if (isRecording) {
        recordedData.push({
            time: Date.now() - startTime,
            data: message.data
        });
    }
}
