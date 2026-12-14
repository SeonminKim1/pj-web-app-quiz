// 보상 픽셀 그림(직접 그림). 모자·작은 물건은 24×24칸을 4칸 자리 표시(SLOT)로 그리고 보상 색이 채운다(설계 D7).
// 모자는 동물에게 씌울 "쓴 모양"(16×12칸, D10)을 같은 그림 함수로 작게 하나 더 만든다.
// 큰 물건은 48×48칸(D6), 색이 정해져 있다. 모양 표는 rewards.ts의 모양 이름과 같은 키를 쓴다.
import type { Reward } from '../rewards.ts';
import { fillSlots, SLOT } from './palette.ts';
import {
  WHITE,
  ball,
  column,
  dark,
  dot,
  ellipse,
  flat,
  grid,
  inEllipse,
  light,
  outline,
  paint,
  poly,
  rampOf,
  type Ellipse,
  type Fill,
  type Grid,
  type Ramp,
} from './raster.ts';

type HatShape =
  | 'ribbon'
  | 'straw'
  | 'crown'
  | 'party'
  | 'beanie'
  | 'cap'
  | 'flower'
  | 'tophat';
type ItemShape =
  'yarn' | 'bone' | 'ball' | 'pot' | 'mushroom' | 'balloon' | 'kite';
type BigShape =
  | 'slide'
  | 'swing'
  | 'tent'
  | 'sandcastle'
  | 'acorn-tree'
  | 'carrot-patch'
  | 'seesaw'
  | 'fountain'
  | 'treehouse'
  | 'pond'
  | 'rainbow'
  | 'sandbox';

/** 모자·작은 물건 그림 한 변(칸). */
export const SMALL_CELLS = 24;
/** 큰 물건 그림 한 변(칸). */
export const BIG_CELLS = 48;
/** 쓴 모자 격자(칸). 아래 가운데가 동물 머리 점에 닿는다. */
export const WORN_HAT = { w: 16, h: 12 } as const;

type Pt = readonly [number, number];

/** 그림 좌표(설계 공간) → 격자 칸. 쓴 모자는 같은 그림을 작게(2/3) 옮긴다. */
type Pen = {
  g: Grid;
  e: (cx: number, cy: number, rx: number, ry: number, rot?: number) => Ellipse;
  pts: (pts: readonly Pt[]) => Pt[];
  /** 공 명암 타원. */
  ball: (e: Ellipse, ramp: Ramp, line?: string | null) => void;
  poly: (pts: readonly Pt[], fill: Fill, line?: string | null) => void;
  /** 설계 공간 사각형 [x0, x1] × [y0, y1]. */
  rect: (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    fill: Fill,
    line?: string | null,
  ) => void;
  x: (v: number) => number;
  y: (v: number) => number;
  s: number;
};

function pen(g: Grid, s = 1, ox = 0, oy = 0): Pen {
  const x = (v: number): number => ox + v * s;
  const y = (v: number): number => oy + v * s;
  const pts = (list: readonly Pt[]): Pt[] => list.map(([a, b]) => [x(a), y(b)]);
  return {
    g,
    s,
    x,
    y,
    e: (cx, cy, rx, ry, rot) => ({
      cx: x(cx),
      cy: y(cy),
      rx: rx * s,
      ry: ry * s,
      rot,
    }),
    pts,
    ball: (e, ramp, line) => ellipse(g, e, ball(e, ramp), line),
    poly: (list, fill, line) => poly(g, pts(list), fill, line),
    rect: (x0, y0, x1, y1, fill, line) =>
      poly(
        g,
        pts([
          [x0, y0],
          [x1, y0],
          [x1, y1],
          [x0, y1],
        ]),
        fill,
        line,
      ),
  };
}

const S = SLOT;
const SHADE: Ramp = [S[1], S[2], S[3], S[3]];
const WHITE_RAMP: Ramp = [WHITE, WHITE, '#f3ecee', '#ddd2d5'];
const LEAF = '#7cc49a';
const WOOD = '#c98d5a';
const SAND = '#f6d58e';
const SOIL = '#b9835a';
const STONE = '#cfc6c2';
const WATER = '#8fd0f5';
const PINK = '#ff9ebb';
const MINT = '#9be3cc';
const GOLD = '#ffd66b';
const SKY = '#a9d8ff';
const CARROT = '#ffa25c';
const STRING = '#8c7b7b';

