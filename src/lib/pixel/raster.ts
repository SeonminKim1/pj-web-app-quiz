// 픽셀 그림 엔진: 색 격자에 타원·다각형을 칠하고 명암·잉크 테두리를 넣는다(직접 그림, 외부 에셋 없음).
// 동물(pets.ts)과 보상(rewardShapes.ts)이 같이 쓴다. DOM을 쓰지 않는 순수 함수이고, 같은 입력이면 같은 격자가 나온다.
// 격자를 화면에 그리는 건 src/components/PixelSvg.tsx.

/** 잉크(윤곽선)와 흰 빛 점. 네 색 보상 모두 같이 쓴다. */
export const INK = '#3a2e2e';
export const WHITE = '#ffffff';

/** 색 격자. px[y][x]가 null이면 빈 칸(투명). */
export type Grid = { w: number; h: number; px: (string | null)[][] };

/** 밝음 → 기본 → 그늘 → 진한 그늘(4단계 명암). */
export type Ramp = readonly [string, string, string, string];

/** 칸 하나의 색을 정하는 함수(명암·무늬). */
export type Fill = string | ((x: number, y: number) => string);

/** 타원(cx, cy는 칸 좌표, rot는 라디안). */
export type Ellipse = {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot?: number;
};

export function grid(w: number, h: number): Grid {
  return {
    w,
    h,
    px: Array.from({ length: h }, () => Array<string | null>(w).fill(null)),
  };
}

function channels(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** 두 색을 t(0~1)만큼 섞는다. */
export function mix(a: string, b: string, t: number): string {
  const A = channels(a);
  const B = channels(b);
  return `#${A.map((v, i) =>
    Math.round(v * (1 - t) + B[i]! * t)
      .toString(16)
      .padStart(2, '0'),
  ).join('')}`;
}

export const dark = (hex: string, t = 0.25): string => mix(hex, INK, t);
export const light = (hex: string, t = 0.3): string => mix(hex, WHITE, t);

/** 한 색에서 4단계 명암을 만든다(동물 털·색 없는 물건). */
export const rampOf = (base: string): Ramp => [
  light(base, 0.35),
  light(base, 0.12),
  base,
  dark(base, 0.15),
];

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

/** Bayer 4×4 디더링 값(-0.47 ~ 0.47). */
export const dith = (x: number, y: number): number =>
  BAYER[y & 3]![x & 3]! / 16 - 0.47;

function local(e: Ellipse, x: number, y: number): [number, number] {
  let dx = x + 0.5 - e.cx;
  let dy = y + 0.5 - e.cy;
  if (e.rot) {
    const c = Math.cos(e.rot);
    const s = Math.sin(e.rot);
    [dx, dy] = [dx * c + dy * s, -dx * s + dy * c];
  }
  return [dx / e.rx, dy / e.ry];
}

export function inEllipse(e: Ellipse, x: number, y: number): boolean {
  const [a, b] = local(e, x, y);
  return a * a + b * b <= 1;
}

function inPoly(
  pts: readonly (readonly [number, number])[],
  x: number,
  y: number,
): boolean {
  const px = x + 0.5;
  const py = y + 0.5;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/**
 * test가 참인 칸을 칠한다. line을 주면 칠한 모양 바깥에 이미 색이 있는 칸(다른 부품)을 그 색으로 바꿔
 * 부품 사이 경계선을 넣는다.
 */
export function paint(
  g: Grid,
  test: (x: number, y: number) => boolean,
  color: Fill,
  line?: string | null,
): void {
  const mask: [number, number][] = [];
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) if (test(x, y)) mask.push([x, y]);
  const set = new Set(mask.map(([x, y]) => y * g.w + x));
  for (const [x, y] of mask)
    g.px[y]![x] = typeof color === 'function' ? color(x, y) : color;
  if (!line) return;
  for (const [x, y] of mask)
    for (const [dx, dy] of SIDES) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h || set.has(ny * g.w + nx))
        continue;
      const c = g.px[ny]![nx];
      if (c && c !== INK) g.px[ny]![nx] = line;
    }
}

export function ellipse(
  g: Grid,
  e: Ellipse,
  color: Fill,
  line?: string | null,
): void {
  paint(g, (x, y) => inEllipse(e, x, y), color, line);
}

export function poly(
  g: Grid,
  pts: readonly (readonly [number, number])[],
  color: Fill,
  line?: string | null,
): void {
  paint(g, (x, y) => inPoly(pts, x, y), color, line);
}

