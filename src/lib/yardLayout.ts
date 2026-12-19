// 놀이터 마당 기하(#52, 설계 Y1·Y2·Y12·Y13·Y16~Y19, 구현 docs/eng/quarter-yard.md). 마당에서 "어디에 무엇이 있는가"는
// 모두 여기서 정한다: 쿼터뷰 변환, 칸 6개, 배경 놀이기구 자리, 장면을 화면에 맞추는 자리, 동물이 다니는 바닥,
// 비켜 갈 장애물, 서 있는 자리, 겹침 순서. 배경 그림(pixel/yardArt.ts), 마당 화면(YardScene), 움직임(useYardMotion·
// yardMotion)이 이 값을 같이 읽는다. DOM을 쓰지 않는 순수 함수이고, 좌표는 모두 장면(480×652) 기준 px다.
import { MAX_GAIT_LIFT } from './pestAnimals.ts';
import type { Point } from './pestMotion.ts';
import type { RandomFn } from './random.ts';

/** 장면 크기와 쿼터뷰 바닥(28×28칸, 타일 24×12, 1배). 폭 480은 페이지 최대 폭과 같다. */
export const SCENE = {
  width: 480,
  height: 652,
  /** 바닥 (0, 0) 꼭짓점. */
  x0: 240,
  y0: 170,
  /** 타일 폭·높이의 절반. */
  halfW: 12,
  halfH: 6,
  cols: 28,
  rows: 28,
  /** 하늘과 땅의 경계(y). */
  horizon: 118,
} as const;

/** 마당 동물 그림 크기(px): 40칸 그림 1배(#51 설계 D1, 마당은 1배 장면). */
export const YARD_PET_SIZE = 40;

/** 아래 시트 높이(설계 Y15). 닫힌 시트는 마당 아래를 덮는다. */
export const SHEET = { closed: 92, open: 300 } as const;

/** 바닥 칸 (c, r) → 장면 px. c는 오른쪽 아래, r은 왼쪽 아래로 간다. */
export function iso(c: number, r: number): Point {
  return {
    x: SCENE.x0 + (c - r) * SCENE.halfW,
    y: SCENE.y0 + (c + r) * SCENE.halfH,
  };
}

/** 모래밭(바닥 칸, 끝 포함). */
export const SAND = { c0: 9, r0: 9, c1: 18, r1: 18 } as const;

/** 2×2 빈 자리(시안 reserve) 가운데 칸으로 쓰는 앞쪽 6곳(Y1·Y2). 순서 = 칸 번호(뒤→앞, 왼→오른). */
const CELL_TILES: readonly (readonly [number, number])[] = [
  [7, 19],
  [19, 7],
  [12, 20],
  [20, 12],
  [18, 20],
  [20, 18],
];

/** 칸으로 쓰지 않는 뒤쪽 빈 자리 3곳(울타리 쪽, 나중에 #44). */
export const SPARE_TILES: readonly (readonly [number, number])[] = [
  [6, 6],
  [12, 6],
  [6, 12],
];

/** 칸 버튼 크기(px, Y12): 마름모(48×24)와 물건이 서는 위쪽을 덮는다. */
export const CELL_BOX = 48;

export type Cell = {
  /** 2×2 자리의 바닥 칸(왼쪽 위). */
  tile: readonly [number, number];
  /** 마름모 가운데 = 물건 발밑. */
  center: Point;
  /** 버튼 상자(장면 px). */
  box: { left: number; top: number; width: number; height: number };
};

export const CELLS: readonly Cell[] = CELL_TILES.map((tile) => {
  const center = iso(tile[0] + 1, tile[1] + 1);
  return {
    tile,
    center,
    box: {
      left: center.x - CELL_BOX / 2,
      top: center.y + SCENE.halfH * 2 - CELL_BOX,
      width: CELL_BOX,
      height: CELL_BOX,
    },
  };
});

/** 배경 놀이기구(Y19: 보상에 없는 것만). foot은 발밑, radius는 동물이 비켜 가는 반지름. */
export type Equipment = {
  kind: 'jungleGym' | 'springRider' | 'bars';
  foot: Point;
  radius: number;
};

