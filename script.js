const file = document.getElementById("file");
const audio = document.getElementById("audio");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

let audioCtx;
let analyzer;
let data;

let previousNote = null;
let previousNoteIndex = 0;

let animationStarted = false;
let uploadedURL = null;

// Upload audio file
file.onchange = () => {
    if (!file.files.length) return;

    // Remove previous uploaded file URL
    if (uploadedURL) {
        URL.revokeObjectURL(uploadedURL);
    }

    uploadedURL = URL.createObjectURL(file.files[0]);
    audio.src = uploadedURL;
};

// Piano notes
const notes = [
    "C3", "D3", "E3", "F3", "G3",
    "A3", "B3", "C4", "D4", "E4",
    "F4", "G4", "A4", "B4", "C5"
];

const whiteKeyFreqs = [
    130.81, 146.83, 164.81, 174.61, 196.00,
    220.00, 246.94, 261.63, 293.66, 329.63,
    349.23, 392.00, 440.00, 493.88, 523.25
];

const blackNotes = [
    { name: "C#3", freq: 138.59, after: 0 },
    { name: "D#3", freq: 155.56, after: 1 },
    { name: "F#3", freq: 185.00, after: 3 },
    { name: "G#3", freq: 207.65, after: 4 },
    { name: "A#3", freq: 233.08, after: 5 },
    { name: "C#4", freq: 277.18, after: 7 },
    { name: "D#4", freq: 311.13, after: 8 },
    { name: "F#4", freq: 369.99, after: 10 },
    { name: "G#4", freq: 415.30, after: 11 },
    { name: "A#4", freq: 466.16, after: 12 }
];

// All detectable notes
const allNotes = [
    ...whiteKeyFreqs.map((freq, index) => ({
        name: notes[index],
        freq: freq,
        type: "white",
        index: index
    })),

    ...blackNotes.map((note, index) => ({
        name: note.name,
        freq: note.freq,
        type: "black",
        index: index
    }))
];

// Set up audio analyser
audio.onplay = async () => {

    if (!audioCtx) {
        audioCtx = new AudioContext();

        const source = audioCtx.createMediaElementSource(audio);

        analyzer = audioCtx.createAnalyser();

        analyzer.fftSize = 16384;

        source.connect(analyzer);
        analyzer.connect(audioCtx.destination);

        data = new Uint8Array(analyzer.frequencyBinCount);
    }

    await audioCtx.resume();

    if (!animationStarted) {
        animationStarted = true;
        draw();
    }
};

// Main drawing function
function draw() {

    requestAnimationFrame(draw);

    analyzer.getByteFrequencyData(data);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Piano dimensions
    const startX = 100;
    const startY = 80;
    const keyWidth = 50;
    const keyHeight = 250;
    const blackWidth = keyWidth / 2;

    // Draw white keys
    for (let i = 0; i < notes.length; i++) {

        const x = startX + i * keyWidth;

        ctx.fillStyle = "white";
        ctx.fillRect(x, startY, keyWidth, keyHeight);

        ctx.strokeStyle = "black";
        ctx.strokeRect(x, startY, keyWidth, keyHeight);

        ctx.fillStyle = "black";
        ctx.font = "16px Arial";
        ctx.textAlign = "center";

        ctx.fillText(
            notes[i],
            x + keyWidth / 2,
            startY + keyHeight - 15
        );
    }

    // Draw black keys
    for (const note of blackNotes) {

        const x = startX + (note.after + 1) * keyWidth - blackWidth / 2;

        ctx.fillStyle = "black";
        ctx.fillRect(x, startY, blackWidth, keyHeight * 0.6);
    }

    // Find FFT peaks
    let peaklist = [];

    for (let i = 1; i < data.length - 1; i++) {

        if (
            data[i] > data[i - 1] &&
            data[i] > data[i + 1]
        ) {
            peaklist.push(i);
        }
    }

    // Find strongest peak
    if (peaklist.length > 0) {

        let maxIndex = peaklist[0];

        for (let i = 1; i < peaklist.length; i++) {

            if (data[peaklist[i]] > data[maxIndex]) {
                maxIndex = peaklist[i];
            }
        }

        const sampleRate = audioCtx.sampleRate;
        const fftSize = analyzer.fftSize;

        const freq = maxIndex * sampleRate / fftSize;

        // Only detect frequencies within our piano range
        if (
            freq >= 130.81 &&
            freq <= 523.25 &&
            data[maxIndex] > 30
        ) {

            let closestNote = null;
            let closestDifference = Infinity;

            // Find nearest note
            for (const note of allNotes) {

                const difference = Math.abs(freq - note.freq);

                if (difference < closestDifference) {
                    closestDifference = difference;
                    closestNote = note;
                }
            }

            if (closestNote) {
                previousNote = closestNote;
            }
        }
    }

    // Highlight the detected note
    if (previousNote !== null) {

        ctx.fillStyle = "yellow";

        if (previousNote.type === "white") {

            const x = startX + previousNote.index * keyWidth;

            ctx.fillRect(x, startY, keyWidth, keyHeight);

            ctx.strokeStyle = "black";
            ctx.strokeRect(x, startY, keyWidth, keyHeight);

            ctx.fillStyle = "black";
            ctx.font = "16px Arial";
            ctx.textAlign = "center";

            ctx.fillText(
                previousNote.name,
                x + keyWidth / 2,
                startY + keyHeight - 15
            );

        } else {

            const note = blackNotes[previousNote.index];

            const x = startX + (note.after + 1) * keyWidth - blackWidth / 2;

            ctx.fillRect(
                x,
                startY,
                blackWidth,
                keyHeight * 0.6
            );

            ctx.strokeStyle = "black";
            ctx.strokeRect(
                x,
                startY,
                blackWidth,
                keyHeight * 0.6
            );
        }
    }
}