/** 그림 함수: 칠하기(테두리 전) + 테두리 뒤에 얹을 가는 선(끈·밧줄, 테두리가 두꺼워지지 않게). */
type Drawing = { draw: (p: Pen) => void; after?: (p: Pen) => void };

// ── 모자(24칸 설계 공간, 아래 끝 y≈19.5, 가운데 x=12) ──

const HATS: Record<HatShape, Drawing> = {
  ribbon: {
    draw: (p) => {
      p.poly(
        [
          [10.5, 14],
          [8, 19.5],
          [10.5, 19],
          [12, 16],
        ],
        S[2],
      );
      p.poly(
        [
          [13.5, 14],
          [16, 19.5],
          [13.5, 19],
          [12, 16],
        ],
        S[2],
      );
      p.ball(p.e(7, 12.5, 5, 3.8, -0.35), S, S[3]);
      p.ball(p.e(17, 12.5, 5, 3.8, 0.35), S, S[3]);
      p.ball(p.e(12, 13, 2.2, 2.4), SHADE, S[3]);
    },
  },
  straw: {
    draw: (p) => {
      p.ball(p.e(12, 16.5, 11.5, 3.2), S);
      const crown = p.e(12, 13.5, 6.2, 7);
      paint(
        p.g,
        (x, y) => inEllipse(crown, x, y) && y + 0.5 <= p.y(16),
        ball(crown, S),
        S[3],
      );
      paint(
        p.g,
        (x, y) =>
          inEllipse(crown, x, y) &&
          y + 0.5 >= p.y(13.2) &&
          y + 0.5 <= p.y(15.8),
        WHITE,
      );
    },
  },
  crown: {
    draw: (p) => {
      p.poly(
        [
          [4, 19.5],
          [3.5, 7.5],
          [8, 12],
          [12, 4.5],
          [16, 12],
          [20.5, 7.5],
          [20, 19.5],
        ],
        column(S, p.x(3.5), p.x(20.5)),
      );
      for (const gx of [7, 12, 17]) p.ball(p.e(gx, 16, 1.4, 1.4), WHITE_RAMP);
    },
  },
  party: {
    draw: (p) => {
      p.poly(
        [
          [12, 3.5],
          [5.5, 19.5],
          [18.5, 19.5],
        ],
        (x, y) =>
          Math.floor((x + y * 0.7) / (3 * p.s)) % 2 === 0 ? S[1] : S[2],
      );
      p.ball(p.e(12, 3.5, 2.3, 2.3), WHITE_RAMP);
    },
  },
  beanie: {
    draw: (p) => {
      const dome = p.e(12, 15, 8, 8);
      paint(
        p.g,
        (x, y) => inEllipse(dome, x, y) && y + 0.5 <= p.y(15.5),
        ball(dome, S),
      );
      p.rect(3.6, 15, 20.4, 19.5, (x) => (x % 2 === 0 ? S[2] : S[3]), S[3]);
      p.ball(p.e(12, 6.2, 2.6, 2.4), WHITE_RAMP);
    },
  },
  cap: {
    draw: (p) => {
      p.poly(
        [
          [9, 15.5],
          [22, 16],
          [21.5, 18.5],
          [9, 18.5],
        ],
        S[2],
      );
      const dome = p.e(10.5, 16, 7.5, 8);
      paint(
        p.g,
        (x, y) => inEllipse(dome, x, y) && y + 0.5 <= p.y(17),
        ball(dome, S),
        S[3],
      );
      p.rect(9.5, 7.5, 11.5, 9, S[3]);
    },
  },
  flower: {
    draw: (p) => {
      const outer = p.e(12, 16.5, 10, 3.3);
      const inner = p.e(12, 16.2, 6.5, 1.5);
      paint(
        p.g,
        (x, y) => inEllipse(outer, x, y) && !inEllipse(inner, x, y),
        ball(outer, rampOf(LEAF)),
      );
      for (const [fx, fy] of [
        [4, 15.5],
        [8, 13.8],
        [12, 13.2],
        [16, 13.8],
        [20, 15.5],
      ] as const) {
        p.ball(p.e(fx, fy, 2.1, 2.1), S, S[3]);
        dot(p.g, p.x(fx), p.y(fy), WHITE);
      }
    },
  },
  tophat: {
    draw: (p) => {
      p.ball(p.e(12, 18.3, 10.5, 2.3), SHADE);
      p.rect(6.5, 4.5, 17.5, 18, column(S, p.x(6.5), p.x(17.5)), S[3]);
      p.rect(6.5, 14, 17.5, 16, WHITE);
      p.ball(p.e(12, 4.6, 5.5, 1.1), [S[0], S[0], S[1], S[1]]);
    },
  },
};