export const EQUIPMENT: readonly Equipment[] = [
  { kind: 'jungleGym', foot: iso(11, 11), radius: 26 },
  { kind: 'springRider', foot: iso(15.5, 11.5), radius: 14 },
  { kind: 'bars', foot: iso(15, 16), radius: 20 },
];

/** 큰 물건이 놓인 칸에서 동물이 비켜 가는 반지름(Y16). */
const BIG_ITEM_RADIUS = 18;

/** 화면에 꼭 보여야 하는 장면 세로 범위: 뒤쪽 칸·놀이기구 위부터 앞쪽 칸 아래까지(Y13). */
const MUST_SHOW = { top: 250, bottom: 432 } as const;

/** 마당 최소 높이(px): 꼭 보일 범위 + 닫힌 시트. 이보다 낮으면 페이지가 세로로 스크롤된다. */
export const MIN_YARD_HEIGHT = MUST_SHOW.bottom - MUST_SHOW.top + SHEET.closed;

export type View = { width: number; height: number };

/**
 * 장면을 마당 안 어디에 둘지(장면 왼쪽 위의 마당 좌표, 정수 px, Y13). 가로는 가운데, 세로는 위에 붙이되
 * 앞쪽 칸이 닫힌 시트 위에 보이지 않으면 위(하늘)부터 자른다. 그래도 모자라면 뒤쪽 칸이 잘리지 않을 만큼만.
 */
export function sceneOffset(view: View): Point {
  const x = Math.round((view.width - SCENE.width) / 2);
  const visible = view.height - SHEET.closed;
  const y = visible >= MUST_SHOW.bottom ? 0 : visible - MUST_SHOW.bottom;
  return { x, y: Math.round(Math.max(y, -MUST_SHOW.top)) };
}

/** 원(장애물). */
export type Circle = { center: Point; radius: number };

/** 동물이 다니는 곳: 볼록 다각형(발밑 점) + 비켜 갈 장애물. */
export type Floor = { poly: readonly Point[]; obstacles: readonly Circle[] };

/** 발밑이 바닥 가장자리에서 떨어지는 칸 수(울타리·가장자리에 붙지 않게). */
const FLOOR_INSET = 1;
/** 발밑 아래 여백(px): 닫힌 시트 윗변과 그림자. */
const FOOT_GAP = 6;

/** 볼록 다각형을 축에 나란한 반평면으로 자른다(Sutherland–Hodgman 한 변). */
function clipPoly(
  poly: readonly Point[],
  inside: (p: Point) => boolean,
  cross: (a: Point, b: Point) => Point,
): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const ai = inside(a);
    const bi = inside(b);
    if (ai) out.push(a);
    if (ai !== bi) out.push(cross(a, b));
  }
  return out;
}

function clipX(poly: readonly Point[], x: number, keepRight: boolean): Point[] {
  return clipPoly(
    poly,
    (p) => (keepRight ? p.x >= x : p.x <= x),
    (a, b) => ({ x, y: a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) }),
  );
}

function clipY(poly: readonly Point[], y: number, keepBelow: boolean): Point[] {
  return clipPoly(
    poly,
    (p) => (keepBelow ? p.y >= y : p.y <= y),
    (a, b) => ({ x: a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y), y }),
  );
}

/**
 * 동물(크기 size)의 발밑이 다닐 수 있는 다각형(장면 px, Y16·AC4): 바닥 마름모(가장자리 1칸 안쪽) 가운데
 * 화면에 보이고 닫힌 시트 위인 곳. 몸 폭 절반만큼 좌우를, 몸 높이 + 가장 높은 걸음만큼 위를 띄운다.
 */
