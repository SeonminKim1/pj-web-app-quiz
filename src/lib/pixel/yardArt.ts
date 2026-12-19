// 놀이터 마당 그림(#52 설계 Y3·Y11·Y19, 구현 docs/eng/quarter-yard.md R2). 8차 시안 "세로 길게"의 둘레 풀밭·하늘·
// 나무·울타리·모래밭 바닥을 1배 픽셀 격자 하나로 그린다. 색은 palette.ts의 4칸 명암만 쓴다(Y11).
// 배경(groundArt)은 빌드 때 scripts/yard-art.ts가 PNG로 굽고(R2), 놀이기구(equipmentArt)는 화면에서 PixelSvg로 그린다.
// 기하(자리·크기)는 모두 yardLayout.ts가 정한다. 같은 씨앗이면 늘 같은 그림이 나온다.
import { REWARD_RAMPS, SCENE_RAMPS } from './palette.ts';
import {
  ball,
  dith,
  dot,
  ellipse,
  grid,
  INK,
  outline,
  paint,
  poly,
  WHITE,
  type Grid,
} from './raster.ts';
import { SAND, SCENE, iso, type Equipment } from '../yardLayout.ts';

const GRASS = SCENE_RAMPS.grass;
const SAND_RAMP = SCENE_RAMPS.sand;
const SKY = SCENE_RAMPS.sky;
const WOOD = SCENE_RAMPS.wood;
const PINK = REWARD_RAMPS.pink;
const MINT = REWARD_RAMPS.mint;

/** 결과가 정해지는 난수(mulberry32, 시안과 같은 식). */
function rng(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (x: number, y: number): number =>
  ((x * 73856093) ^ (y * 19349663)) >>> 0;

type Pt = readonly [number, number];
const pt = (c: number, r: number): Pt => {
  const p = iso(c, r);
  return [p.x, p.y];
};

/** 바닥 마름모 네 꼭짓점. */
const TOP = pt(0, 0);
const RIGHT = pt(SCENE.cols, 0);
const BOTTOM = pt(SCENE.cols, SCENE.rows);
const LEFT = pt(0, SCENE.rows);

/** 픽셀 (x, y) 가운데의 바닥 칸 좌표(c, r). */
function tileOf(x: number, y: number): [number, number] {
  const u = (x + 0.5 - SCENE.x0) / SCENE.halfW;
  const v = (y + 0.5 - SCENE.y0) / SCENE.halfH;
  return [(u + v) / 2, (v - u) / 2];
}

function onFloor(x: number, y: number): boolean {
  const [c, r] = tileOf(x, y);
  return c >= 0 && r >= 0 && c < SCENE.cols && r < SCENE.rows;
}

/** 뒤쪽 두 변(울타리 줄)의 y. */
function backEdgeY(x: number): number {
  return x <= TOP[0]
    ? LEFT[1] - ((x - LEFT[0]) * SCENE.halfH) / SCENE.halfW
    : TOP[1] + ((x - TOP[0]) * SCENE.halfH) / SCENE.halfW;
}

/** 둘레 풀밭 무늬. (x + y) % 7과 Bayer 4×4라 가로·세로 28px마다 되풀이된다(MEADOW_TILE). */
function meadowGrass(x: number, y: number): string {
  if ((x + y) % 7 === 0 && dith(x, y) > 0.3) return GRASS[1];
  return dith(x, y) > 0 ? GRASS[2] : GRASS[1];
}

/** 풀밭 무늬가 되풀이되는 길이(px): 7과 4의 최소공배수. */
export const MEADOW_TILE = 28;

/**
 * 풀밭 타일(28 × 28). 화면이 장면(652)보다 길면 마당 바탕에 장면 원점에 맞춰 깔아,
 * 배경 그림 아래가 무늬 없는 판으로 끊기지 않게 한다(design-review FINDING-003).
 */
export function meadowTile(): Grid {
  const g = grid(MEADOW_TILE, MEADOW_TILE);
  paint(g, () => true, meadowGrass);
  return g;
}

/** 둘레 풀밭(마당보다 한 톤 진하게, 디더링)과 하늘·구름·해·먼 산등성이. */
function meadow(g: Grid, rand: () => number): void {
  const { horizon } = SCENE;
  paint(
    g,
    () => true,
    (x, y) => {
      if (y < horizon)
        return y + dith(x, y) * 8 < horizon * 0.55 ? SKY[1] : SKY[0];
      return meadowGrass(x, y);
    },
  );
  // 구름 둘.
  for (const [fx, s] of [
    [0.15, 0.7],
    [0.62, 0.6],
  ] as const)
    for (const [dx, dy, rx, ry] of [
      [-8, 2, 7, 4.5],
      [0, -1, 8, 6],
      [8, 2, 6, 4],
    ] as const) {
      const e = {
        cx: SCENE.width * fx + dx * s,
        cy: horizon * 0.45 + dy * s,
        rx: rx * s,
        ry: ry * s,
      };
      ellipse(g, e, ball(e, [WHITE, WHITE, WHITE, SKY[0]], 0.2));
    }
  // 해(오른쪽 위, 웃는 얼굴).
  const sx = SCENE.width * 0.84;
  const sy = horizon * 0.42;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (let rr = 12; rr <= 14; rr++)
      dot(g, sx + Math.cos(a) * rr, sy + Math.sin(a) * rr, WOOD[0]);
  }
  const sun = { cx: sx, cy: sy, rx: 9, ry: 9 };
  ellipse(g, sun, ball(sun, WOOD));
  const ox = Math.round(sx);
  const oy = Math.round(sy);
  for (const [x, y, c] of [
    [ox - 3, oy - 1, INK],
    [ox + 2, oy - 1, INK],
    [ox - 5, oy + 1, PINK[1]],
    [ox + 4, oy + 1, PINK[1]],
    [ox - 1, oy + 2, INK],
    [ox, oy + 2, INK],
  ] as const)
    dot(g, x, y, c);
  // 먼 산등성이.
  paint(
    g,
    (x, y) =>
      y >=
        horizon -
          6 -
          Math.round(4 * Math.sin(x / 23) + 3 * Math.sin(x / 9 + 1)) &&
      y < horizon + 2,
    (x, y) => (dith(x, y) > -0.2 ? GRASS[2] : SKY[2]),
  );
  // 풀 포기.
  const count = (SCENE.width * SCENE.height) / 90;
  for (let i = 0; i < count; i++) {
    const x = Math.floor(rand() * SCENE.width);
    const y = horizon + 4 + Math.floor(rand() * (SCENE.height - horizon - 4));
    if (onFloor(x, y) || onFloor(x, y - 1)) continue;
    dot(g, x, y, GRASS[3]);
    dot(g, x - 1, y - 1, GRASS[1]);
    dot(g, x + 1, y - 1, GRASS[1]);
  }
}

