import { expect, it } from 'vitest';
import { EQUIPMENT, SCENE } from '../yardLayout.ts';
import { REWARD_RAMPS, SCENE_RAMPS } from './palette.ts';
import { INK, WHITE, mix, type Grid } from './raster.ts';
import { equipmentArt, groundArt } from './yardArt.ts';

/** 마당 그림에 쓸 수 있는 색: 마당 4칸 + 보상 4칸 + 잉크·흰색(#52 Y11). */
const ALLOWED = new Set<string>([
  INK,
  WHITE,
  ...Object.values(SCENE_RAMPS).flat(),
  ...Object.values(REWARD_RAMPS).flat(),
]);

const colors = (g: Grid): Set<string> =>
  new Set(g.px.flat().filter((c): c is string => c !== null));

// Value: protects=마당 배경 4칸이 보상과 같은 규칙(기본 = 색 토큰, 밝음 = 기본+흰색 40%, 진한 그늘 = 그늘+잉크 35%, #52 Y11); fails_when=값을 손으로 바꾸거나 토큰과 어긋나면; why_new=마당 팔레트가 새로 생김; seam=none; no_claim=색이 보기 좋은지
it('마당 4칸 명암이 규칙대로다', () => {
  const rule = (base: string, shade: string) => [
    mix(base, WHITE, 0.4),
    base,
    shade,
    mix(shade, INK, 0.35),
  ];
  expect(SCENE_RAMPS.grass).toEqual(rule('#bfe8a6', mix('#bfe8a6', INK, 0.2)));
  expect(SCENE_RAMPS.sand).toEqual(rule('#fff1c9', '#ffd66b'));
  expect(SCENE_RAMPS.sky).toBe(REWARD_RAMPS.sky);
  expect(SCENE_RAMPS.wood).toBe(REWARD_RAMPS.yellow);
});

// Value: protects=배경이 장면 크기 그대로, 빈 칸 없이, 정한 색만으로, 늘 같은 그림(#52 R2·Y11); fails_when=크기·씨앗·색 규칙이 어긋나면(빌드 PNG가 바뀌거나 흐림); why_new=배경을 빌드 때 구움; seam=none; no_claim=그림이 시안과 똑같은지(/design-review가 봄)
it('배경은 480 × 652를 다 칠하고, 정한 색만 쓰며, 늘 같은 그림이다', () => {
  const g = groundArt();
  expect([g.w, g.h]).toEqual([SCENE.width, SCENE.height]);
  expect(g.px.flat().every((c) => c !== null)).toBe(true);
  for (const c of colors(g)) expect(ALLOWED.has(c)).toBe(true);
  expect(groundArt().px).toEqual(g.px);
});

// Value: protects=놀이기구 그림이 정한 색만 쓰고 발밑이 격자 안(#52 Y19·Y17); fails_when=발밑 기준이 그림 밖이면(겹침 순서·자리가 어긋남); why_new=배경 놀이기구가 새로 생김; seam=none; no_claim=모양이 보기 좋은지
it('놀이기구 그림은 정한 색만 쓰고 발밑이 그림 안에 있다', () => {
  for (const { kind } of EQUIPMENT) {
    const art = equipmentArt(kind);
    expect(art.footX).toBeGreaterThan(0);
    expect(art.footX).toBeLessThan(art.grid.w);
    expect(art.footY).toBeLessThanOrEqual(art.grid.h);
    const used = colors(art.grid);
    expect(used.size).toBeGreaterThan(3);
    for (const c of used) expect(ALLOWED.has(c)).toBe(true);
  }
});
