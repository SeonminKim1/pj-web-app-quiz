import { describe, expect, it } from 'vitest';
import type { PetId } from '../types/settings.ts';
import {
  MAX_GAIT_LIFT,
  PEST_ANIMALS,
  gaitFrame,
  getPestAnimal,
  hopFrame,
  isPetId,
  nextCoverDelayFor,
} from './pestAnimals.ts';

// PetId 유니온의 모든 값. 유니온에 값을 더하면 이 객체도 고쳐야 타입 검사를 통과한다.
const ALL_IDS: Record<PetId, true> = {
  rabbit: true,
  dog: true,
  cat: true,
  squirrel: true,
};

describe('PEST_ANIMALS', () => {
  it('타입의 모든 동물을 한 번씩, spec 순서로 담는다', () => {
    const ids = PEST_ANIMALS.map((animal) => animal.id);
    expect(ids).toEqual(['rabbit', 'dog', 'cat', 'squirrel']);
    expect([...ids].sort()).toEqual(Object.keys(ALL_IDS).sort());
  });

  it('spec 표의 이름·물건·빠르기·가리기 간격', () => {
    expect(
      PEST_ANIMALS.map((a) => [
        a.label,
        a.toy,
        a.speed,
        a.coverDelay.min,
        a.coverDelay.max,
      ]),
    ).toEqual([
      ['토끼', '당근', 90, 15_000, 30_000],
      ['강아지', '뼈다귀', 50, 30_000, 50_000],
      ['고양이', '털실 공', 65, 20_000, 40_000],
      ['다람쥐', '도토리', 130, 12_000, 25_000],
    ]);
  });

  it('강아지는 토끼보다 느리고 덜 자주 가린다', () => {
    const rabbit = getPestAnimal('rabbit');
    const dog = getPestAnimal('dog');
    expect(dog.speed).toBeLessThan(rabbit.speed);
    expect(dog.coverDelay.min).toBeGreaterThanOrEqual(rabbit.coverDelay.max);
    expect(dog.gait.kind).toBe('walk');
  });
});

describe('isPetId / getPestAnimal', () => {
  it('고를 수 있는 동물 id만 true', () => {
    expect(isPetId('dog')).toBe(true);
    expect(isPetId('dragon')).toBe(false);
    expect(isPetId(undefined)).toBe(false);
    expect(getPestAnimal('cat').label).toBe('고양이');
  });
});

// Value: protects=걸음 프레임(#51 D9): 깡충은 웅크림→뻗음→공중→착지 순서와 정수 높이, 걷기는 다리 두 장에 뜨지 않음, 프레임 길이가 시범 값; fails_when=순서·길이가 바뀌거나 강아지·고양이가 다시 뜨거나 높이가 정수가 아니면; why_new=걸음이 bob/hop 곡선에서 프레임으로 바뀜; seam=none; no_claim=그림 모양
describe('gaitFrame', () => {
  it('자세 순서·높이·프레임 길이', () => {
    const rabbit = getPestAnimal('rabbit').gait;
    expect(rabbit.frameMs).toBe(100);
    expect(
      [0, 0.1, 0.2, 0.3, 0.4].map((s) =>
        gaitFrame({ gait: rabbit, seconds: s }),
      ),
    ).toEqual([
      { pose: 'crouch', lift: 0 },
      { pose: 'stretch', lift: 3 },
      { pose: 'air', lift: 7 },
      { pose: 'land', lift: 1 },
      { pose: 'crouch', lift: 0 },
    ]);
    for (const id of ['dog', 'cat'] as const) {
      const gait = getPestAnimal(id).gait;
      const poses = [0, 1, 2].map((i) =>
        gaitFrame({ gait, seconds: (i * gait.frameMs) / 1000 }),
      );
      expect(poses.map((p) => p.pose)).toEqual(['walkA', 'walkB', 'walkA']);
      expect(poses.every((p) => p.lift === 0)).toBe(true);
    }
    expect(getPestAnimal('dog').gait.frameMs).toBe(160);
    expect(getPestAnimal('cat').gait.frameMs).toBe(220);
    expect(getPestAnimal('squirrel').gait.frameMs).toBe(60);
    for (const animal of PEST_ANIMALS)
      for (const t of [0.05, 0.13, 0.5, 1.7]) {
        const { lift } = gaitFrame({ gait: animal.gait, seconds: t });
        expect(Number.isInteger(lift)).toBe(true);
        expect(lift).toBeLessThanOrEqual(MAX_GAIT_LIFT);
      }
  });
});

describe('nextCoverDelayFor', () => {
  it('그 동물의 간격 범위 안 정수(난수 0 → 최소, 1 이상 → 최대)', () => {
    const dog = getPestAnimal('dog');
    expect(nextCoverDelayFor({ animal: dog, random: () => 0 })).toBe(30_000);
    expect(nextCoverDelayFor({ animal: dog, random: () => 1 })).toBe(50_000);
    const middle = nextCoverDelayFor({ animal: dog, random: () => 0.5 });
    expect(Number.isInteger(middle)).toBe(true);
    expect(middle).toBeGreaterThan(30_000);
    expect(middle).toBeLessThan(50_000);
  });
});

describe('hopFrame', () => {
  // Value: protects=한 번 폴짝에서 웅크림은 땅에서, 가장 높은 때는 공중 자세, 끝은 땅; fails_when=높이와 자세를 따로 계산해 웅크린 채 떠 있으면; why_new=픽셀 자세 프레임(#51 D9)이 생김; seam=none; no_claim=폴짝이 자연스러워 보이는지(눈으로 봄)
  it('웅크림은 땅에서, 가장 높을 때는 공중, 끝나면 땅에 선다', () => {
    const height = 6;
    const at = (t: number) => hopFrame({ t, height });
    for (let t = 0; t <= 1; t += 0.01) {
      const f = at(t);
      expect(Number.isInteger(f.lift)).toBe(true);
      if (f.pose === 'crouch') expect(f.lift).toBe(0);
      if (f.lift === height) expect(f.pose).toBe('air');
      if (f.pose === 'land') expect(f.lift).toBeLessThanOrEqual(height / 2);
    }
    expect(at(0)).toEqual({ pose: 'crouch', lift: 0 });
    expect(at(1).lift).toBe(0);
    expect(at(0.55)).toEqual({ pose: 'air', lift: height });
  });
});
