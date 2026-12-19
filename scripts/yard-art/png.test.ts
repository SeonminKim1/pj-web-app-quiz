import { inflateSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { gridToPng } from './png.ts';

// Value: protects=배경 PNG가 격자 크기·색 그대로 나온다(#52 R2: 빌드 때 굽는 그림이 깨지거나 색이 밀리면 마당이 틀림); fails_when=IHDR 크기·RGB 순서·줄 필터 바이트가 틀리면; why_new=PNG를 직접 만든다; seam=none; no_claim=브라우저가 실제로 그리는 모양
it('격자를 크기·색 그대로 RGB PNG로 만든다(빈 칸은 흰색)', () => {
  const png = gridToPng({
    w: 2,
    h: 1,
    px: [['#ff0080', null]],
  });
  expect([...png.subarray(0, 8)]).toEqual([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  expect(png.toString('ascii', 12, 16)).toBe('IHDR');
  expect(png.readUInt32BE(16)).toBe(2);
  expect(png.readUInt32BE(20)).toBe(1);
  expect([png[24], png[25]]).toEqual([8, 2]);
  const idatLen = png.readUInt32BE(33);
  expect(png.toString('ascii', 37, 41)).toBe('IDAT');
  const raw = inflateSync(png.subarray(41, 41 + idatLen));
  expect([...raw]).toEqual([0, 0xff, 0x00, 0x80, 0xff, 0xff, 0xff]);
});
