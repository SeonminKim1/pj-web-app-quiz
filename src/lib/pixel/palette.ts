// 보상 네 색(설계 D7): 모자·작은 물건은 색 대신 4칸(밝음·기본·그늘·진한 그늘)으로 그리고, 보상 색이 4칸을 채운다.
// 그림 하나로 네 색 보상이 나온다. 기본·그늘은 src/index.css 토큰(--color-pink 등)과 같은 값이다.
// 밝음 = 기본에 흰색 40%, 진한 그늘 = 그늘에 잉크 35%(pixel.test.ts가 규칙을 확인한다).
import type { RewardColor } from '../rewards.ts';
import { INK, mix, recolor, WHITE, type Grid, type Ramp } from './raster.ts';

/** 그림에 쓰는 4칸 자리 표시(실제 색이 아니다). */
export const SLOT: Ramp = ['@0', '@1', '@2', '@3'];

/** 보상 색 → [밝음, 기본, 그늘, 진한 그늘]. 16개 값은 여기 한 곳에만 둔다. */
export const REWARD_RAMPS: Readonly<Record<RewardColor, Ramp>> = {
  pink: ['#ffc5d6', '#ff9ebb', '#ff7aa3', '#ba5f7a'],
  mint: ['#c3eee0', '#9be3cc', '#5fcfab', '#52977f'],
  yellow: ['#ffe6a6', '#ffd66b', '#f5b942', '#b4883b'],
  sky: ['#cbe8ff', '#a9d8ff', '#6fb8f0', '#5c88ac'],
};

/** 기본·그늘로 4칸 명암을 만든다(밝음 = 기본 + 흰색 40%, 진한 그늘 = 그늘 + 잉크 35%). */
function rampFrom(base: string, shade: string): Ramp {
  return [mix(base, WHITE, 0.4), base, shade, mix(shade, INK, 0.35)];
}

/**
 * 마당 배경 4칸(#52 설계 Y11): 보상 4칸과 같은 규칙. 하늘은 보상 하늘, 울타리·해는 보상 노랑을 그대로 쓴다.
 * 풀: 기본 = --color-grass, 그늘 토큰이 없어 기본 + 잉크 20%. 모래: 기본 = --color-gold-soft, 그늘 = --color-gold.
 */
export const SCENE_RAMPS = {
  grass: rampFrom('#bfe8a6', mix('#bfe8a6', INK, 0.2)),
  sand: rampFrom('#fff1c9', '#ffd66b'),
  sky: REWARD_RAMPS.sky,
  wood: REWARD_RAMPS.yellow,
} as const satisfies Record<string, Ramp>;

/** 4칸 자리 표시를 보상 색으로 채운 새 격자. */
export function fillSlots(g: Grid, color: RewardColor): Grid {
  const ramp = REWARD_RAMPS[color];
  return recolor(
    g,
    Object.fromEntries(SLOT.map((slot, i) => [slot, ramp[i]!])),
  );
}