/** 울타리 뒤 나무 줄(뒤에서 앞 순서로). */
function trees(g: Grid, rand: () => number): void {
  const list: [number, number, number][] = [];
  for (let i = 0; i < 30; i++) {
    const t = rand();
    const onLeft = t < 0.5;
    const u = onLeft ? t * 2 : (t - 0.5) * 2;
    const [a, b] = onLeft ? [LEFT, TOP] : [TOP, RIGHT];
    const x = a[0] + (b[0] - a[0]) * u;
    const y = a[1] + (b[1] - a[1]) * u - 18 - rand() * 26;
    if (y < SCENE.horizon + 8 || x < -6 || x > SCENE.width + 6) continue;
    list.push([x, y, 0.8 + rand() * 0.5]);
  }
  list.sort((p, q) => p[1] - q[1]);
  const leaf = [GRASS[1], GRASS[2], GRASS[3], GRASS[3]] as const;
  for (const [x, y, s] of list) {
    paint(
      g,
      (px, py) => px >= x - 1.5 && px <= x + 1.5 && py >= y - 6 * s && py <= y,
      (px) => (px < x ? WOOD[2] : WOOD[3]),
      INK,
    );
    for (const [dx, dy, rx, ry] of [
      [-5, -10, 6, 5.5],
      [5, -10, 6, 5.5],
      [0, -16, 7, 6.5],
      [0, -9, 8, 5],
    ] as const) {
      const e = { cx: x + dx * s, cy: y + dy * s, rx: rx * s, ry: ry * s };
      ellipse(g, e, ball(e, leaf), GRASS[3]);
    }
    if (rand() < 0.4) dot(g, x - 3 * s, y - 13 * s, PINK[1]);
  }
}