/** x0 ≤ x ≤ x1, y0 ≤ y ≤ y1 칸을 칠한다. */
export function rect(
  g: Grid,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: Fill,
  line?: string | null,
): void {
  paint(g, (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, color, line);
}

/** 칸 하나(격자 밖이면 무시). */
export function dot(g: Grid, x: number, y: number, color: string): void {
  const row = g.px[Math.round(y)];
  const cx = Math.round(x);
  if (row && cx >= 0 && cx < g.w) row[cx] = color;
}

/** 칠해진 모양 둘레의 빈 칸을 잉크로(1점 테두리). */
export function outline(g: Grid, col: string = INK): Grid {
  const add: [number, number][] = [];
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) {
      if (g.px[y]![x]) continue;
      if (
        SIDES.some(([dx, dy]) => {
          const c = g.px[y + dy]?.[x + dx];
          return c && c !== col;
        })
      )
        add.push([x, y]);
    }
  for (const [x, y] of add) g.px[y]![x] = col;
  return g;
}

/** 빛 방향(왼쪽 위 앞). */
const LIGHT = (() => {
  const v = [-0.45, -0.65, 0.62];
  const n = Math.hypot(...v);
  return v.map((a) => a / n) as [number, number, number];
})();

/** 공 모양 명암: 왼쪽 위가 밝고 오른쪽 아래가 어둡다(디더링 섞음). */
export function ball(
  e: Ellipse,
  ramp: Ramp,
  k = 0.14,
): (x: number, y: number) => string {
  return (x, y) => {
    const [a, b] = local(e, x, y);
    const c = Math.cos(e.rot ?? 0);
    const s = Math.sin(e.rot ?? 0);
    const nx = a * c - b * s;
    const ny = a * s + b * c;
    const nz = Math.sqrt(Math.max(0, 1 - a * a - b * b));
    const d = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2] + dith(x, y) * k;
    return d > 0.74
      ? ramp[0]
      : d > 0.4
        ? ramp[1]
        : d > 0.08
          ? ramp[2]
          : ramp[3];
  };
}

/** 평평한 부품(세모 귀 등): (x0, y0)에서 왼쪽 위가 밝다. */
export function flat(
  ramp: Ramp,
  x0: number,
  y0: number,
): (x: number, y: number) => string {
  return (x, y) =>
    x - x0 + (y - y0) * 1.4 + dith(x, y) * 2 < 0 ? ramp[0] : ramp[1];
}

/** 세로 기둥 명암: 왼쪽이 밝고 오른쪽이 어둡다(x0~x1 폭 안 비율). */
export function column(
  ramp: Ramp,
  x0: number,
  x1: number,
): (x: number, y: number) => string {
  return (x, y) => {
    const t = (x + 0.5 - x0) / Math.max(1, x1 - x0 + 1) + dith(x, y) * 0.15;
    return t < 0.2
      ? ramp[0]
      : t < 0.55
        ? ramp[1]
        : t < 0.85
          ? ramp[2]
          : ramp[3];
  };
}

/** 한 격자를 다른 격자의 (ox, oy)에 겹친다(빈 칸은 건너뜀, 격자 밖은 잘림). */
export function stamp(target: Grid, src: Grid, ox: number, oy: number): void {
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const c = src.px[y]![x];
      if (c) dot(target, ox + x, oy + y, c);
    }
}

/** 색을 바꾼 새 격자(바꿀 표에 없는 색은 그대로). */
export function recolor(g: Grid, map: Readonly<Record<string, string>>): Grid {
  return {
    w: g.w,
    h: g.h,
    px: g.px.map((row) => row.map((c) => (c && map[c]) || c)),
  };
}

/** 격자를 색마다 SVG 경로 하나로(한 줄에서 이어진 칸은 사각형 하나, 좌표는 정수 칸). 칠한 순서대로. */
export function gridPaths(g: Grid): { color: string; d: string }[] {
  const byColor = new Map<string, string[]>();
  for (let y = 0; y < g.h; y++) {
    const row = g.px[y]!;
    let x = 0;
    while (x < g.w) {
      const c = row[x];
      if (!c) {
        x++;
        continue;
      }
      let end = x + 1;
      while (end < g.w && row[end] === c) end++;
      const parts = byColor.get(c) ?? [];
      parts.push(`M${x} ${y}h${end - x}v1h${x - end}z`);
      byColor.set(c, parts);
      x = end;
    }
  }
  return [...byColor].map(([color, parts]) => ({ color, d: parts.join('') }));
}

/** 화면 크기(px)가 칸 수의 정수배인지 확인하고 배율을 돌려준다. 정수배가 아니면 오류(흐린 픽셀 금지). */
export function pixelScale(cells: number, size: number): number {
  const scale = size / cells;
  if (!Number.isInteger(scale) || scale < 1) {
    throw new Error(
      `픽셀 그림 크기 ${size}px는 ${cells}칸의 정수배가 아니에요`,
    );
  }
  return scale;
}
