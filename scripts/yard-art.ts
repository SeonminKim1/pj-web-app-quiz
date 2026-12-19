// 놀이터 마당 배경 PNG 만들기(#52 R2·R3): src/lib/pixel/yardArt.ts의 groundArt를 1배 PNG로 굽는다.
// 결과 src/assets/yard/ground.png는 생성물이라 커밋하지 않는다(.gitignore). YardScene이 import하면 Vite가
// 해시 이름으로 내고, 서비스 워커의 /assets/ 저장 규칙이 그대로 오프라인·교체를 맡는다.
// 같은 그림이면 파일을 다시 쓰지 않는다(개발 서버가 괜히 새로 읽지 않게).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { groundArt } from '../src/lib/pixel/yardArt.ts';
import type { Grid } from '../src/lib/pixel/raster.ts';

const OUT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../src/assets/yard/ground.png',
);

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

const png = gridToPng(groundArt());
let same = false;
try {
  same = readFileSync(OUT).equals(png);
} catch {
  // 처음 만든다.
}
if (!same) {
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, png);
}
console.log(
  `yard-art: ${same ? '그대로' : '새로 씀'} ${OUT} (${png.length} bytes)`,
);
