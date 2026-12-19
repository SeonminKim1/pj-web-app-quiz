import { describe, expect, it } from 'vitest';
import { gaitFrame, getPestAnimal, MAX_GAIT_LIFT } from './pestAnimals.ts';
import { facingSide, type Point } from './pestMotion.ts';
import {
  LINE_SPOTS,
  insidePoly,
  obstacles,
  walkPolygon,
  type Floor,
} from './yardLayout.ts';
import type { RandomFn } from './random.ts';
import {
  crouchAmount,
  crowdsSpot,
  makeWigglePath,
  nearDistance,
  paceGait,
  pickIdleAction,
  pickPace,
  redirectHome,
  separation,
  startYardAnimal,
  stepYard,
  wigglePoint,
  yardSpeed,
  YARD_MOTION,
  type YardAnimalState,
} from './yardMotion.ts';
import type { PetId } from '../types/settings.ts';

// 결과가 정해지는 난수(mulberry32).
function seeded(seed: number): RandomFn {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 정해진 값을 차례로 돌려주고, 다 쓰면 fallback. */
function queue(values: number[], fallback = 0): RandomFn {
  const rest = [...values];
  return () => rest.shift() ?? fallback;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// 동작 테스트는 예전 360 × 300 마당과 같은 직사각형 바닥에서 돈다(#52 R4: 단언은 그대로, 입력만 바닥으로).
const AREA = { width: 360, height: 300 };
const GRASS_TOP = 66;

/** 크기 size 동물의 직사각형 바닥(예전 yardBounds와 같은 범위, 장애물 없음). */
function rectFloor(size: number): Floor {
  const left = size / 2;
  const right = AREA.width - size / 2;
  const top = Math.max(GRASS_TOP + 8, size + MAX_GAIT_LIFT);
  const bottom = AREA.height - 4;
  return {
    poly: [
      { x: left, y: top },
      { x: right, y: top },
      { x: right, y: bottom },
      { x: left, y: bottom },
    ],
    obstacles: [],
  };
}

function animal(
  id: PetId,
  point: Point,
  random: RandomFn,
  homeSpot?: Point,
): YardAnimalState {
  const size = id === 'rabbit' ? 60 : 50;
  return startYardAnimal({
    id,
    size,
    point,
    floor: rectFloor(size),
    homeSpot,
    random,
  });
}

/** 360 × 300 마당의 네 마리(아래 줄 자리에서 시작, 고양이만 좋아하는 물건 옆). */
function yard(random: RandomFn): YardAnimalState[] {
  const catHome = { x: 180, y: 180 };
  return [
    animal('dog', { x: 40, y: 290 }, random),
    animal('cat', catHome, random, catHome),
    animal('squirrel', { x: 200, y: 290 }, random),
    animal('rabbit', { x: 300, y: 290 }, random),
  ];
}

const DT = 1 / 60;

describe('stepYard 시뮬레이션', () => {
  // Value: protects=동물끼리 겹치지 않고(D48) 마당 밖으로 안 나가며 170px/초를 넘지 않고(D49) 2초 넘게 갇히지 않는다; fails_when=비켜 가기·막힘 처리·범위 당기기·상한이 빠지면; why_new=새 규칙; seam=none; no_claim=실제 화면의 그림 겹침 모양
  it.each([1, 2, 3, 4, 5])(
    '씨앗 %i: 60초 동안 겹침 없음, 범위 안, 속도 상한, 갇힘 없음',
    (seed) => {
      const random = seeded(seed);
      const world = yard(random);
      const still = world.map(() => 0);
      for (let i = 0; i < 60 / DT; i++) {
        const before = world.map((a) => ({ ...a.point }));
        stepYard(world, DT, random);
        for (const [j, a] of world.entries()) {
          expect(insidePoly(a.point, a.floor.poly)).toBe(true);
          const moved = distance(before[j]!, a.point);
          expect(moved).toBeLessThanOrEqual(YARD_MOTION.speedCap * DT + 1e-6);
          for (const b of world.slice(j + 1)) {
            expect(distance(a.point, b.point)).toBeGreaterThanOrEqual(
              nearDistance(a, b) * 0.8,
            );
          }
          // 걷거나 쫓는 중에 제자리인 시간: 막힘 처리(2초) 뒤에는 쉬기로 넘어간다.
          const going =
            a.activity.kind === 'walk' || a.activity.kind === 'chase';
          still[j] = going && moved < 0.01 ? still[j]! + DT : 0;
          expect(still[j]).toBeLessThan(YARD_MOTION.stuckMs / 1000 + 0.1);
        }
      }
    },
  );

  // Value: protects=비켜 가기·쫓기를 더해도 좋아하는 물건 곁에서 보내는 시간이 D40 일정대로 약 절반으로 남는다; fails_when=쫓기·우회가 물건 곁 시간을 크게 줄이면; why_new=새 놀이가 시간을 뺏을 수 있음; seam=none; no_claim=사람이 느끼는 "좋아한다"는 인상
  it('5분 동안 좋아하는 물건 곁에서 평균 45% 이상 보낸다', () => {
    const fractions: number[] = [];
    for (let seed = 0; seed < 10; seed++) {
      const random = seeded(seed);
      const world = yard(random);
      const cat = world[1]!;
      let near = 0;
      const frames = 300 / DT;
      for (let i = 0; i < frames; i++) {
        stepYard(world, DT, random);
        if (distance(cat.point, cat.homeSpot!) < nearDistance(cat, cat)) near++;
      }
      fractions.push(near / frames);
    }
    const average = fractions.reduce((a, b) => a + b) / fractions.length;
    expect(average).toBeGreaterThanOrEqual(0.45);
  });

  // Value: protects=그림이 좌우로 0.4초 안에 다시 뒤집히지 않는다(D52); fails_when=피해 가며 방향을 바로바로 따르면; why_new=비켜 가기로 방향이 자주 바뀜; seam=none; no_claim=CSS 전환 모양
  it('화면에 보이는 좌우 뒤집기 간격이 모두 0.4초 이상이다', () => {
    const random = seeded(7);
    const world = yard(random);
    const flips = world.map(() => 1);
    const lastFlip = world.map(() => -Infinity);
    let flipsSeen = 0;
    for (let i = 0; i < 60 / DT; i++) {
      stepYard(world, DT, random);
      const now = (i + 1) * DT;
      for (const [j, a] of world.entries()) {
        const flip = facingSide({ facing: a.facing, flip: flips[j]! });
        if (flip !== flips[j]) {
          expect(now - lastFlip[j]!).toBeGreaterThanOrEqual(
            YARD_MOTION.sideHoldS - DT,
          );
          lastFlip[j] = now;
          flips[j] = flip;
          flipsSeen++;
        }
      }
    }
    expect(flipsSeen).toBeGreaterThan(0);
  });
});

// Value: protects=쿼터뷰 바닥에서 동물이 다각형 밖으로 나가거나 놀이기구·큰 물건 안으로 들어가지 않는다(#52 Y16, AC4); fails_when=장애물을 이웃으로 넣지 않거나 당기기가 다각형을 무시하면; why_new=바닥이 다각형 + 장애물로 바뀜; seam=none; no_claim=그림이 겹쳐 보이는 모양
describe('쿼터뷰 바닥(#52)', () => {
  it.each([1, 2, 3, 4, 5])(
    '씨앗 %i: 60초 동안 바닥 밖·장애물 안 0회',
    (seed) => {
      const random = seeded(seed);
      const ids: PetId[] = ['dog', 'cat', 'squirrel', 'rabbit'];
      const world = ids.map((id, slot) => {
        const floor: Floor = {
          poly: walkPolygon({ width: 360, height: 650 }, 40),
          obstacles: obstacles([4]),
        };
        return startYardAnimal({
          id,
          size: 40,
          point: LINE_SPOTS[slot]!,
          floor,
          homeSpot: undefined,
          random,
        });
      });
      for (let i = 0; i < 60 / DT; i++) {
        stepYard(world, DT, random);
        for (const a of world) {
          expect(insidePoly(a.point, a.floor.poly)).toBe(true);
          for (const o of a.floor.obstacles)
            expect(distance(a.point, o.center)).toBeGreaterThanOrEqual(
              o.radius - 0.5,
            );
        }
      }
    },
  );
});

describe('비켜 가기(D48)', () => {
  // Value: protects=가까운 이웃에게서 밀려나고 멀면 힘이 없다; fails_when=방향·범위가 뒤집히면; why_new=새 함수; seam=none; no_claim=none beyond protects
  it('가까운 이웃 반대쪽으로 밀고, 범위 밖이면 0', () => {
    const self = { point: { x: 100, y: 100 }, size: 50 };
    const near = separation(self, [{ point: { x: 120, y: 100 }, size: 50 }]);
    expect(near.x).toBeLessThan(0);
    expect(near.y).toBeCloseTo(0);
    const far = separation(self, [{ point: { x: 200, y: 100 }, size: 50 }]);
    expect(far).toEqual({ x: 0, y: 0 });
  });

  // Value: protects=쉬는 동물이 길을 막아도 걷는 쪽이 돌아가 지나간다(D48); fails_when=그대로 뚫고 가거나 영원히 멈추면; why_new=새 규칙; seam=none; no_claim=none beyond protects
  it('가운데 쉬는 동물을 피해 돌아가 목표에 닿는다', () => {
    const random = queue([], 0.3);
    const blocker = animal('dog', { x: 180, y: 200 }, random);
    blocker.activity = {
      kind: 'rest',
      left: 1e9,
      action: undefined,
      nextAction: 1e9,
    };
    const walker = animal('cat', { x: 60, y: 200 }, random);
    const to = { x: 300, y: 200 };
    walker.activity = {
      kind: 'walk',
      path: { from: walker.point, to, amp: 0, waves: 1 },
      pace: 'normal',
      best: distance(walker.point, to),
      stuck: 0,
    };
    let closest = Infinity;
    for (let i = 0; i < 10 / DT && walker.activity.kind === 'walk'; i++) {
      stepYard([blocker, walker], DT, random);
      closest = Math.min(closest, distance(walker.point, blocker.point));
    }
    expect(closest).toBeGreaterThanOrEqual(nearDistance(walker, blocker) * 0.8);
    expect(blocker.point).toEqual({ x: 180, y: 200 });
    expect(distance(walker.point, to)).toBeLessThan(1);
  });

  // Value: protects=이미 목표 자리에 있으면(물건을 놓은 칸이 지금 자리) 바로 도착해 쉰다; fails_when=left === 0 처리가 빠져 2초 동안 제자리 걸음(hop)을 하면; why_new=다른 테스트는 모두 떨어진 목표만 씀; seam=none; no_claim=none beyond protects
  // Generated by /ship test coverage audit.
  it('목표가 지금 자리면 제자리 걸음 없이 바로 쉰다', () => {
    const random = queue([], 0.3);
    const spot = { x: 180, y: 200 };
    const a = animal('cat', { ...spot }, random);
    a.homeSpot = { ...spot };
    redirectHome(a, random);
    expect(a.activity.kind).toBe('walk');
    stepYard([a], DT, random);
    expect(a.activity.kind).toBe('rest');
    expect(a.point).toEqual(spot);
    expect(a.hop).toBe(0);
  });
});

describe('구불구불·빠르기(D49)', () => {
  // Value: protects=옆 흔들림이 출발·도착에서 0이고 중간 폭이 8~16px; fails_when=끝점이 어긋나 목표에 못 서면; why_new=새 길; seam=none; no_claim=none beyond protects
  it('길의 양 끝은 곧은 선 위, 가운데 흔들림은 8~16px', () => {
    const from = { x: 0, y: 0 };
    const to = { x: 200, y: 0 };
    for (const r of [0, 0.999]) {
      const path = makeWigglePath({ from, to, random: () => r });
      expect(wigglePoint(path, 0)).toEqual(from);
      expect(wigglePoint(path, 1).x).toBeCloseTo(200);
      expect(wigglePoint(path, 1).y).toBeCloseTo(0);
      let max = 0;
      for (let u = 0; u <= 1; u += 0.01)
        max = Math.max(max, Math.abs(wigglePoint(path, u).y));
      expect(max).toBeGreaterThanOrEqual(YARD_MOTION.wiggleMin - 0.01);
      expect(max).toBeLessThanOrEqual(YARD_MOTION.wiggleMax + 0.01);
    }
  });

  // Value: protects=빠르기는 보통·느릿·달리기 중 하나이고 random 0은 보통; fails_when=구간 비율이 바뀌면; why_new=새 표; seam=none; no_claim=none beyond protects
  it.each([
    [0, 'normal'],
    [0.59, 'normal'],
    [0.6, 'slow'],
    [0.79, 'slow'],
    [0.8, 'run'],
    [0.99, 'run'],
  ] as const)('random %f → %s', (r, pace) => {
    expect(pickPace(() => r)).toBe(pace);
  });

  // Value: protects=모든 배수를 곱해도 170px/초를 넘지 않는다; fails_when=상한이 빠지면 다람쥐가 234px/초; why_new=새 상한; seam=none; no_claim=none beyond protects
  it('다람쥐 달리기는 170px/초에서 멈춘다', () => {
    expect(yardSpeed(getPestAnimal('squirrel').speed, 1.8)).toBe(170);
    expect(yardSpeed(getPestAnimal('dog').speed, 1.8)).toBe(90);
  });

  // Value: protects=느릿느릿 구간은 걸음도 느리고 낮다(높이 0.7배, 정수 칸); fails_when=속도만 줄이거나 높이가 정수가 아니면(픽셀 흐림); why_new=새 걸음(#51에서 프레임 걸음으로); seam=none; no_claim=none beyond protects
  it('느릿느릿 걸음은 높이 0.7배(정수로 반올림), 프레임 길이 1/0.6배', () => {
    const gait = getPestAnimal('rabbit').gait;
    const slow = paceGait(gait, 'slow');
    const peak = (g: typeof gait) =>
      Math.max(
        ...Array.from(
          { length: 400 },
          (_, i) => gaitFrame({ gait: g, seconds: i / 100 }).lift,
        ),
      );
    expect(peak(slow)).toBe(Math.round(peak(gait) * 0.7));
    expect(Number.isInteger(peak(slow))).toBe(true);
    expect(slow.frameMs).toBeCloseTo(gait.frameMs / 0.6);
  });
});

describe('제자리 동작(D50)', () => {
  // Value: protects=random 0은 두리번, 나머지는 폴짝·웅크리기; fails_when=고르는 비율이 바뀌면; why_new=새 동작; seam=none; no_claim=none beyond protects
  it('동작 고르기', () => {
    expect(pickIdleAction(() => 0)).toBe('look');
    expect(pickIdleAction(() => 0.5)).toBe('hop');
    expect(pickIdleAction(() => 0.9)).toBe('crouch');
  });

  // Value: protects=웅크리기는 0.25초에 들어가 1.5초 머물고 0.25초에 나온다; fails_when=수치가 바뀌면; why_new=새 자세; seam=none; no_claim=none beyond protects
  it('웅크린 정도', () => {
    expect(crouchAmount(0)).toBe(0);
    expect(crouchAmount(0.125)).toBeCloseTo(0.5);
    expect(crouchAmount(0.25)).toBe(1);
    expect(crouchAmount(1.75)).toBe(1);
    expect(crouchAmount(1.875)).toBeCloseTo(0.5);
    expect(crouchAmount(2)).toBe(0);
  });

  // Value: protects=반 넘게 웅크리면 웅크림 자세 프레임, 폴짝은 깡충 프레임과 정수 높이(#51 D9); fails_when=웅크리기·폴짝이 자세를 바꾸지 않거나 높이가 정수가 아니면; why_new=몸 늘이기 대신 자세 프레임; seam=none; no_claim=그림 모양
  it('웅크리기는 웅크림 자세, 폴짝은 깡충 자세와 정수 높이', () => {
    for (const [kind, seen] of [
      ['crouch', ['crouch']],
      ['hop', ['crouch', 'stretch', 'air', 'land']],
    ] as const) {
      const a = animal('cat', { x: 180, y: 200 }, () => 0.5);
      a.activity = {
        kind: 'rest',
        left: 20_000,
        action: { kind, t: 0 },
        nextAction: 3_000,
      };
      const poses = new Set<string>();
      for (let i = 0; i < 2 / DT; i++) {
        stepYard([a], DT, () => 0.5);
        poses.add(a.pose);
        expect(Number.isInteger(a.hop)).toBe(true);
      }
      for (const pose of seen) expect(poses).toContain(pose);
      expect(a.pose).toBe('stand');
    }
  });

  // Value: protects=쉬는 동안 2~4초마다 동작하고, 웅크리기는 끝까지 갔다 돌아온다; fails_when=간격·끝 처리가 빠지면; why_new=새 동작; seam=none; no_claim=none beyond protects
  it('쉬는 동안 2~4초 뒤 동작이 나오고, 웅크리기가 끝까지 간다', () => {
    const random: RandomFn = () => 0.9;
    const a = animal('cat', { x: 180, y: 200 }, random);
    a.activity = {
      kind: 'rest',
      left: 20_000,
      action: undefined,
      nextAction: 3_000,
    };
    const starts: number[] = [];
    let maxSquash = 0;
    let was = false;
    for (let i = 0; i < 12 / DT; i++) {
      stepYard([a], DT, random);
      const act = a.activity;
      const on = act.kind === 'rest' && act.action !== undefined;
      if (on && !was) starts.push((i + 1) * DT);
      was = on;
      maxSquash = Math.max(maxSquash, a.squash);
    }
    expect(starts[0]).toBeCloseTo(3, 1);
    // 웅크리기 2초 + 다음 간격 2~4초(random 0.9 → 4초).
    expect(starts[1]! - starts[0]!).toBeCloseTo(2 + 3.9, 0);
    expect(maxSquash).toBe(1);
    expect(a.squash).toBe(0);
  });

  // Value: protects=쉬는 시간이 웅크리기 도중 끝나도 자세를 끝까지 마치고 펴진 채(squash 0) 걷기 시작한다(D50); fails_when=afterRest가 동작 중에도 불려 웅크린 채 걸으면(stepWalk는 squash를 되돌리지 않음); why_new=위 테스트는 쉬는 시간이 충분히 길 때만 봄; seam=none; no_claim=화면의 CSS 전환
  // Generated by /ship test coverage audit.
  it('쉬는 시간이 웅크리기 도중 끝나도 다 마친 뒤 펴고 걷는다', () => {
    const random: RandomFn = () => 0.9;
    const a = animal('cat', { x: 180, y: 200 }, random);
    a.activity = {
      kind: 'rest',
      left: 500,
      action: undefined,
      nextAction: 100,
    };
    let t = 0;
    while (a.activity.kind === 'rest' && t < 5) {
      stepYard([a], DT, random);
      t += DT;
      if (t > 0.6 && t < 1.8) {
        expect(a.activity.kind).toBe('rest');
        expect(a.squash).toBe(1);
      }
    }
    expect(a.activity.kind).toBe('walk');
    expect(t).toBeGreaterThanOrEqual(2.1 - DT);
    expect(a.squash).toBe(0);
  });

  // Value: protects=두리번은 왼쪽 0.5초·오른쪽 0.5초를 보고 끝나면 정면으로 돌아온다(D50); fails_when=방향 부호·반쪽 시간·끝난 뒤 되돌리기가 바뀌면; why_new=위 테스트는 웅크리기(random 0.9)만 봄; seam=none; no_claim=그림 뒤집기 CSS
  // Generated by /ship test coverage audit.
  it('두리번은 왼쪽, 오른쪽을 보고 정면으로 돌아온다', () => {
    const random: RandomFn = () => 0;
    const a = animal('cat', { x: 180, y: 200 }, random);
    a.activity = { kind: 'rest', left: 1e9, action: undefined, nextAction: 1 };
    const facings: { t: number; facing: number; side: number }[] = [];
    for (let i = 0; i < 1.5 / DT; i++) {
      stepYard([a], DT, random);
      const act = a.activity;
      if (act.kind === 'rest' && act.action)
        facings.push({ t: act.action.t, facing: a.facing, side: a.side });
    }
    const early = facings.find((f) => f.t > 0.2 && f.t < 0.4)!;
    const late = facings.find((f) => f.t > 0.6 && f.t < 0.9)!;
    expect(early).toMatchObject({ facing: -Math.PI / 2, side: -1 });
    expect(late).toMatchObject({ facing: Math.PI / 2, side: 1 });
    expect(a.activity).toMatchObject({ kind: 'rest', action: undefined });
    expect(a.facing).toBe(0);
  });

  // Value: protects=두리번도 좌우를 바꾼 지 0.4초 안에는 다시 바꾸지 않는다(D52); fails_when=stepRest가 sideHeld를 보지 않고 바로 바꾸면; why_new=위 테스트는 오래 쉰 뒤(유지 시간 지난) 두리번만 봄; seam=none; no_claim=그림 뒤집기 CSS
  it('막 오른쪽으로 돈 직후의 두리번은 0.4초가 지나야 왼쪽을 본다', () => {
    const random: RandomFn = () => 0;
    const a = animal('cat', { x: 180, y: 200 }, random);
    a.activity = {
      kind: 'rest',
      left: 1e9,
      action: { kind: 'look', t: 0 },
      nextAction: 1e9,
    };
    a.side = 1;
    a.sideHeld = 0.1;
    const sides: { t: number; side: number }[] = [];
    for (let i = 0; i < 0.45 / DT; i++) {
      stepYard([a], DT, random);
      sides.push({ t: i * DT, side: a.side });
    }
    expect(sides.filter((f) => f.t < 0.25).every((f) => f.side === 1)).toBe(
      true,
    );
    expect(sides.at(-1)!.side).toBe(-1);
  });
});

describe('쫓기·달아나기(D51)', () => {
  // random: 쫓기(0.9) → 대상 첫째(0) → 쫓는 시간 3초(0) → 나머지 0.3.
  const chaseRandom = () => queue([0.9, 0, 0], 0.3);

  function pair(targetHome?: Point) {
    const setupRandom: RandomFn = () => 0.3;
    const chaser = animal('dog', { x: 100, y: 200 }, setupRandom);
    const target = animal('cat', { x: 180, y: 200 }, setupRandom, targetHome);
    const random = chaseRandom();
    chaser.activity = {
      kind: 'rest',
      left: 0,
      action: undefined,
      nextAction: 1e9,
    };
    target.activity = {
      kind: 'rest',
      left: 1e9,
      action: undefined,
      nextAction: 1e9,
    };
    return { random, chaser, target };
  }

  // Value: protects=쫓기면 폴짝 뒤 반대쪽으로 달아나고, 3~5초 안에 끝난다; fails_when=쫓기는 쪽이 가만히 있거나 끝나지 않으면; why_new=새 놀이; seam=none; no_claim=none beyond protects
  it('쫓기는 동물이 폴짝 뛴 뒤 반대쪽으로 달아나고, 쫓기가 끝난다', () => {
    const { random, chaser, target } = pair();
    stepYard([chaser, target], DT, random);
    expect(chaser.activity.kind).toBe('chase');
    expect(target.activity.kind).toBe('flee');
    let hopped = 0;
    for (let i = 0; i < 0.25 / DT; i++) {
      stepYard([chaser, target], DT, random);
      hopped = Math.max(hopped, target.hop);
    }
    expect(hopped).toBeGreaterThan(5);
    const x = target.point.x;
    for (let i = 0; i < 0.5 / DT; i++) stepYard([chaser, target], DT, random);
    expect(target.point.x).toBeGreaterThan(x);
    let t = 0.75;
    while (chaser.activity.kind === 'chase' && t < 10) {
      stepYard([chaser, target], DT, random);
      t += DT;
    }
    // gstack-timing-ok: t는 고정 dt를 더한 시뮬레이션 시간이다(벽시계 아님).
    expect(t).toBeLessThanOrEqual(5.05);
    expect(target.activity.kind).not.toBe('flee');
  });

  // Value: protects=좋아하는 물건 곁에 있는 동물은 쫓겨도 달아나지 않는다(D40 유지); fails_when=home에서도 달아나면; why_new=새 놀이; seam=none; no_claim=none beyond protects
  it('좋아하는 물건 곁에서는 달아나지 않는다', () => {
    const { random, chaser, target } = pair({ x: 180, y: 200 });
    stepYard([chaser, target], DT, random);
    expect(target.activity.kind).toBe('rest');
    expect(target.point).toEqual({ x: 180, y: 200 });
  });

  // Value: protects=쫓는 중에 좋아하는 물건이 놓이면 바로 그쪽으로(D40); fails_when=쫓기를 끝까지 하면; why_new=새 놀이; seam=none; no_claim=none beyond protects
  it('쫓던 중 좋아하는 물건이 놓이면 바로 그쪽으로 걷는다', () => {
    const { random, chaser, target } = pair();
    stepYard([chaser, target], DT, random);
    expect(chaser.activity.kind).toBe('chase');
    chaser.homeSpot = { x: 60, y: 120 };
    redirectHome(chaser, random);
    expect(chaser.leg.kind).toBe('home');
    expect(chaser.activity).toMatchObject({
      kind: 'walk',
      path: { to: { x: 60, y: 120 } },
    });
  });

  // Value: protects=쫓기던 동물에게 좋아하는 물건이 놓이면 쫓던 쪽이 바로 그만둔다(D40·D51); fails_when=stepChase의 goingHome 확인이 빠져 물건 쪽으로 가는 동물을 계속 쫓으면; why_new=위 테스트는 쫓는 쪽에 물건이 놓이는 경우만 봄; seam=none; no_claim=none beyond protects
  // Generated by /ship test coverage audit.
  it('쫓기던 동물에게 물건이 놓이면 쫓던 쪽이 바로 멈춘다', () => {
    const { random, chaser, target } = pair();
    stepYard([chaser, target], DT, random);
    expect(target.activity.kind).toBe('flee');
    target.homeSpot = { x: 300, y: 120 };
    redirectHome(target, random);
    stepYard([chaser, target], DT, random);
    expect(chaser.activity.kind).toBe('rest');
    expect(target.activity.kind).toBe('walk');
  });

  // Value: protects=웅크리던 동물이 쫓기면 펴고(squash 0) 달아난다; fails_when=달아나기로 바꿀 때 squash를 그대로 두어 납작한 채 3~5초 도망가면; why_new=다른 D51 테스트는 동작 없이 쉬는 대상만 씀; seam=none; no_claim=그림 transform(YardScene 테스트가 봄)
  it('웅크리던 중 쫓기면 펴고 달아난다', () => {
    const { random, chaser, target } = pair();
    target.activity = {
      kind: 'rest',
      left: 1e9,
      action: { kind: 'crouch', t: 0.5 },
      nextAction: 1e9,
    };
    target.squash = 1;
    // stepYard가 바꾼 뒤의 값을 읽는다(대입으로 좁혀진 타입을 쓰지 않게).
    const kindNow = (): YardAnimalState['activity']['kind'] =>
      target.activity.kind;
    stepYard([chaser, target], DT, random);
    expect(kindNow()).toBe('flee');
    for (let i = 0; i < 1 / DT && kindNow() === 'flee'; i++) {
      expect(target.squash).toBe(0);
      stepYard([chaser, target], DT, random);
    }
  });

  // Value: protects=쫓는 동물은 대상을 돌아갈 장애물로 보지 않고 곧장 다가가 1.2배 거리에서 멈춘다(D51); fails_when=blockerAhead가 쫓는 대상을 막힘으로 보아 둘레를 돌면; why_new=다른 쫓기 테스트는 멀리서 시작해 둘레 구간을 재지 않음; seam=none; no_claim=달아나는 대상의 경로
  it('가까이서 쫓으면 둘레를 돌지 않고 곧장 다가가 멈춘다', () => {
    const random: RandomFn = () => 0.3;
    const chaser = animal('dog', { x: 100, y: 200 }, random);
    const target = animal('cat', { x: 142, y: 200 }, random);
    const near = nearDistance(chaser, target);
    chaser.activity = {
      kind: 'chase',
      target: 'cat',
      left: 3000,
      best: 42,
      stuck: 0,
    };
    target.activity = {
      kind: 'rest',
      left: 1e9,
      action: undefined,
      nextAction: 1e9,
    };
    let t = 0;
    while (chaser.activity.kind === 'chase' && t < 1) {
      stepYard([chaser, target], DT, random);
      t += DT;
    }
    expect(t).toBeLessThan(0.2);
    expect(distance(chaser.point, target.point)).toBeLessThanOrEqual(
      near * YARD_MOTION.chaseStopRatio + 1,
    );
  });
});

describe('크기 변경 때 자리 확인(D48)', () => {
  // Value: protects=다른 동물이 서 있는 자리는 붐빈다고 알려 크기 변경 때 그 위로 옮기지 않게 한다; fails_when=crowdsSpot이 자기 자신을 세거나 거리 기준이 틀리면; why_new=새 확인 함수; seam=none; no_claim=useYardMotion이 크기 변경 때 이 확인을 부르는지(hook 테스트 아님)
  it('이웃이 가까이 서 있는 자리만 붐빈다', () => {
    const random: RandomFn = () => 0.3;
    const a = animal('cat', { x: 100, y: 200 }, random);
    const b = animal('dog', { x: 180, y: 200 }, random);
    const near = nearDistance(a, b) * YARD_MOTION.minGapRatio;
    expect(crowdsSpot(a, { x: 180 - near + 1, y: 200 }, [a, b])).toBe(true);
    expect(crowdsSpot(a, { x: 180 - near - 1, y: 200 }, [a, b])).toBe(false);
    expect(crowdsSpot(a, a.point, [a])).toBe(false);
  });
});
