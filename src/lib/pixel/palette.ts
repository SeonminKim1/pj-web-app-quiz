// 보상 네 색(설계 D7): 모자·작은 물건은 색 대신 4칸(밝음·기본·그늘·진한 그늘)으로 그리고, 보상 색이 4칸을 채운다.
// 그림 하나로 네 색 보상이 나온다. 기본·그늘은 src/index.css 토큰(--color-pink 등)과 같은 값이다.
// 밝음 = 기본에 흰색 40%, 진한 그늘 = 그늘에 잉크 35%(palette.test.ts가 규칙을 확인한다).
import type { RewardColor } from '../rewards.ts';
import { recolor, type Grid, type Ramp } from './raster.ts';

/** 그림에 쓰는 4칸 자리 표시(실제 색이 아니다). */
export const SLOT: Ramp = ['@0', '@1', '@2', '@3'];

/** 보상 색 → [밝음, 기본, 그늘, 진한 그늘]. 16개 값은 여기 한 곳에만 둔다. */
export const REWARD_RAMPS: Readonly<Record<RewardColor, Ramp>> = {
  pink: ['#ffc5d6', '#ff9ebb', '#ff7aa3', '#ba5f7a'],
  mint: ['#c3eee0', '#9be3cc', '#5fcfab', '#52977f'],
  yellow: ['#ffe6a6', '#ffd66b', '#f5b942', '#b4883b'],
  sky: ['#cbe8ff', '#a9d8ff', '#6fb8f0', '#5c88ac'],
};

/** 4칸 자리 표시를 보상 색으로 채운 새 격자. */
export function fillSlots(g: Grid, color: RewardColor): Grid {
  const ramp = REWARD_RAMPS[color];
  return recolor(
    g,
    Object.fromEntries(SLOT.map((slot, i) => [slot, ramp[i]!])),
  );
}
