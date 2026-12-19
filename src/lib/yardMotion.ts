// 놀이터 마당 동물의 프레임 규칙(설계 D40, D48~D52, 구현 R17·R18). React와 상관없는 순수 계산만 둔다.
// useYardMotion이 재기·루프·그리기를 맡고, 한 프레임에 동물들이 어떻게 움직이는지는 모두 stepYard가 정한다.
// 동물끼리 서로 비켜 가고(D48), 구불구불·빠르기를 바꿔 걷고(D49), 쉬는 동안 두리번·폴짝·웅크리기를 하고(D50),
// 가끔 다른 동물을 쫓으면 쫓기는 쪽이 달아난다(D51). 좌우는 한 번 돌면 0.4초 유지한다(D52, R18).
import {
  gaitFrame,
  getPestAnimal,
  hopFrame,
  type PetGait,
  type PetPose,
} from './pestAnimals.ts';
import {
  nextYardLeg,
  yardRestMs,
  type Point,
  type YardLeg,
} from './pestMotion.ts';
import { clampToFloor, randomFloorPoint, type Floor } from './yardLayout.ts';
import { randomIntBetween, type RandomFn } from './random.ts';
import type { PetId } from '../types/settings.ts';

/** 움직임 수치. 이름이 설계 결정과 같다. */
export const YARD_MOTION = {
  /** 두 동물의 "가까운 거리" = 두 그림 크기 평균 × 이 값(D48). */
  nearRatio: 0.6,
  /** 가까운 거리 × 이 값 안이면 옆으로 밀어낸다. */
  avoidRange: 1.5,
  /** 한 걸음이 이웃과의 거리를 가까운 거리 × 이 값보다 좁히면 그 걸음은 하지 않는다. */
  minGapRatio: 0.85,
  /** 목표에 이만큼(ms) 가까워지지 못하면 막힌 것으로 본다. */
  stuckMs: 2_000,
  /** 구불구불 옆 흔들림 폭(px, D49). */
  wiggleMin: 8,
  wiggleMax: 16,
  /** 모든 배수를 곱한 뒤의 최고 속도(px/초, D49). */
  speedCap: 170,
  /** 쫓기 확률·시간·속도와 멈추는 거리(가까운 거리 배수, D51). */
  chaseChance: 0.15,
  chaseMinMs: 3_000,
  chaseMaxMs: 5_000,
  chaseSpeed: 1.3,
  chaseStopRatio: 1.2,
  /** 달아나기: 처음 폴짝(초)과 속도 배수. */
  fleeHopS: 0.3,
  fleeSpeed: 1.2,
  /** 좌우를 바꾼 뒤 다시 바꾸기까지 최소 시간(초, D52). */
  sideHoldS: 0.4,
  /** 쉬는 동안 제자리 동작 사이 간격(ms, D50). */
  idleGapMinMs: 2_000,
  idleGapMaxMs: 4_000,
  /** 두리번: 왼쪽·오른쪽을 이만큼(초)씩. */
  lookHalfS: 0.5,
  /** 폴짝: 시간(초)과 높이(px, 마당은 그림 1배라 그림 칸과 같다). */
  hopS: 0.35,
  hopHeight: 6,
  /** 웅크리기: 들어가기·머물기·나오기(초, D50). */
  crouchInS: 0.25,
  crouchHoldS: 1.5,
} as const;

/** 구간 빠르기(D49). random 0이면 보통. */
const YARD_PACES = {
  normal: { speed: 1, rate: 1, height: 1 },
  slow: { speed: 0.6, rate: 0.6, height: 0.7 },
  run: { speed: 1.8, rate: 1.5, height: 1 },
} as const;

export type YardPace = keyof typeof YARD_PACES;

/** 쉬는 동안 하는 짧은 동작(D50). */
export type IdleAction = { kind: 'look' | 'hop' | 'crouch'; t: number };

/** 구불구불한 길: 출발점에서 목표까지, 옆 흔들림 폭(amp, 부호가 방향)과 굽이 수(waves). */
export type WigglePath = {
  from: Point;
  to: Point;
  amp: number;
  waves: number;
};