// ── 작은 물건(24칸) ──

function strand(p: Pen, pts: readonly Pt[], color = STRING): void {
  for (const [x, y] of pts) dot(p.g, p.x(x), p.y(y), color);
}

const ITEMS: Record<ItemShape, Drawing> = {
  yarn: {
    draw: (p) => {
      const e = p.e(12, 13, 8, 8);
      const base = ball(e, S);
      const arc =
        (cx: number, cy: number, r: number) => (x: number, y: number) =>
          Math.abs(Math.hypot(x + 0.5 - p.x(cx), y + 0.5 - p.y(cy)) - r * p.s) <
          0.55;
      const a1 = arc(4, 7, 10);
      const a2 = arc(20, 20, 10);
      const a3 = arc(12, 30, 15);
      ellipse(p.g, e, (x, y) =>
        a1(x, y) || a2(x, y) || a3(x, y) ? S[3] : base(x, y),
      );
    },
    after: (p) =>
      strand(
        p,
        [
          [19, 20],
          [20, 21],
          [21, 21],
          [22, 22],
        ],
        S[3],
      ),
  },
  bone: {
    draw: (p) => {
      for (const [cx, cy] of [
        [5, 10.5],
        [5, 15.5],
        [19, 10.5],
        [19, 15.5],
      ] as const)
        p.ball(p.e(cx, cy, 2.9, 2.9), S);
      p.rect(5, 10.5, 19, 15.5, flat(S, p.x(5), p.y(10.5)));
      p.rect(5, 13.6, 19, 15.5, S[2]);
    },
  },
  ball: {
    draw: (p) => {
      const e = p.e(12, 13, 8.5, 8.5);
      const shade = ball(e, ['0', '1', '2', '3']);
      ellipse(p.g, e, (x, y) => {
        const ang = Math.atan2(y + 0.5 - e.cy, x + 0.5 - e.cx);
        const seg = Math.floor((ang + Math.PI) / (Math.PI / 3)) % 2;
        const level = Number(shade(x, y));
        if (seg === 0) return level >= 3 ? '#e4dadd' : WHITE;
        return S[Math.max(1, level)]!;
      });
      p.ball(p.e(12, 13, 1.6, 1.6), WHITE_RAMP);
    },
  },
  pot: {
    draw: (p) => {
      p.ball(p.e(8.5, 8, 2.8, 1.5, -0.5), rampOf(LEAF));
      p.ball(p.e(15.5, 8, 2.8, 1.5, 0.5), rampOf(LEAF));
      p.rect(11.4, 6, 12.6, 12, dark(LEAF, 0.2));
      p.ball(p.e(12, 4.5, 2.4, 2.4), WHITE_RAMP);
      p.poly(
        [
          [6.5, 13],
          [17.5, 13],
          [16, 21],
          [8, 21],
        ],
        column(S, p.x(6.5), p.x(17.5)),
      );
      p.rect(5, 11.5, 19, 13.8, flat(S, p.x(5), p.y(11.5)), S[3]);
      dot(p.g, p.x(12), p.y(4.5), GOLD);
    },
  },
  mushroom: {
    draw: (p) => {
      p.rect(
        8.8,
        12.5,
        15.2,
        20.5,
        column(rampOf('#fbf1e4'), p.x(8.8), p.x(15.2)),
      );
      const cap = p.e(12, 13, 10, 8);
      paint(
        p.g,
        (x, y) => inEllipse(cap, x, y) && y + 0.5 <= p.y(13.6),
        ball(cap, S),
      );
      for (const [cx, cy, r] of [
        [7.5, 10, 1.4],
        [13.5, 7.5, 1.6],
        [17.5, 11, 1.2],
      ] as const)
        ellipse(p.g, p.e(cx, cy, r, r * 0.9), WHITE);
    },
  },
  balloon: {
    draw: (p) => {
      p.ball(p.e(12, 9.5, 6.5, 7.5), S);
      p.poly(
        [
          [10.8, 16.6],
          [13.2, 16.6],
          [12, 18.2],
        ],
        S[2],
      );
    },
    after: (p) =>
      strand(p, [
        [12, 19],
        [11, 20],
        [11, 21],
        [12, 22],
        [12, 23],
      ]),
  },
  kite: {
    draw: (p) => {
      p.poly(
        [
          [12, 2],
          [19.5, 9],
          [12, 17.5],
          [4.5, 9],
        ],
        (x, y) => (x + 0.5 < p.x(12) === y + 0.5 < p.y(9) ? S[1] : S[2]),
      );
      p.rect(11.6, 2.5, 12.4, 17, S[3]);
      p.rect(5, 8.6, 19, 9.4, S[3]);
      p.ball(p.e(13.5, 20, 1.6, 1, 0.6), S);
      p.ball(p.e(11, 22.3, 1.6, 1, -0.6), S);
    },
    after: (p) =>
      strand(p, [
        [12, 18],
        [13, 19],
        [12, 21],
        [12, 22],
      ]),
  },
};

