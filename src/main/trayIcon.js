const zlib = require('zlib');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([length, typeBuf, data, crcBuf]);
}

/**
 * Generates a crisp 32x32 PNG icon featuring Bloop's cute cyan face for the system tray.
 */
function createBloopTrayPngBuffer() {
  const size = 32;
  const raw = Buffer.alloc((size * 4 + 1) * size);

  const setPixel = (x, y, r, g, b, a) => {
    const rowStart = y * (size * 4 + 1) + 1;
    const idx = rowStart + x * 4;
    raw[idx] = r;
    raw[idx + 1] = g;
    raw[idx + 2] = b;
    raw[idx + 3] = a;
  };

  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0; // filter type 0
    for (let x = 0; x < size; x += 1) {
      const dx = (x - 15.5) / 13.0;
      const dy = (y - 16.5) / 12.0;
      const dist = dx * dx + dy * dy;

      if (dist > 1.0) {
        setPixel(x, y, 0, 0, 0, 0);
        continue;
      }

      // Outer dark navy outline
      if (dist > 0.78) {
        setPixel(x, y, 16, 42, 67, 255);
        continue;
      }

      // Cute dark eyes
      const leftEye = (x - 11.5) ** 2 + (y - 14.5) ** 2 <= 3.2;
      const rightEye = (x - 19.5) ** 2 + (y - 14.5) ** 2 <= 3.2;
      if (leftEye || rightEye) {
        // Tiny white sparkle in top-left of each eye
        const isSparkle =
          (x === 11 && y === 14) || (x === 19 && y === 14);
        if (isSparkle) {
          setPixel(x, y, 255, 255, 255, 255);
        } else {
          setPixel(x, y, 15, 23, 42, 255);
        }
        continue;
      }

      // Rosy cheeks
      const leftCheek = (x - 8.5) ** 2 + (y - 18.5) ** 2 <= 3.2;
      const rightCheek = (x - 22.5) ** 2 + (y - 18.5) ** 2 <= 3.2;
      if (leftCheek || rightCheek) {
        setPixel(x, y, 255, 138, 165, 255);
        continue;
      }

      // Smile
      const mouthDx = x - 15.5;
      const mouthDy = y - 19.2;
      if (Math.abs(mouthDx) <= 3.0 && Math.abs(mouthDy - 0.16 * mouthDx * mouthDx) <= 0.8) {
        setPixel(x, y, 15, 23, 42, 255);
        continue;
      }

      // Gloss highlight near top-left
      const highlight = (x - 11) ** 2 + (y - 9.5) ** 2 <= 5.5;
      if (highlight) {
        setPixel(x, y, 165, 243, 252, 255);
        continue;
      }

      // Bloop aqua-cyan body gradient
      const t = y / size;
      const r = Math.round(56 - t * 20);
      const g = Math.round(215 - t * 35);
      const b = Math.round(248 - t * 22);
      setPixel(x, y, r, g, b, 255);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

module.exports = {
  createBloopTrayPngBuffer,
};

