// 픽셀 격자 → RGB PNG(scripts/yard-art.ts가 쓴다). 압축은 node:zlib, 외부 패키지 없음.
import { deflateSync } from 'node:zlib';
import type { Grid } from '../../src/lib/pixel/raster.ts';

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** 격자 → RGB PNG(빈 칸은 흰색, 배경은 빈 칸이 없다). */
export function gridToPng(g: Grid): Buffer {
  const raw = Buffer.alloc(g.h * (1 + g.w * 3));
  let i = 0;
  for (let y = 0; y < g.h; y++) {
    raw[i++] = 0; // 필터 없음
    for (let x = 0; x < g.w; x++) {
      const hex = g.px[y]![x] ?? '#ffffff';
      raw[i++] = parseInt(hex.slice(1, 3), 16);
      raw[i++] = parseInt(hex.slice(3, 5), 16);
      raw[i++] = parseInt(hex.slice(5, 7), 16);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(g.w, 0);
  ihdr.writeUInt32BE(g.h, 4);
  ihdr[8] = 8; // 비트 깊이
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