export function walkPolygon(view: View, size: number): Point[] {
  const off = sceneOffset(view);
  const n = FLOOR_INSET;
  let poly: Point[] = [
    iso(n, n),
    iso(SCENE.cols - n, n),
    iso(SCENE.cols - n, SCENE.rows - n),
    iso(n, SCENE.rows - n),
  ];
  const left = -off.x + size / 2;
  const right = -off.x + view.width - size / 2;
  const top = -off.y + size + MAX_GAIT_LIFT;
  const bottom = -off.y + view.height - SHEET.closed - FOOT_GAP;
  poly = clipX(poly, left, true);
  poly = clipX(poly, right, false);
  poly = clipY(poly, top, true);
  poly = clipY(poly, bottom, false);
  return poly;
}

/** 장애물: 놀이기구 + 큰 물건이 놓인 칸(Y16). bigCells는 큰 물건이 놓인 칸 번호(0~5). */
export function obstacles(bigCells: readonly number[]): Circle[] {
  return [
    ...EQUIPMENT.map((e) => ({ center: e.foot, radius: e.radius })),
    ...bigCells.flatMap((cell) => {
      const c = CELLS[cell];
      return c ? [{ center: c.center, radius: BIG_ITEM_RADIUS }] : [];
    }),
  ];
}

/** 점이 볼록 다각형 안인가(가장자리 포함, 오차 tolerance px). 꼭짓점이 없으면 거짓. */
export function insidePoly(
  p: Point,
  poly: readonly Point[],
  tolerance = 0.5,
): boolean {
  if (poly.length < 3) return false;
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const cross = ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
    if (Math.abs(cross) <= tolerance) continue;
    const s = Math.sign(cross);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

function closestOnSegment(p: Point, a: Point, b: Point): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t =
    len2 === 0
      ? 0
      : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/** 다각형의 무게중심(꼭짓점 평균). 비어 있으면 장면 가운데. */
function polyCenter(poly: readonly Point[]): Point {
  if (poly.length === 0) return iso(SCENE.cols / 2, SCENE.rows / 2);
  return {
    x: poly.reduce((s, p) => s + p.x, 0) / poly.length,
    y: poly.reduce((s, p) => s + p.y, 0) / poly.length,
  };
}

/** 점을 다각형 안으로(밖이면 가장 가까운 가장자리 점). 다각형이 점 하나 이하로 줄면 그 가운데. */
export function clampToFloor(p: Point, floor: Floor): Point {
  const poly = floor.poly;
  if (poly.length < 3) return polyCenter(poly);
  // 안쪽 판단은 오차 없이: 밖의 점에서 당기면 한 걸음이 더 길어질 수 있다(속도 상한, D49).
  if (insidePoly(p, poly, 1e-9)) return p;
  let best = poly[0]!;
  let bestD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const q = closestOnSegment(p, poly[i]!, poly[(i + 1) % poly.length]!);
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bestD) {
      best = q;
      bestD = d;
    }
  }
  return best;
}

/** 점이 어떤 장애물 안에도 없는가. */
function clearOfObstacles(p: Point, floor: Floor): boolean {
  return floor.obstacles.every(
    (o) => Math.hypot(p.x - o.center.x, p.y - o.center.y) >= o.radius,
  );
}

/**
 * 장애물 안이면 그 둘레 밖(반지름 + margin)으로 민 뒤 바닥 안으로 당긴다.
 * 바닥 가장자리가 가까우면 당기면서 다시 장애물 안으로 들어갈 수 있으니(낮은 화면의 앞 칸),
 * 그때는 장애물 둘레를 처음 민 방향부터 양쪽으로 번갈아 돌며 바닥 안이면서 밖인 자리를 찾는다.
 */