/** 지금 하는 일. */
type YardActivity =
  | {
      kind: 'rest';
      /** 남은 쉬는 시간(ms). */
      left: number;
      action: IdleAction | undefined;
      /** 다음 동작까지(ms). */
      nextAction: number;
    }
  | {
      kind: 'walk';
      path: WigglePath;
      pace: YardPace;
      /** 막힘 판단: 지금까지 가장 가까웠던 거리와 그 뒤 지난 시간(ms). */
      best: number;
      stuck: number;
    }
  | { kind: 'chase'; target: PetId; left: number; best: number; stuck: number }
  | { kind: 'flee'; from: PetId; left: number; t: number };

/** 비켜 가기에 쓰는 몸(이웃 동물, 움직이지 않는 장애물). */
export type Body = { point: Point; size: number };

/** 마당 동물 하나의 상태(장면 기준 px, 발밑). 재기 값(floor, homeSpot)은 hook이 채운다. */
export type YardAnimalState = {
  id: PetId;
  size: number;
  point: Point;
  /** 다니는 곳(볼록 다각형 + 장애물, #52 R1). */
  floor: Floor;
  /** 좋아하는 물건 옆 자리. 놓인 물건이 없으면 undefined. */
  homeSpot: Point | undefined;
  leg: YardLeg;
  activity: YardActivity;
  /** 걸음 계산용 누적 시간(초). */
  moveTime: number;
  hop: number;
  /** 바라보는 방향(라디안, 0 = 화면 쪽). */
  facing: number;
  /** 붙잡아 둔 좌우(1 오른쪽, -1 왼쪽)와 그 뒤 지난 시간(초, D52). */
  side: 1 | -1;
  sideHeld: number;
  /** 웅크린 정도(0~1, D50). 반 넘게 웅크리면 웅크림 자세로 그린다. */
  squash: number;
  /** 그림 자세(#51 설계 D9). */
  pose: PetPose;
  /** 앞이 막혔을 때 돌아가는 쪽(1, -1), 막히지 않았으면 0. */
  detour: 1 | -1 | 0;
};