/** 마당 바닥: 체크 무늬 풀 + 가운데 모래밭(가장자리 띠) + 풀 포기·꽃. */
function floor(g: Grid, rand: () => number): void {
  poly(g, [TOP, RIGHT, BOTTOM, LEFT], (x, y) => {
    const [c, r] = tileOf(x, y);
    if (c >= SAND.c0 && c < SAND.c1 + 1 && r >= SAND.r0 && r < SAND.r1 + 1) {
      const d = Math.min(
        c - SAND.c0,
        SAND.c1 + 1 - c,
        r - SAND.r0,
        SAND.r1 + 1 - r,
      );
      if (d < 0.22)
        return (Math.round(x / 2) + Math.round(y)) % 5 === 0
          ? SAND_RAMP[2]
          : SAND_RAMP[0];
      if (d < 0.34) return SAND_RAMP[2];
      const h = hash(x, y) % 100;
      return h < 7 ? SAND_RAMP[2] : h < 10 ? WHITE : SAND_RAMP[1];
    }
    // 한 칸 건너 밝은 칸(디더링으로 살짝만).
    const alt = (Math.floor(c) + Math.floor(r)) % 2 === 1;
    return alt && dith(x, y) > 0.1 ? GRASS[0] : GRASS[1];
  });
  const [lx, rx] = [LEFT[0], RIGHT[0]];
  const [ty, by] = [TOP[1], BOTTOM[1]];
  const inside = (x: number, y: number): boolean =>
    [
      [0, 0],
      [0, -2],
      [2, 0],
      [-2, 0],
      [0, 3],
    ].every(([dx, dy]) => onFloor(x + dx!, y + dy!)) && !inSand(x, y);
  const area = ((rx - lx) * (by - ty)) / 2;
  for (let i = 0; i < area / 110; i++) {
    const x = Math.round(lx + rand() * (rx - lx));
    const y = Math.round(ty + rand() * (by - ty));
    if (!inside(x, y)) continue;
    dot(g, x, y, GRASS[3]);
    dot(g, x - 1, y - 1, GRASS[2]);
    dot(g, x + 1, y - 1, GRASS[2]);
  }
  for (let i = 0; i < area / 700; i++) {
    const x = Math.round(lx + rand() * (rx - lx));
    const y = Math.round(ty + rand() * (by - ty));
    if (!inside(x, y)) continue;
    const petal = rand() < 0.5 ? WHITE : PINK[1];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const)
      dot(g, x + dx, y + dy, petal);
    dot(g, x, y, WOOD[1]);
    dot(g, x, y + 2, GRASS[3]);
  }
}

function inSand(x: number, y: number): boolean {
  const [c, r] = tileOf(x, y);
  return (
    c >= SAND.c0 - 0.3 &&
    c < SAND.c1 + 1.3 &&
    r >= SAND.r0 - 0.3 &&
    r < SAND.r1 + 1.3
  );
}

/** 바닥 가장자리: 진한 풀 한 줄, 앞쪽 두 변은 낮은 돌 테두리. */
function edge(g: Grid): void {
  const marks: [number, number, string, boolean][] = [];
  for (let y = 1; y < g.h - 1; y++)
    for (let x = 1; x < g.w - 1; x++) {
      if (onFloor(x, y)) continue;
      const near =
        onFloor(x + 1, y) ||
        onFloor(x - 1, y) ||
        onFloor(x, y + 1) ||
        onFloor(x, y - 1);
      if (!near) continue;
      const front = y > backEdgeY(x) + 1.5;
      if (front)
        marks.push([
          x,
          y,
          (x >> 1) % 3 === 0 ? SAND_RAMP[0] : SAND_RAMP[3],
          true,
        ]);
      else marks.push([x, y, GRASS[3], false]);
    }
  for (const [x, y, c, front] of marks) {
    dot(g, x, y, c);
    if (front && !onFloor(x, y + 1)) dot(g, x, y + 1, GRASS[3]);
  }
}

/** 뒤쪽 두 변의 나무 울타리(가로대 둘 + 12px마다 말뚝). */
function fence(g: Grid): void {
  const f = grid(g.w, g.h);
  const rail = (a: Pt, b: Pt, h: number): void =>
    poly(
      f,
      [
        [a[0], a[1] - h],
        [b[0], b[1] - h],
        [b[0], b[1] - h + 3],
        [a[0], a[1] - h + 3],
      ],
      (x, y) => {
        const d = y + 0.5 - (backEdgeY(x) - h);
        return d < 1 ? WOOD[0] : d < 2 ? WOOD[1] : WOOD[2];
      },
    );
  for (const [a, b] of [
    [LEFT, TOP],
    [TOP, RIGHT],
  ] as const) {
    rail(a, b, 6);
    rail(a, b, 12);
  }
  for (
    let x = Math.max(3, LEFT[0] + 3);
    x <= Math.min(g.w - 3, RIGHT[0] - 3);
    x += 12
  ) {
    const y = Math.round(backEdgeY(x));
    paint(
      f,
      (px, py) =>
        px >= x - 1 &&
        px <= x + 1 &&
        py >= y - 16 + Math.abs(px - x) &&
        py <= y,
      (px) => (px < x ? WOOD[0] : px === x ? WOOD[1] : WOOD[2]),
      INK,
    );
  }
  outline(f);
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) {
      const c = f.px[y]![x];
      if (c) g.px[y]![x] = c;
    }
}

/** 마당 배경 전체(장면 480 × 652, 1배). 칸·놀이기구·동물은 그 위에 따로 그린다. */
export function groundArt(seed = 83): Grid {
  const g = grid(SCENE.width, SCENE.height);
  const rand = rng(seed);
  meadow(g, rand);
  trees(g, rand);
  floor(g, rand);
  edge(g);
  fence(g);
  return g;
}