// ── 큰 물건(48칸, 색이 정해져 있음) ──

const BIGS: Record<BigShape, Drawing> = {
  sandbox: {
    draw: (p) => {
      p.poly(
        [
          [4, 24],
          [44, 24],
          [41, 42],
          [7, 42],
        ],
        column(rampOf(WOOD), 4, 44),
      );
      p.ball(p.e(24, 25, 18.5, 4.5), rampOf(SAND));
      p.rect(9, 32, 39, 33, dark(WOOD, 0.25));
      p.poly(
        [
          [33, 12],
          [40, 14],
          [38, 19],
          [31, 17],
        ],
        flat(rampOf(PINK), 31, 12),
      );
    },
    after: (p) =>
      strand(
        p,
        [
          [33, 19],
          [32, 20],
          [31, 21],
          [30, 22],
        ],
        dark(WOOD, 0.4),
      ),
  },
  slide: {
    draw: (p) => {
      for (const rx of [8, 14])
        p.rect(rx, 13, rx + 1.6, 44, column(rampOf(WOOD), rx, rx + 2));
      for (const ry of [19, 25, 31, 37])
        p.rect(9.6, ry, 14, ry + 1.2, dark(WOOD, 0.15));
      p.rect(6.5, 11, 20.5, 14.5, flat(rampOf(MINT), 6.5, 11));
      p.poly(
        [
          [19, 11.5],
          [24, 11.5],
          [44, 38],
          [44, 43],
          [39, 43],
          [19, 16],
        ],
        flat(rampOf(PINK), 24, 11.5),
      );
    },
  },
  swing: {
    draw: (p) => {
      const W = rampOf(WOOD);
      p.poly(
        [
          [5, 45],
          [8.5, 45],
          [14, 8],
          [11, 8],
        ],
        column(W, 5, 14),
      );
      p.poly(
        [
          [43, 45],
          [39.5, 45],
          [34, 8],
          [37, 8],
        ],
        column(W, 34, 43),
      );
      p.rect(9, 5.5, 39, 9, flat(W, 9, 5.5));
      p.rect(16, 32, 32, 35, flat(rampOf(SKY), 16, 32));
    },
    after: (p) => {
      for (const rx of [18, 30])
        for (let y = 10; y < 32; y++) dot(p.g, rx, y, STRING);
    },
  },
  tent: {
    draw: (p) => {
      p.poly(
        [
          [24, 7],
          [44.5, 43],
          [3.5, 43],
        ],
        (x, y) =>
          x + 0.5 < 24 - (y - 7) * 0.12
            ? light(MINT, 0.25)
            : x + 0.5 < 34
              ? MINT
              : dark(MINT, 0.12),
      );
      p.poly(
        [
          [24, 19],
          [31.5, 43],
          [16.5, 43],
        ],
        dark(MINT, 0.4),
      );
      p.poly(
        [
          [24, 2],
          [31, 4],
          [24, 6],
        ],
        PINK,
      );
    },
  },
  sandcastle: {
    draw: (p) => {
      const R = rampOf(SAND);
      p.rect(5, 30, 43, 43, column(R, 5, 43));
      for (const [x0, x1, y0] of [
        [7, 16, 19],
        [32, 41, 19],
        [18.5, 29.5, 12],
      ] as const) {
        p.rect(x0, y0, x1, 31, column(R, x0, x1));
        for (let x = x0; x < x1; x += 3) p.rect(x, y0 - 2.5, x + 1.6, y0, R[1]);
      }
      const door = p.e(24, 39, 4, 5.5);
      paint(p.g, (x, y) => inEllipse(door, x, y) && y < 43, dark(SAND, 0.35));
      p.poly(
        [
          [24, 3],
          [30, 5],
          [24, 7],
        ],
        PINK,
      );
    },
    after: (p) => {
      for (let y = 3; y < 10; y++) dot(p.g, 24, y, STRING);
    },
  },
  'acorn-tree': {
    draw: (p) => {
      p.rect(21, 28, 27, 45, column(rampOf(WOOD), 21, 27));
      const L = rampOf(LEAF);
      p.ball(p.e(13.5, 22, 8, 7), L);
      p.ball(p.e(34.5, 22, 8, 7), L);
      p.ball(p.e(24, 16, 14, 11.5), L);
      for (const [ax, ay] of [
        [16, 20],
        [30, 14],
        [27, 25],
        [36, 23],
      ] as const) {
        p.ball(p.e(ax, ay + 1, 1.7, 2), rampOf('#d9a066'));
        p.rect(ax - 1.8, ay - 1.4, ax + 1.8, ay, dark(WOOD, 0.3));
      }
    },
  },
  'carrot-patch': {
    draw: (p) => {
      for (const cx of [12, 24, 36]) {
        p.poly(
          [
            [cx - 1, 34],
            [cx - 4, 24],
            [cx - 1.5, 25],
          ],
          LEAF,
        );
        p.poly(
          [
            [cx + 1, 34],
            [cx + 4, 23],
            [cx + 1.5, 25],
          ],
          dark(LEAF, 0.15),
        );
        p.poly(
          [
            [cx - 0.8, 34],
            [cx, 21.5],
            [cx + 0.8, 34],
          ],
          light(LEAF, 0.15),
        );
      }
      p.ball(p.e(24, 40, 21, 6.5), rampOf(SOIL));
      for (const cx of [12, 24, 36])
        p.ball(p.e(cx, 35.5, 2.8, 2.2), rampOf(CARROT));
    },
  },
  seesaw: {
    draw: (p) => {
      p.poly(
        [
          [24, 30],
          [30, 44],
          [18, 44],
        ],
        column(rampOf(dark(WOOD, 0.1)), 18, 30),
      );
      p.poly(
        [
          [3, 24],
          [45, 33],
          [45, 36.5],
          [3, 27.5],
        ],
        flat(rampOf(PINK), 3, 24),
      );
      p.rect(6, 18, 8, 25.5, dark(WOOD, 0.2));
      p.rect(40, 26.5, 42, 34, dark(WOOD, 0.2));
      p.rect(4, 17, 10, 18.6, WOOD);
      p.rect(38, 25.5, 44, 27, WOOD);
    },
  },
  fountain: {
    draw: (p) => {
      const St = rampOf(STONE);
      p.ball(p.e(24, 39, 20, 6.5), St);
      p.ball(p.e(24, 38, 16, 4), rampOf(WATER));
      p.rect(21, 20, 27, 37, column(St, 21, 27));
      p.ball(p.e(24, 20, 9.5, 3), St);
      p.ball(p.e(24, 19.4, 7, 1.6), rampOf(WATER));
      p.ball(p.e(24, 11, 3, 6.5), [
        WHITE,
        light(WATER, 0.6),
        light(WATER, 0.3),
        WATER,
      ]);
      for (const [dx, dy] of [
        [-8, 26],
        [8, 26],
        [-11, 31],
        [11, 31],
      ] as const)
        p.ball(p.e(24 + dx, dy, 1.2, 1.8), rampOf(WATER));
    },
  },
  treehouse: {
    draw: (p) => {
      p.rect(20.5, 28, 27.5, 46, column(rampOf(WOOD), 20.5, 27.5));
      p.ball(p.e(24, 15, 21, 12.5), rampOf(LEAF));
      p.rect(12.5, 20, 35.5, 32, column(rampOf(light(WOOD, 0.25)), 12.5, 35.5));
      p.poly(
        [
          [9.5, 21],
          [24, 9],
          [38.5, 21],
        ],
        flat(rampOf(PINK), 9.5, 9),
      );
      p.rect(20.5, 23, 27.5, 29, flat(rampOf(SKY), 20.5, 23));
      p.rect(23.6, 23, 24.4, 29, dark(WOOD, 0.3));
    },
  },
  pond: {
    draw: (p) => {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        p.ball(
          p.e(24 + Math.cos(a) * 20.5, 33 + Math.sin(a) * 9.5, 3, 2.4),
          rampOf(STONE),
        );
      }
      p.ball(p.e(24, 33, 19, 8.5), rampOf(WATER));
      p.ball(p.e(16, 34, 4.2, 2.2), rampOf(LEAF));
      p.ball(p.e(30, 30, 3.4, 1.8), rampOf(LEAF));
      p.ball(p.e(16.5, 33, 1.5, 1.5), rampOf(PINK));
    },
  },
  rainbow: {
    draw: (p) => {
      const bands = [
        [19.5, PINK],
        [16.8, GOLD],
        [14.1, MINT],
        [11.4, SKY],
      ] as const;
      paint(
        p.g,
        (x, y) => {
          const d = Math.hypot(x + 0.5 - 24, y + 0.5 - 40);
          return y + 0.5 <= 40 && d <= 19.5 && d >= 8.7;
        },
        (x, y) => {
          const d = Math.hypot(x + 0.5 - 24, y + 0.5 - 40);
          let color: string = PINK;
          for (const [r, c] of bands) if (d <= r) color = c;
          return color;
        },
      );
      for (const cx of [8, 40]) {
        p.ball(p.e(cx, 40, 6.5, 4.2), WHITE_RAMP);
        p.ball(p.e(cx + (cx < 24 ? 4 : -4), 41.5, 4.5, 3), WHITE_RAMP);
      }
    },
  },
};

