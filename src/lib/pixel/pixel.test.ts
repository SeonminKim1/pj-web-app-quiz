import { describe, expect, it } from 'vitest';
import { PEST_ANIMALS, type PetPose } from '../pestAnimals.ts';
import {
  REWARDS,
  SHOP_ITEM_IDS,
  STARTER_ITEM_ID,
  getYardItem,
  type Reward,
  type RewardColor,
} from '../rewards.ts';
import { REWARD_RAMPS } from './palette.ts';
import {
  HEAD_CROP_CELLS,
  PET_CELLS,
  headCrop,
  headPoint,
  petGrid,
} from './pets.ts';
import { INK, mix, type Grid } from './raster.ts';
import {
  BIG_CELLS,
  SMALL_CELLS,
  WORN_HAT,
  rewardGrid,
  wornHatGrid,
} from './rewardShapes.ts';

const POSES: readonly PetPose[] = [
  'stand',
  'crouch',
  'stretch',
  'air',
  'land',
  'walkA',
  'walkB',
];
const MOODS = ['idle', 'smug', 'taunt', 'sulky', 'surprised', 'happy'] as const;
const COLORS: readonly RewardColor[] = ['pink', 'mint', 'yellow', 'sky'];

const filled = (g: Grid): number => g.px.flat().filter(Boolean).length;
const mask = (g: Grid): string =>
  g.px.map((row) => row.map((c) => (c ? '#' : '.')).join('')).join('\n');

// Value: protects=네 색 명암 16값이 규칙대로(밝음 = 기본+흰색 40%, 진한 그늘 = 그늘+잉크 35%, 기본·그늘 = 색 토큰, #51 D7); fails_when=표의 값을 손으로 바꾸거나 토큰과 어긋나면; why_new=팔레트 표가 새로 생김; seam=none; no_claim=색이 보기 좋은지
it('보상 네 색 × 4단계 명암이 규칙대로다', () => {
  const tokens: Record<RewardColor, [string, string]> = {
    pink: ['#ff9ebb', '#ff7aa3'],
    mint: ['#9be3cc', '#5fcfab'],
    yellow: ['#ffd66b', '#f5b942'],
    sky: ['#a9d8ff', '#6fb8f0'],
  };
  for (const color of COLORS) {
    const [base, shade] = tokens[color];
    expect(REWARD_RAMPS[color]).toEqual([
      mix(base, '#ffffff', 0.4),
      base,
      shade,
      mix(shade, INK, 0.35),
    ]);
  }
});

describe('보상 그림', () => {
  const all: Reward[] = [
    ...REWARDS.values(),
    ...[...SHOP_ITEM_IDS, STARTER_ITEM_ID].map((id) => getYardItem(id)!),
  ];

  // Value: protects=보상·놀이터 물건마다 그림이 있고 크기가 정해진 칸(작은 것 24, 큰 것 48, D1·D6); fails_when=새 모양을 보상 표에 넣고 그림을 안 그리면(빈 스티커); why_new=그림이 격자 생성으로 바뀜; seam=none; no_claim=그림이 보기 좋은지
  it('모든 보상에 비지 않은 격자가 있다', () => {
    for (const reward of all) {
      const g = rewardGrid(reward);
      expect(g, reward.id).toBeDefined();
      const cells = reward.kind === 'big' ? BIG_CELLS : SMALL_CELLS;
      expect([g!.w, g!.h], reward.id).toEqual([cells, cells]);
      expect(filled(g!), reward.id).toBeGreaterThan(20);
    }
  });

  // Value: protects=모자·작은 물건 한 모양에서 네 색이 나오고 모양은 같다(#51 완료 조건 8, D7 팔레트 교체); fails_when=색마다 다른 그림을 쓰거나 4칸 자리 표시가 남으면(@0 등); why_new=팔레트 교체가 새로 생김; seam=none; no_claim=none beyond protects
  it('같은 모양의 네 색은 모양(마스크)이 같고 색만 다르다', () => {
    for (const kind of ['hat', 'item'] as const) {
      const shapes = new Set(
        all.filter((r) => r.kind === kind).map((r) => r.shape),
      );
      for (const shape of shapes) {
        const grids = COLORS.map((color) =>
          rewardGrid({
            id: `${kind}-${shape}-${color}`,
            kind,
            shape,
            color,
            name: '',
          })!,
        );
        for (const g of grids) {
          expect(mask(g), shape).toBe(mask(grids[0]!));
          expect(
            g.px.flat().some((c) => c?.startsWith('@')),
            shape,
          ).toBe(false);
        }
        expect(new Set(grids.map((g) => JSON.stringify(g.px))).size).toBe(4);
      }
    }
  });
});

