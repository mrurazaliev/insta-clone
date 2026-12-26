// The little we have to know about H.264 to check a video without decoding it. Every function throws
// when the data is not what it should be.

// kinds of pieces (ITU-T H.264, table 7-1)
const slice = 1;
const keySlice = 5;
const settingsOfVideo = 7; // SPS, the size of the picture is in it
const settingsOfPicture = 8; // PPS
// Remarks, marks of an end and filling: a player does not need them, and anything can be written there.
// 14 says to which layer the next picture belongs. Encoders of Intel cards put it in front of every picture,
// even when there is only one layer, and an ordinary player skips it.
const extras = [6, 9, 10, 11, 12, 14];

// What stands in front of all pictures (avcC, ISO 14496-15): how long the length of a piece is, and the sizes.
export function readSettings(avcC: Uint8Array) {
  const bytes = Buffer.from(avcC);
  const sizes: Size[] = [];
  let at = 6;
  for (let left = bytes.readUInt8(5) & 31; left > 0; left--) {
    const end = at + 2 + bytes.readUInt16BE(at);
    sizes.push(readSize(bytes.subarray(at + 2, end)));
    at = end;
  }
  if (!sizes[0]) throw new Error('No size of the picture');
  return { lengthSize: (bytes.readUInt8(4) & 3) + 1, size: sizes[0], sizes };
}

// ISO 14496-15: Baseline, Main and Extended have no extra bytes after PPS. Anything after the record is not settings.
const profilesWithoutExtra = [66, 77, 88];

// Drops bytes glued after avcC: a title or a place can be written there.
export function cleanSettings(avcC: Uint8Array) {
  const bytes = Buffer.from(avcC);
  let at = 6;
  for (let left = bytes.readUInt8(5) & 31; left > 0; left--) at = afterNal(bytes, at);
  const pictures = bytes.readUInt8(at);
  at += 1;
  for (let left = pictures; left > 0; left--) at = afterNal(bytes, at);
  if (!profilesWithoutExtra.includes(bytes.readUInt8(1)) && at + 4 <= bytes.length) {
    at += 3;
    for (let left = bytes.readUInt8(at++); left > 0; left--) at = afterNal(bytes, at);
  }
  return bytes.subarray(0, at);
}

function afterNal(bytes: Buffer, at: number) {
  const end = at + 2 + bytes.readUInt16BE(at);
  if (end > bytes.length) throw new Error('The settings end too early');
  return end;
}

// One picture is a row of pieces, each with its length in front. Returns the picture without extras.
export function readPicture(data: Uint8Array, lengthSize: number) {
  const bytes = Buffer.from(data.buffer, data.byteOffset, data.length);
  const kept: Buffer[] = [];
  const sizes: Size[] = [];
  let isKey = false;
  let hasSlice = false;

  for (let at = 0; at < bytes.length; ) {
    const start = at + lengthSize;
    const end = start + bytes.readUIntBE(at, lengthSize);
    if (end === start || end > bytes.length) throw new Error('A piece of a wrong length');
    const head = bytes.readUInt8(start);
    // the first bit is always 0
    if (head > 127) throw new Error('Not a piece of H.264');

    const type = head & 31;
    if (type === settingsOfVideo) sizes.push(readSize(bytes.subarray(start, end)));
    else if (type === slice || type === keySlice) hasSlice = true;
    else if (type !== settingsOfPicture && !extras.includes(type)) throw new Error('An unknown piece');

    isKey ||= type === keySlice;
    if (!extras.includes(type)) kept.push(bytes.subarray(at, end));
    at = end;
  }

  if (!hasSlice) throw new Error('No picture');
  return { data: Buffer.concat(kept), isKey, sizes };
}

// `width` and `height` are what is shown. A decoder unpacks whole blocks of 16 px, sometimes many more than it shows.
export type Size = { width: number; height: number; unpackedWidth: number; unpackedHeight: number };

// real ones take about 30 bytes, and nobody should make us read megabytes bit by bit
const longestSettings = 4000;

const profilesWithColour = [100, 110, 122, 244, 44, 83, 86, 118, 128, 138, 139, 134, 135];

// Reads the settings of a video (SPS, 7.3.2.1.1) up to the size of the picture.
function readSize(sps: Uint8Array): Size {
  const { bit, bits, number, signed } = readBits(sps);
  if (bits(8) % 32 !== settingsOfVideo) throw new Error('Not the settings of a video');
  const profile = bits(8);
  bits(16); // constraints, level
  number(); // id

  let colour = 1; // 4:2:0
  if (profilesWithColour.includes(profile)) {
    colour = number();
    const separate = colour === 3 && bit();
    number(); // depth of light
    number(); // depth of colour
    bit();
    if (bit()) for (let i = 0; i < (colour === 3 ? 12 : 8); i++) if (bit()) skipScaling(i < 6 ? 16 : 64, signed);
    if (separate) colour = 0;
  }

  number(); // numbers of frames
  const order = number();
  if (order === 0) number();
  if (order === 1) {
    bit();
    signed();
    signed();
    for (let left = number(); left > 0; left--) signed();
  }
  number(); // reference frames
  bit();

  const columns = number() + 1;
  const rows = number() + 1;
  const wholeFrames = bit();
  if (!wholeFrames) bit();
  bit();
  const unpackedWidth = columns * 16;
  const unpackedHeight = rows * 16 * (wholeFrames ? 1 : 2);

  // what is cut off is counted in points of colour
  const [left, right, top, bottom] = bit() ? [number(), number(), number(), number()] : [0, 0, 0, 0];
  const width = unpackedWidth - (left + right) * (colour === 1 || colour === 2 ? 2 : 1);
  const height = unpackedHeight - (top + bottom) * (colour === 1 ? 2 : 1) * (wholeFrames ? 1 : 2);
  if (width <= 0 || height <= 0) throw new Error('An empty picture');

  return { width, height, unpackedWidth, unpackedHeight };
}

function skipScaling(count: number, signed: () => number) {
  let last = 8;
  for (let i = 0; i < count; i++) {
    const next = (last + signed() + 256) % 256;
    // 0 means that the rest repeats
    if (next === 0) return;
    last = next;
  }
}

function readBits(piece: Uint8Array) {
  // a 3 after two zeros is not data: it only keeps a false start of a piece from appearing
  const bytes = piece
    .subarray(0, longestSettings)
    .filter((byte, i) => !(byte === 3 && i > 1 && piece[i - 1] === 0 && piece[i - 2] === 0));
  let at = 0;

  const bit = () => {
    const byte = bytes[at >> 3];
    if (byte === undefined) throw new Error('The settings end too early');
    return (byte >> (7 - (at++ % 8))) & 1;
  };
  const bits = (count: number) => {
    let value = 0;
    while (count-- > 0) value = value * 2 + bit();
    return value;
  };
  // Exp-Golomb (9.1): as many zeros as there are bits after the first 1
  const number = () => {
    let zeros = 0;
    while (!bit()) if (++zeros > 31) throw new Error('A number that is too large');
    return 2 ** zeros + bits(zeros) - 1;
  };
  const signed = () => {
    const value = number();
    return value % 2 ? (value + 1) / 2 : -value / 2;
  };

  return { bit, bits, number, signed };
}
