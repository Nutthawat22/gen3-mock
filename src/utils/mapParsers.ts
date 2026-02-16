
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

/**
 * Converts ROS OccupancyGrid message to Data URL for Canvas
 */
export function occupancyGridToDataURL(msg: any) {
    if (!msg || !msg.info || !msg.data) return null;

    const width = msg.info.width;
    const height = msg.info.height;
    let data = msg.data;

    // Handle Base64 (common in rosbridge)
    if (typeof data === 'string') {
        // Use browser built-in atob
        const binaryString = atob(data);
        const len = binaryString.length;
        const bytes = new Int8Array(len);
        for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }
        data = bytes;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const imgData = ctx.createImageData(width, height);
    const buf = imgData.data;

    for (let i = 0; i < width * height; i++) {
        const val = data[i];
        const x = i % width;
        const y = Math.floor(i / width);
        
        const targetY = height - 1 - y;
        const outputIndex = (targetY * width + x) * 4;

        let r, g, b, a;

        if (val === -1) {
            r = 128; g = 128; b = 128; a = 255;
        } else if (val === 0) {
            r = 255; g = 255; b = 255; a = 255;
        } else if (val === 100) {
            r = 0; g = 0; b = 0; a = 255;
        } else {
             // Gradient for probabilities
             const c = Math.floor(255 * (100 - val) / 100);
             r = c; g = c; b = c; a = 255;
        }

        buf[outputIndex] = r;
        buf[outputIndex + 1] = g;
        buf[outputIndex + 2] = b;
        buf[outputIndex + 3] = a;
    }

    ctx.putImageData(imgData, 0, 0);
    return { width, height, dataUrl: canvas.toDataURL() };
}