function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * 움직이지 않는 장애물(놀이기구·큰 물건)을 비켜 갈 몸으로(#52 R1). 크기는 막히는 거리
 * (가까운 거리 × minGapRatio)가 장애물 반지름과 같도록 정한다.
 */
function obstacleBodies(a: { size: number; floor: Floor }): Body[] {
  const k = YARD_MOTION.nearRatio * YARD_MOTION.minGapRatio;
  return a.floor.obstacles.map((o) => ({
    point: o.center,
    size: Math.max(1, (2 * o.radius) / k - a.size),
  }));
}

/** 두 동물의 가까운 거리(px). */
export function nearDistance(a: { size: number }, b: { size: number }): number {
  return ((a.size + b.size) / 2) * YARD_MOTION.nearRatio;
}

/** 구간 빠르기 고르기: 60% 보통, 20% 느릿느릿, 20% 달리기. random 0 → 보통. */
export function pickPace(random: RandomFn): YardPace {
  const r = random();
  if (r < 0.6) return 'normal';
  return r < 0.8 ? 'slow' : 'run';
}

/** 한 구간의 구불구불한 길. random 0 → 폭 8px, 한 굽이. */
export function makeWigglePath({
  from,
  to,
  random,
}: {
  from: Point;
  to: Point;
  random: RandomFn;
}): WigglePath {
  const size =
    YARD_MOTION.wiggleMin +
    Math.min(1, random()) * (YARD_MOTION.wiggleMax - YARD_MOTION.wiggleMin);
  const waves = random() < 0.5 ? 1 : 2;
  const sign = random() < 0.5 ? 1 : -1;
  return { from, to, amp: size * sign, waves };
}

/** 길 위의 점. u는 0(출발)~1(도착), 옆 흔들림은 양 끝에서 0. */
export function wigglePoint(path: WigglePath, u: number): Point {
  const t = Math.min(1, Math.max(0, u));
  const dx = path.to.x - path.from.x;
  const dy = path.to.y - path.from.y;
  const len = Math.hypot(dx, dy);
  const off = len === 0 ? 0 : path.amp * Math.sin(Math.PI * path.waves * t);
  const nx = len === 0 ? 0 : -dy / len;
  const ny = len === 0 ? 0 : dx / len;
  return {
    x: path.from.x + dx * t + nx * off,
    y: path.from.y + dy * t + ny * off,
  };
}

/** 길 위에서 지금 점에 해당하는 진행(0~1): 곧은 선에 내린 그림자. */
function progressOn(path: WigglePath, point: Point): number {
  const dx = path.to.x - path.from.x;
  const dy = path.to.y - path.from.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return 1;
  const u =
    ((point.x - path.from.x) * dx + (point.y - path.from.y) * dy) / len2;
  return Math.min(1, Math.max(0, u));
}

/** 이웃에게서 밀려나는 방향(크기 0~이웃 수). 가까울수록 세다(D48). */
export function separation(
  self: { point: Point; size: number },
  others: readonly { point: Point; size: number }[],
): Point {
  let x = 0;
  let y = 0;
  for (const other of others) {
    const range = nearDistance(self, other) * YARD_MOTION.avoidRange;
    const dx = self.point.x - other.point.x;
    const dy = self.point.y - other.point.y;
    const d = Math.hypot(dx, dy);
    if (d >= range) continue;
    const push = (range - d) / range;
    // 같은 자리면 옆(오른쪽)으로.
    x += d === 0 ? push : (dx / d) * push;
    y += d === 0 ? 0 : (dy / d) * push;
  }
  return { x, y };
}

/** 걸음 모양: 빠르기에 따라 프레임 길이·뜨는 높이(정수 칸)를 바꾼다(D49). */
export function paceGait(gait: PetGait, pace: YardPace): PetGait {
  const { rate, height } = YARD_PACES[pace];
  const frameMs = gait.frameMs / rate;
  if (gait.kind === 'walk') return { kind: 'walk', frameMs };
  const [a, b, c, d] = gait.lift.map((v) => Math.round(v * height));
  return { kind: 'hop', frameMs, lift: [a!, b!, c!, d!] };
}

/** 최종 속도(px/초): 동물 속도 × 배수, 170 상한(D49). */
export function yardSpeed(base: number, multiplier: number): number {
  return Math.min(YARD_MOTION.speedCap, base * multiplier);
}

/** 쉬기 시작(제자리 동작 타이머 포함). */
function restFor(ms: number, random: RandomFn): YardActivity {
  return {
    kind: 'rest',
    left: ms,
    action: undefined,
    nextAction: idleGap(random),
  };
}

function idleGap(random: RandomFn): number {
  return randomIntBetween({
    min: YARD_MOTION.idleGapMinMs,
    max: YARD_MOTION.idleGapMaxMs,
    random,
  });
}

/** 제자리 동작 고르기: random 0 → 두리번. */
export function pickIdleAction(random: RandomFn): IdleAction['kind'] {
  const r = random();
  if (r < 1 / 3) return 'look';
  return r < 2 / 3 ? 'hop' : 'crouch';
}

/** 동작 길이(초). */
function idleActionSeconds(kind: IdleAction['kind']): number {
  if (kind === 'look') return YARD_MOTION.lookHalfS * 2;
  if (kind === 'hop') return YARD_MOTION.hopS;
  return YARD_MOTION.crouchInS * 2 + YARD_MOTION.crouchHoldS;
}

/** 웅크린 정도(0~1): 0.25초에 들어가 1.5초 머물고 0.25초에 나온다(D50). */
export function crouchAmount(t: number): number {
  const { crouchInS: inS, crouchHoldS: hold } = YARD_MOTION;
  if (t <= 0) return 0;
  if (t < inS) return t / inS;
  if (t <= inS + hold) return 1;
  return Math.max(0, 1 - (t - inS - hold) / inS);
}

/** 다음 목표로 걷기 시작(좋아하는 물건 쪽 또는 돌아다닐 곳). */
function startWalk(a: YardAnimalState, random: RandomFn): void {
  const to =
    a.leg.kind === 'home' && a.homeSpot
      ? clampToFloor(a.homeSpot, a.floor)
      : randomFloorPoint(a.floor, random);
  const path = makeWigglePath({ from: a.point, to, random });
  a.activity = {
    kind: 'walk',
    path,
    pace: pickPace(random),
    best: distance(a.point, to),
    stuck: 0,
  };
}

/** 쉬기가 끝났을 때: 다음 일정으로, 돌아다니기면 가끔 다른 동물을 쫓는다. */
function afterRest(
  a: YardAnimalState,
  animals: readonly YardAnimalState[],
  random: RandomFn,
): void {
  a.leg = nextYardLeg({
    leg: a.leg,
    hasHome: a.homeSpot !== undefined,
    random,
  });
  if (a.leg.kind === 'roam' && random() >= 1 - YARD_MOTION.chaseChance) {
    const others = animals.filter((o) => o.id !== a.id);
    const target =
      others[Math.min(others.length - 1, Math.floor(random() * others.length))];
    if (target) {
      const left = randomIntBetween({
        min: YARD_MOTION.chaseMinMs,
        max: YARD_MOTION.chaseMaxMs,
        random,
      });
      a.activity = {
        kind: 'chase',
        target: target.id,
        left,
        best: distance(a.point, target.point),
        stuck: 0,
      };
      // 좋아하는 물건 쪽 일정이 아니고 바쁘지 않으면 달아난다(D51).
      if (
        target.leg.kind !== 'home' &&
        target.activity.kind !== 'chase' &&
        target.activity.kind !== 'flee'
      ) {
        target.activity = { kind: 'flee', from: a.id, left, t: 0 };
        // 웅크리던 중이었어도 펴고 달아난다(달아나는 동안 squash를 다시 쓰지 않는다).
        target.squash = 0;
        target.pose = 'stand';
      }
      return;
    }
  }
  startWalk(a, random);
}

/**
 * 한 걸음: goal 쪽으로(이웃에게서 밀려나며) speed만큼. 이웃과 너무 가까워지는 걸음은 하지 않는다.
 * 움직인 거리를 돌려준다.
 */
function moveToward(
  a: YardAnimalState,
  goal: Point,
  speed: number,
  dt: number,
  others: readonly Body[],
  /** 돌아갈 장애물로 보지 않을 이웃(쫓는 대상). 너무 가까워지는 걸음은 그래도 막는다. */
  ignore?: Body,
): number {
  const step = speed * dt;
  const gx = goal.x - a.point.x;
  const gy = goal.y - a.point.y;
  const gd = Math.hypot(gx, gy);
  if (gd === 0 || step === 0) return 0;
  const ux = gx / gd;
  const uy = gy / gd;
  let vx: number;
  let vy: number;
  const front = blockerAhead(
    a,
    ux,
    uy,
    ignore ? others.filter((o) => o !== ignore) : others,
  );
  if (front) {
    // 앞을 막은 이웃이 있으면 정해 둔 쪽으로 그 둘레를 돈다(막힌 동안 쪽을 바꾸지 않는다).
    const ox = a.point.x - front.point.x;
    const oy = a.point.y - front.point.y;
    const od = Math.hypot(ox, oy) || 1;
    if (a.detour === 0) a.detour = -oy * ux + ox * uy >= 0 ? 1 : -1;
    const range = nearDistance(a, front) * YARD_MOTION.avoidRange;
    // 둘레(접선) + 너무 가까우면 밖으로, 멀면 살짝 안으로.
    const out = (range * 0.75 - od) / range;
    vx = (-oy / od) * a.detour + (ox / od) * out;
    vy = (ox / od) * a.detour + (oy / od) * out;
  } else {
    a.detour = 0;
    const push = separation(a, others);
    vx = ux + push.x * 2;
    vy = uy + push.y * 2;
  }
  const vd = Math.hypot(vx, vy);
  if (vd === 0) return 0;
  const len = Math.min(step, gd);
  const next = clampToFloor(
    { x: a.point.x + (vx / vd) * len, y: a.point.y + (vy / vd) * len },
    a.floor,
  );
  if (blockedBy(a, next, others)) return 0;
  const moved = distance(a.point, next);
  turnToward(a, next.x - a.point.x, next.y - a.point.y);
  a.point = next;
  return moved;
}

/** 가려는 쪽(ux, uy) 앞, 비켜 갈 거리 안에 있는 가장 가까운 이웃. */
function blockerAhead(
  a: YardAnimalState,
  ux: number,
  uy: number,
  others: readonly Body[],
): Body | undefined {
  let found: Body | undefined;
  let best = Infinity;
  for (const other of others) {
    const dx = other.point.x - a.point.x;
    const dy = other.point.y - a.point.y;
    const d = Math.hypot(dx, dy);
    if (d === 0 || d >= nearDistance(a, other) * YARD_MOTION.avoidRange)
      continue;
    if ((dx * ux + dy * uy) / d <= 0.2 || d >= best) continue;
    found = other;
    best = d;
  }
  return found;
}

/** spot에 서면 어떤 이웃과 가까운 거리 × 0.85보다 붙게 되는가(크기 변경 때 자리 옮기기 확인, D48). */
export function crowdsSpot(
  a: YardAnimalState,
  spot: Point,
  others: readonly Body[],
): boolean {
  return others.some(
    (other) =>
      other !== a &&
      distance(spot, other.point) <
        nearDistance(a, other) * YARD_MOTION.minGapRatio,
  );
}

/** next로 가면 가까운 거리 × 0.85 안으로 더 다가가게 되는 이웃. */
function blockedBy(
  a: YardAnimalState,
  next: Point,
  others: readonly Body[],
): Body | undefined {
  return others.find((other) => {
    const gap = nearDistance(a, other) * YARD_MOTION.minGapRatio;
    const after = distance(next, other.point);
    return after < gap && after < distance(a.point, other.point);
  });
}

/** 움직인 방향으로 바라본다. 좌우는 0.4초 안에 다시 바꾸지 않는다(D52, R18). */
function turnToward(a: YardAnimalState, dx: number, dy: number): void {
  if (Math.abs(dx) + Math.abs(dy) < 0.01) return;
  const facing = Math.atan2(dx, dy);
  const sideways = Math.sin(facing);
  const wants = sideways > 0.35 ? 1 : sideways < -0.35 ? -1 : a.side;
  if (wants !== a.side && a.sideHeld >= YARD_MOTION.sideHoldS) {
    a.side = wants;
    a.sideHeld = 0;
  }
  // 붙잡은 쪽과 반대로 크게 돌면, 같은 쪽 그대로 바라본다(facingSide가 좌우를 바꾸지 않게).
  a.facing =
    Math.sign(sideways) === -a.side && Math.abs(sideways) > 0.35
      ? Math.atan2(a.side * Math.abs(dx), dy)
      : facing;
}

/** 걷는 동안 걸음 높이. */
function walkLift(a: YardAnimalState, pace: YardPace, dt: number): void {
  a.moveTime += dt;
  const frame = gaitFrame({
    gait: paceGait(getPestAnimal(a.id).gait, pace),
    seconds: a.moveTime,
  });
  a.hop = frame.lift;
  a.pose = frame.pose;
}

/** 막힘 확인: 2초 동안 목표에 1px도 더 가까워지지 못했는가. */
function isStuck(
  act: { best: number; stuck: number },
  left: number,
  dt: number,
): boolean {
  if (left < act.best - 1) {
    act.best = left;
    act.stuck = 0;
    return false;
  }
  act.stuck += dt * 1000;
  return act.stuck >= YARD_MOTION.stuckMs;
}

function arrive(a: YardAnimalState, random: RandomFn): void {
  a.hop = 0;
  a.pose = 'stand';
  a.facing = 0;
  a.activity = restFor(yardRestMs({ leg: a.leg, random }), random);
}

function stepRest(
  a: YardAnimalState,
  act: Extract<YardActivity, { kind: 'rest' }>,
  dt: number,
  animals: readonly YardAnimalState[],
  random: RandomFn,
): void {
  const ms = dt * 1000;
  act.left -= ms;
  a.hop = 0;
  a.squash = 0;
  a.pose = 'stand';
  if (act.action) {
    const action = act.action;
    action.t += dt;
    const total = idleActionSeconds(action.kind);
    if (action.kind === 'look') {
      // 왼쪽 반, 오른쪽 반. 0.5초씩이라 0.4초 유지(D52)와 맞는다.
      const side = action.t < YARD_MOTION.lookHalfS ? -1 : 1;
      // 바꾼 지 0.4초가 안 됐으면 붙잡은 쪽을 그대로 본다(D52).
      if (side !== a.side && a.sideHeld >= YARD_MOTION.sideHoldS) {
        a.side = side;
        a.sideHeld = 0;
      }
      a.facing = (a.side * Math.PI) / 2;
    } else if (action.kind === 'hop') {
      const frame = hopFrame({
        t: action.t / total,
        height: YARD_MOTION.hopHeight,
      });
      a.hop = frame.lift;
      a.pose = frame.pose;
    } else {
      a.squash = crouchAmount(action.t);
      a.pose = a.squash >= 0.5 ? 'crouch' : 'stand';
    }
    if (action.t >= total) {
      act.action = undefined;
      act.nextAction = idleGap(random);
      a.hop = 0;
      a.squash = 0;
      a.pose = 'stand';
      a.facing = 0;
    }
  } else {
    act.nextAction -= ms;
    if (act.nextAction <= 0 && act.left > 0) {
      act.action = { kind: pickIdleAction(random), t: 0 };
    }
  }
  // 동작이 끝난 뒤에만 다음으로(자세가 중간에 끊기지 않게).
  if (act.left <= 0 && !act.action) afterRest(a, animals, random);
}

function stepWalk(
  a: YardAnimalState,
  act: Extract<YardActivity, { kind: 'walk' }>,
  dt: number,
  others: readonly Body[],
  random: RandomFn,
): void {
  const base = getPestAnimal(a.id).speed;
  const speed = yardSpeed(base, YARD_PACES[act.pace].speed);
  const left = distance(a.point, act.path.to);
  if (left <= speed * dt) {
    // 마지막 걸음: 비어 있으면 목표에 딱 선다.
    // 돌아가느라 옆으로 비킨 걸음 뒤에도 목표 칸이 이웃과 너무 가까우면 딱 서지 않는다(D48).
    const moved = moveToward(a, act.path.to, speed, dt, others);
    if ((moved > 0 && !blockedBy(a, act.path.to, others)) || left === 0) {
      a.point = act.path.to;
      arrive(a, random);
      return;
    }
  } else {
    const u = progressOn(act.path, a.point);
    const total = distance(act.path.from, act.path.to);
    const ahead =
      total === 0 ? 1 : Math.min(1, u + Math.max(speed * dt * 4, 12) / total);
    moveToward(a, wigglePoint(act.path, ahead), speed, dt, others);
  }
  walkLift(a, act.pace, dt);
  if (isStuck(act, distance(a.point, act.path.to), dt)) {
    // 막히면 그 자리에서 쉬고 다음 일정으로(좋아하는 물건 쪽이면 그 근처에 머문다).
    arrive(a, random);
  }
}

function stepChase(
  a: YardAnimalState,
  act: Extract<YardActivity, { kind: 'chase' }>,
  dt: number,
  animals: readonly YardAnimalState[],
  others: readonly Body[],
  random: RandomFn,
): void {
  act.left -= dt * 1000;
  const target = animals.find((o) => o.id === act.target);
  const goingHome =
    target?.leg.kind === 'home' && target.activity.kind !== 'flee';
  if (!target || act.left <= 0 || goingHome) {
    arrive(a, random);
    return;
  }
  const gap = distance(a.point, target.point);
  if (gap <= nearDistance(a, target) * YARD_MOTION.chaseStopRatio) {
    arrive(a, random);
    return;
  }
  const speed = yardSpeed(getPestAnimal(a.id).speed, YARD_MOTION.chaseSpeed);
  moveToward(a, target.point, speed, dt, others, target);
  walkLift(a, 'run', dt);
  if (isStuck(act, distance(a.point, target.point), dt)) arrive(a, random);
}

function stepFlee(
  a: YardAnimalState,
  act: Extract<YardActivity, { kind: 'flee' }>,
  dt: number,
  animals: readonly YardAnimalState[],
  others: readonly Body[],
  random: RandomFn,
): void {
  act.left -= dt * 1000;
  act.t += dt;
  const chaser = animals.find((o) => o.id === act.from);
  const stillChased =
    chaser?.activity.kind === 'chase' && chaser.activity.target === a.id;
  if (!chaser || !stillChased || act.left <= 0) {
    arrive(a, random);
    return;
  }
  if (act.t < YARD_MOTION.fleeHopS) {
    // 알아채고 폴짝(D51).
    const frame = hopFrame({
      t: act.t / YARD_MOTION.fleeHopS,
      height: YARD_MOTION.hopHeight,
    });
    a.hop = frame.lift;
    a.pose = frame.pose;
    return;
  }
  const dx = a.point.x - chaser.point.x;
  const dy = a.point.y - chaser.point.y;
  const d = Math.hypot(dx, dy) || 1;
  const away = clampToFloor(
    { x: a.point.x + (dx / d) * 200, y: a.point.y + (dy / d) * 200 },
    a.floor,
  );
  const speed = yardSpeed(getPestAnimal(a.id).speed, YARD_MOTION.fleeSpeed);
  moveToward(a, away, speed, dt, others);
  walkLift(a, 'run', dt);
}

/**
 * 마당 한 프레임(dt초). 동물 상태를 그 자리에서 바꾸고 같은 배열을 돌려준다.
 * 다른 부작용은 없다. random을 주입하면 결과가 정해진다.
 */
export function stepYard(
  animals: YardAnimalState[],
  dt: number,
  random: RandomFn,
): YardAnimalState[] {
  for (const a of animals) {
    a.sideHeld += dt;
    // 이웃 동물 + 움직이지 않는 장애물(#52 Y16). 쫓을 대상은 animals에서만 고른다.
    const others: Body[] = [
      ...animals.filter((o) => o !== a),
      ...obstacleBodies(a),
    ];
    const act = a.activity;
    if (act.kind === 'rest') stepRest(a, act, dt, animals, random);
    else if (act.kind === 'walk') stepWalk(a, act, dt, others, random);
    else if (act.kind === 'chase')
      stepChase(a, act, dt, animals, others, random);
    else stepFlee(a, act, dt, animals, others, random);
  }
  return animals;
}

/**
 * 좋아하는 물건이 놓이거나 옮겨지거나 치워졌을 때(D40): 쫓기·달아나기·제자리 동작을 바로 멈추고,
 * 물건이 있으면 그쪽으로, 없으면 돌아다니기로.
 */
export function redirectHome(a: YardAnimalState, random: RandomFn): void {
  a.leg =
    a.homeSpot === undefined ? { kind: 'roam', left: 0 } : { kind: 'home' };
  a.squash = 0;
  a.pose = 'stand';
  startWalk(a, random);
}

/** 처음(또는 움직임 줄이기를 끈 뒤) 서 있는 자리에서 시작하는 상태. */
export function startYardAnimal({
  id,
  size,
  point,
  floor,
  homeSpot,
  random,
}: {
  id: PetId;
  size: number;
  point: Point;
  floor: Floor;
  homeSpot: Point | undefined;
  random: RandomFn;
}): YardAnimalState {
  const leg: YardLeg =
    homeSpot === undefined ? { kind: 'roam', left: 0 } : { kind: 'home' };
  return {
    id,
    size,
    point,
    floor,
    homeSpot,
    leg,
    activity: restFor(yardRestMs({ leg, random }), random),
    moveTime: 0,
    hop: 0,
    facing: 0,
    side: 1,
    sideHeld: YARD_MOTION.sideHoldS,
    squash: 0,
    pose: 'stand',
    detour: 0,
  };
}