describe('동물 그림', () => {
  // Value: protects=동물 4종 × 방향 2 × 자세 7 그림이 모두 있다(빈 그림이면 화면에서 사라짐); fails_when=자세 표나 생성기가 한 조합에서 비거나 예외를 내면; why_new=동물이 격자 생성으로 바뀜; seam=none; no_claim=그림이 보기 좋은지
  it('모든 동물·방향·자세 그림이 40×40이고 비어 있지 않다', () => {
    for (const { id } of PEST_ANIMALS)
      for (const view of ['front', 'back'] as const)
        for (const pose of POSES) {
          const g = petGrid({ animal: id, view, pose });
          expect([g.w, g.h]).toEqual([PET_CELLS, PET_CELLS]);
          expect(filled(g), `${id} ${view} ${pose}`).toBeGreaterThan(150);
        }
  });

  // Value: protects=표정 6개는 앞대각 얼굴에서만 바뀌고, 뒷대각에는 얼굴이 없다(#51 D3); fails_when=표정 조각이 겹쳐지지 않거나 두 표정이 같은 그림이거나 뒷모습에 얼굴을 그리면; why_new=표정이 픽셀 조각으로 바뀜; seam=none; no_claim=표정이 읽히는지(눈으로 봄)
  it('앞대각은 표정마다 다르고, 뒷대각은 표정과 상관없다', () => {
    for (const { id } of PEST_ANIMALS) {
      const fronts = MOODS.map((mood) =>
        JSON.stringify(petGrid({ animal: id, mood }).px),
      );
      expect(new Set(fronts).size, id).toBe(MOODS.length);
      const backs = MOODS.map((mood) =>
        JSON.stringify(petGrid({ animal: id, view: 'back', mood }).px),
      );
      expect(new Set(backs).size, id).toBe(1);
    }
  });

  // Value: protects=모든 동물·자세에 머리 점이 있고 쓴 모자(16×12)가 40×40 그림 안에 들어오며, 모자를 씌우면 그림에 겹친다(#51 D10); fails_when=머리 점이 위로 벗어나 모자가 잘리거나 모자를 안 그리면; why_new=모자가 픽셀 "쓴 모양"으로 바뀜; seam=none; no_claim=모자가 머리에 예쁘게 앉는지(눈으로 봄)
  it('쓴 모자는 모든 동물·자세에서 그림 안, 머리 위에 겹친다', () => {
    const hat = REWARDS.get('hat-tophat-pink')!;
    const worn = wornHatGrid(hat);
    expect([worn.w, worn.h]).toEqual([WORN_HAT.w, WORN_HAT.h]);
    expect(filled(worn)).toBeGreaterThan(20);
    for (const { id } of PEST_ANIMALS)
      for (const pose of POSES) {
        const p = headPoint(id, pose);
        const left = p.x - WORN_HAT.w / 2;
        const top = p.y - (WORN_HAT.h - 1);
        expect(left, `${id} ${pose}`).toBeGreaterThanOrEqual(0);
        expect(top, `${id} ${pose}`).toBeGreaterThanOrEqual(0);
        expect(left + WORN_HAT.w, `${id} ${pose}`).toBeLessThanOrEqual(
          PET_CELLS,
        );
        for (const view of ['front', 'back'] as const) {
          const bare = petGrid({ animal: id, view, pose });
          const dressed = petGrid({ animal: id, view, pose, hat });
          expect(JSON.stringify(dressed.px)).not.toBe(JSON.stringify(bare.px));
        }
      }
  });

  // Value: protects=머리만 보이는 그림(홈 방해꾼 버튼)에서 쓴 모자 칸이 하나도 잘리지 않는다; fails_when=머리 창이 모자 꼭대기보다 아래에서 시작하면(고깔·높은 모자); why_new=모자를 머리 점 위에 찍게 바뀜; seam=none; no_claim=창 안 얼굴 배치가 보기 좋은지(눈으로 봄)
  it('머리만 보이는 창에 쓴 모자가 다 들어온다', () => {
    const hats = [...REWARDS.values()].filter((r) => r.kind === 'hat');
    for (const { id } of PEST_ANIMALS) {
      const bare = petGrid({ animal: id });
      for (const hat of hats) {
        const dressed = petGrid({ animal: id, hat });
        const crop = headCrop(id, hat);
        for (let y = 0; y < PET_CELLS; y++)
          for (let x = 0; x < PET_CELLS; x++) {
            if (dressed.px[y][x] === bare.px[y][x]) continue;
            const inside =
              x >= crop.x &&
              x < crop.x + HEAD_CROP_CELLS &&
              y >= crop.y &&
              y < crop.y + HEAD_CROP_CELLS;
            expect(inside, `${id} ${hat.id} (${x},${y})`).toBe(true);
          }
      }
    }
  });
});
