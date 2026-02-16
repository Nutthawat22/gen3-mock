
/**
 * PGM Parser Utility
 * Parses P5 (binary) PGM files.
 */
export function parsePGM(buffer: ArrayBuffer) {
    const view = new DataView(buffer);
    let offset = 0;

    function readWord(): string {
        let word = '';
        let charCode = 0;

        while (offset < view.byteLength) {
            charCode = view.getUint8(offset);
            if (charCode > 32) break;
            offset++;
        }

        while (offset < view.byteLength) {
            charCode = view.getUint8(offset);
            if (charCode <= 32) break;
            word += String.fromCharCode(charCode);
            offset++;
        }

        return word;
    }

    let magic = readWord();
    if (magic !== 'P5') {
        throw new Error('Unsupported PGM format ' + magic + '. Only P5 (binary) is supported.');
    }

    let widthStr = readWord();
    while (widthStr.startsWith('#')) {
        while (offset < view.byteLength && view.getUint8(offset) !== 10) offset++;
        widthStr = readWord();
    }
    const width = parseInt(widthStr);
    const height = parseInt(readWord());
    parseInt(readWord());

    if (offset < view.byteLength && view.getUint8(offset) <= 32) {
        offset++;
    }

    const pixelCount = width * height;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("No context");

    const imgData = ctx.createImageData(width, height);

    for (let i = 0; i < pixelCount; i++) {
        if (offset >= view.byteLength) break;

        const val = view.getUint8(offset++);

        const outputIndex = i * 4;

        imgData.data[outputIndex] = val;     // R
        imgData.data[outputIndex + 1] = val;   // G
        imgData.data[outputIndex + 2] = val;   // B
        imgData.data[outputIndex + 3] = 255;   // Alpha
    }

    ctx.putImageData(imgData, 0, 0);
    return { width, height, dataUrl: canvas.toDataURL() };
}