function render(d: Drawing, g: Grid, p: Pen): Grid {
  d.draw(p);
  outline(g);
  d.after?.(p);
  return g;
}

const cache = new Map<string, Grid>();
function memo(key: string, make: () => Grid): Grid {
  const hit = cache.get(key);
  if (hit) return hit;
  const g = make();
  cache.set(key, g);
  return g;
}

/** 4칸 자리 표시 그대로의 모자·작은 물건 그림(색 채우기 전, 테스트에서 모양 비교용). */
function slotGrid(kind: 'hat' | 'item', shape: string): Grid | undefined {
  const d =
    kind === 'hat' ? HATS[shape as HatShape] : ITEMS[shape as ItemShape];
  if (!d) return undefined;
  return memo(`slot|${kind}|${shape}`, () => {
    const g = grid(SMALL_CELLS, SMALL_CELLS);
    return render(d, g, pen(g));
  });
}

/** 보상 그림 격자. 모자·작은 물건 24×24, 큰 물건 48×48. 그림이 없는 모양이면 undefined. */
export function rewardGrid(reward: Reward): Grid | undefined {
  if (reward.kind === 'big') {
    const d = BIGS[reward.shape as BigShape];
    if (!d) return undefined;
    return memo(`big|${reward.shape}`, () => {
      const g = grid(BIG_CELLS, BIG_CELLS);
      return render(d, g, pen(g));
    });
  }
  const slots = slotGrid(reward.kind, reward.shape);
  if (!slots) return undefined;
  return memo(`${reward.id}`, () => fillSlots(slots, reward.color ?? 'pink'));
}

/** 동물에게 씌우는 쓴 모자(16×12칸, D10). 24칸 그림을 2/3로 옮겨 아래 끝(y 19.5)이 마지막 줄에 닿게. */
export function wornHatGrid(reward: Reward): Grid {
  return memo(`worn|${reward.id}`, () => {
    const d = HATS[reward.shape as HatShape];
    const g = grid(WORN_HAT.w, WORN_HAT.h);
    if (!d) return g;
    const s = 2 / 3;
    render(d, g, pen(g, s, 0, WORN_HAT.h - 19.5 * s));
    return fillSlots(g, reward.color ?? 'pink');
  });
}