/** 굵은 선분(두께 w)을 다각형으로 칠한다. */
function thick(
  g: Grid,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w: number,
  color: string | ((x: number, y: number) => string),
  line?: string,
): void {
  const L = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = ((-(y2 - y1) / L) * w) / 2;
  const ny = (((x2 - x1) / L) * w) / 2;
  poly(
    g,
    [
      [x1 + nx, y1 + ny],
      [x2 + nx, y2 + ny],
      [x2 - nx, y2 - ny],
      [x1 - nx, y1 - ny],
    ],
    color,
    line,
  );
}

/** 놀이기구 그림 상자: 발밑이 (footX, footY)에 오도록 격자를 둔다. */
export type EquipmentArt = { grid: Grid; footX: number; footY: number };

/** 정글짐: 민트 기둥과 노랑 가로대의 쿼터뷰 정육면체 틀(2단). */
function jungleGym(): EquipmentArt {
  const g = grid(56, 56);
  const cx = 28;
  const by = 48;
  const hw = 20;
  const hh = 10;
  const h = 34;
  const base: Pt[] = [
    [cx, by - hh * 2],
    [cx + hw, by - hh],
    [cx, by],
    [cx - hw, by - hh],
  ];
  const beams = (level: number, color: string): void => {
    for (let i = 0; i < 4; i++) {
      const a = base[i]!;
      const b = base[(i + 1) % 4]!;
      thick(g, a[0], a[1] - level, b[0], b[1] - level, 2, color, INK);
    }
  };
  // 뒤 기둥 먼저, 가로대, 앞 기둥.
  for (const i of [0, 1, 3]) {
    const [x, y] = base[i]!;
    thick(g, x, y, x, y - h, 2.4, i === 3 ? MINT[0] : MINT[2], INK);
  }
  beams(h / 2, WOOD[1]);
  beams(h, WOOD[0]);
  const [x, y] = base[2]!;
  thick(g, x, y, x, y - h, 2.4, MINT[1], INK);
  return { grid: outline(g), footX: cx, footY: by };
}

/** 흔들말: 하늘색 몸통과 분홍 갈기, 아래 용수철. */
function springRider(): EquipmentArt {
  const g = grid(32, 40);
  const cx = 16;
  const by = 36;
  // 받침과 용수철.
  ellipse(g, { cx, cy: by - 1, rx: 7, ry: 2.5 }, SKY[2], INK);
  for (let i = 0; i < 4; i++)
    thick(g, cx - 3, by - 3 - i * 3, cx + 3, by - 5 - i * 3, 1.6, WOOD[2]);
  // 몸통·머리.
  const body = { cx, cy: by - 18, rx: 9, ry: 5 };
  ellipse(g, body, ball(body, SKY), INK);
  const head = { cx: cx - 8, cy: by - 25, rx: 4.5, ry: 4 };
  ellipse(g, head, ball(head, SKY), INK);
  for (let y = by - 29; y <= by - 20; y++) dot(g, cx - 4, y, PINK[1]);
  dot(g, cx - 10, by - 26, INK);
  // 손잡이.
  thick(g, cx - 6, by - 26, cx - 2, by - 27, 1.4, WOOD[1], INK);
  return { grid: outline(g), footX: cx, footY: by };
}

/** 철봉: 높이가 다른 분홍 기둥 셋과 노랑 봉 둘(c 방향). */
function bars(): EquipmentArt {
  const g = grid(56, 48);
  const posts: [number, number, number][] = [
    [8, 30, 22],
    [28, 40, 28],
    [48, 50, 34],
  ];
  for (let i = 0; i < posts.length - 1; i++) {
    const [x1, y1, h1] = posts[i]!;
    const [x2, y2, h2] = posts[i + 1]!;
    thick(g, x1, y1 - h1 + 1, x2, y2 - h2 + 1, 1.8, WOOD[1], INK);
  }
  for (const [x, y, h] of posts)
    thick(g, x, y, x, y - h, 2.6, (px) => (px < x ? PINK[0] : PINK[2]), INK);
  return { grid: outline(g), footX: 28, footY: 40 };
}

const MAKERS: Record<Equipment['kind'], () => EquipmentArt> = {
  jungleGym,
  springRider,
  bars,
};

const cache = new Map<Equipment['kind'], EquipmentArt>();

/** 놀이기구 그림(한 번만 그린다). */
export function equipmentArt(kind: Equipment['kind']): EquipmentArt {
  let art = cache.get(kind);
  if (!art) {
    art = MAKERS[kind]();
    cache.set(kind, art);
  }
  return art;
}
