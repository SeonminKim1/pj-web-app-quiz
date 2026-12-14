// 보상 그림(픽셀, 직접 그림). 스티커첩 칸, 결과 카드, 모은 스티커 시트, 놀이터가 같이 쓴다.
// 모자·작은 물건은 24칸 그림을 24·48·96px로, 큰 물건은 48칸 그림을 48·96px로만 그린다(설계 D1·D6).
// 그림은 src/lib/pixel/rewardShapes.ts, 네 색은 src/lib/pixel/palette.ts.
import type { ReactElement } from 'react';
import type { Reward } from '../lib/rewards.ts';
import { rewardGrid } from '../lib/pixel/rewardShapes.ts';
import { PixelSvg } from './PixelSvg.tsx';

/** 보상 그림. 장식이라 보조 기술에는 숨긴다(이름은 쓰는 쪽이 글자로 준다). */
export function RewardArt({
  reward,
  size = 48,
}: {
  reward: Reward;
  size?: number;
}): ReactElement | null {
  const grid = rewardGrid(reward);
  if (!grid) return null;
  return <PixelSvg grid={grid} size={size} data-reward={reward.id} />;
}