function outOfObstacles(p: Point, floor: Floor, margin: number): Point {
  let q = p;
  for (const o of floor.obstacles) {
    const dx = q.x - o.center.x;
    const dy = q.y - o.center.y;
    const d = Math.hypot(dx, dy);
    const r = o.radius + margin;
    if (d >= r) continue;
    q =
      d === 0
        ? { x: o.center.x + r, y: o.center.y }
        : { x: o.center.x + (dx / d) * r, y: o.center.y + (dy / d) * r };
  }
  const clamped = clampToFloor(q, floor);
  const hit = floor.obstacles.find(
    (o) =>
      Math.hypot(clamped.x - o.center.x, clamped.y - o.center.y) < o.radius,
  );
  if (!hit) return clamped;
  const r = hit.radius + margin;
  const start = Math.atan2(p.y - hit.center.y, p.x - hit.center.x);
  for (let k = 1; k <= 16; k++) {
    const turn = (k % 2 === 1 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
    const c = clampToFloor(
      {
        x: hit.center.x + Math.cos(start + turn) * r,
        y: hit.center.y + Math.sin(start + turn) * r,
      },
      floor,
    );
    if (clearOfObstacles(c, floor)) return c;
  }
  return clamped;
}

/**
 * 돌아다닐 다음 지점: 다각형 안 고르게(넓이로 고른 삼각형 안 한 점), 장애물 밖. random을 정확히 세 번 쓴다.
 * random 0이면 첫 꼭짓점 쪽.
 */
export function randomFloorPoint(floor: Floor, random: RandomFn): Point {
  const poly = floor.poly;
  const pick = random();
  let u = random();
  let v = random();
  if (poly.length < 3) return polyCenter(poly);
  const a = poly[0]!;
  const tris: { b: Point; c: Point; area: number }[] = [];
  let total = 0;
  for (let i = 1; i < poly.length - 1; i++) {
    const b = poly[i]!;
    const c = poly[i + 1]!;
    const area =
      Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
    tris.push({ b, c, area });
    total += area;
  }
  let target = Math.min(1, pick) * total;
  let tri = tris[tris.length - 1]!;
  for (const t of tris) {
    if (target <= t.area) {
      tri = t;
      break;
    }
    target -= t.area;
  }
  if (u + v > 1) {
    u = 1 - u;
    v = 1 - v;
  }
  const p = {
    x: a.x + (tri.b.x - a.x) * u + (tri.c.x - a.x) * v,
    y: a.y + (tri.b.y - a.y) * u + (tri.c.y - a.y) * v,
  };
  return outOfObstacles(p, floor, 4);
}

/** 물건 옆에 설 때 물건 가운데에서 떨어지는 가로 거리(px). */
const BESIDE = 28;

/**
 * 좋아하는 물건 옆 자리(발밑): 장면 가운데 쪽으로 BESIDE만큼, 조금 앞.
 * 가운데에 붙은 앞 두 칸(5·6번)은 서로 맞닿아 가운데 쪽이면 두 자리가 겹치므로 바깥쪽으로, 조금 더 앞에 선다.
 */
function besideCell(cell: number): Point | undefined {
  const c = CELLS[cell];
  if (!c) return undefined;
  const toCenter = c.center.x > SCENE.x0 ? -1 : 1;
  const middle = Math.abs(c.center.x - SCENE.x0) < BESIDE;
  return middle
    ? { x: c.center.x - toCenter * BESIDE, y: c.center.y + 8 }
    : { x: c.center.x + toCenter * BESIDE, y: c.center.y + 4 };
}

/**
 * 좋아하는 물건이 없을 때 서는 자리(움직임 줄이기, Y18): 모래밭 앞 가장자리 한 줄.
 * slot 3(고른 방해꾼)이 가장 앞(아래).
 */
export const LINE_SPOTS: readonly Point[] = [
  iso(11, 17.5),
  iso(17.5, 11),
  iso(14.5, 18),
  iso(18, 14.5),
];

/** 서 있는 자리: 좋아하는 물건이 놓인 칸이 있으면 그 옆, 없으면 모래밭 앞 줄 slot번째. */
export function standingSpot(cell: number | undefined, slot: number): Point {
  const beside = cell === undefined ? undefined : besideCell(cell);
  return beside ?? LINE_SPOTS[slot % LINE_SPOTS.length]!;
}

/** 겹칠 때 그리는 순서(D45, Y17): 발밑이 아래일수록 앞, 같으면 고른 방해꾼이 앞. 물건·놀이기구도 같은 값. */
export function depth(footY: number, front = false): number {
  return Math.round(footY) * 2 + (front ? 1 : 0);
}
