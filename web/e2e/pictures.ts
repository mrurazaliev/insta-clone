import { crc32, deflateSync } from 'node:zlib';

type Colour = readonly [number, number, number];

export const red = [220, 40, 40] as const;
export const green = [40, 160, 60] as const;
export const blue = [40, 80, 220] as const;
export const yellow = [240, 200, 40] as const;

function chunk(type: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const [length, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  length.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, sum]);
}

// A PNG whose colours stand in equal squares: rows of columns, [[red]] is all red.
export function png(width: number, height: number, colours: readonly (readonly Colour[])[] = [[red]]) {
  const rows = colours.map((row) => {
    const line = Buffer.alloc(1 + width * 3);
    for (let x = 0; x < width; x++) line.set(row[Math.floor((x * row.length) / width)]!, 1 + x * 3);
    return line;
  });
  const lines = Array.from({ length: height }, (_, y) => rows[Math.floor((y * rows.length) / height)]!);

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  // 8 bits for each of three colours
  header.set([8, 2, 0, 0, 0], 8);

  return Buffer.concat([
    Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(lines), { level: 1 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// the same photo, but of this weight: whatever stands after its end is not read
export const ofWeight = (photo: Buffer, bytes: number) => Buffer.concat([photo, Buffer.alloc(bytes - photo.length)]);
