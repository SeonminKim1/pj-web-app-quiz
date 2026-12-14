// 동물 4종 픽셀 그림(40×40칸, 발 기준점 (20, 36), 왼쪽을 봄 — 오른쪽은 그리는 쪽이 뒤집는다).
// 몸은 동물·방향(앞대각·뒷대각)·자세마다 하나, 표정(눈·입)은 앞대각 얼굴 자리에만 겹친다(설계 D3).
// 모자는 머리 점에 "쓴 모양"(16×12)을 얹는다(D10). 출처: 직접 그림(#50 시범 생성기를 옮김).
import type { PestMood } from '../pest.ts';
import type { PetPose } from '../pestAnimals.ts';
import type { Reward } from '../rewards.ts';
import type { PetId } from '../../types/settings.ts';
import { wornHatGrid } from './rewardShapes.ts';
import {
  INK,
  WHITE,
  ball,
  dark,
  ellipse,
  flat,
  grid,
  inEllipse,
  light,
  mix,
  outline,
  poly,
  rampOf,
  stamp,
  type Ellipse,
  type Grid,
  type Ramp,
} from './raster.ts';

/** 그림 한 변(칸)과 발 기준점. */
export const PET_CELLS = 40;
const PET_FOOT = { x: 20, y: 36 } as const;

/** 앞대각(얼굴이 보임) / 뒷대각(등이 보임). */
export type PetView = 'front' | 'back';

const PINK = '#ff9ebb';
const GOLD = '#ffd66b';
const GOLD_STRONG = '#a87a00';
const BLUSH = '#ffb6cb';
const pinkRamp: Ramp = [
  light(PINK, 0.35),
  light(PINK, 0.15),
  PINK,
  dark(PINK, 0.12),
];

type Species = {
  size: number;
  fur: Ramp;
  line: string;
  earFur?: Ramp;
  ear: 'long' | 'tri' | 'flop' | 'round';
  tail: 'pom' | 'wag' | 'curl' | 'bush';
  muzzle?: boolean;
  belly?: string;
  nose: string;
};

const DOG = mix(mix(GOLD, GOLD_STRONG, 0.28), PINK, 0.18);
const CAT = mix(GOLD, PINK, 0.25);
const SQ = mix(GOLD_STRONG, PINK, 0.4);

const SPECIES: Record<PetId, Species> = {
  rabbit: {
    size: 1,
    fur: ['#ffffff', '#fff6f1', '#f6dfe4', '#e2bec8'],
    line: '#c4939f',
    ear: 'long',
    tail: 'pom',
    nose: PINK,
  },
  dog: {
    size: 1.05,
    fur: rampOf(DOG),
    line: dark(DOG, 0.35),
    earFur: rampOf(dark(DOG, 0.2)),
    ear: 'flop',
    tail: 'wag',
    muzzle: true,
    nose: INK,
  },
  cat: {
    size: 0.95,
    fur: rampOf(CAT),
    line: dark(CAT, 0.38),
    ear: 'tri',
    tail: 'curl',
    muzzle: true,
    nose: PINK,
  },
  squirrel: {
    size: 0.8,
    fur: rampOf(SQ),
    line: dark(SQ, 0.35),
    ear: 'round',
    tail: 'bush',
    belly: light(SQ, 0.6),
    nose: INK,
  },
};

type Box4 = readonly [number, number, number, number];
type Pose = {
  body: Box4;
  head: Box4;
  ears: readonly [Box4, Box4];
  tilt: readonly [number, number];
  tail: Box4;
  hind: readonly Box4[];
  fore: readonly Box4[];
};

// 몸 자세(왼쪽을 봄, 24칸 기준 좌표). 걷기 두 장은 서 있기에서 발만 옮긴다.
const STAND: Pose = {
  body: [13.5, 17, 6.8, 4.6],
  head: [10.5, 11.6, 6.4, 5.2],
  ears: [
    [13.4, 5.6, 1.7, 4.0],
    [9.2, 5.6, 1.8, 4.3],
  ],
  tilt: [0.22, -0.06],
  tail: [19.4, 15.6, 2.2, 2.2],
  hind: [[17.5, 21.2, 2.6, 1.3]],
  fore: [
    [9, 21.4, 1.8, 1.1],
    [12.6, 21.5, 1.8, 1.1],
  ],
};

const walkPose = (p: Pose, df: number, dh: number): Pose => ({
  ...p,
  fore: p.fore.map((f, i) =>
    i === 0 ? ([f[0] + df, f[1], f[2], f[3]] as const) : f,
  ),
  hind: [
    ...p.hind.map((h) => [h[0] + dh, h[1], h[2], h[3]] as const),
    [p.hind[0]![0] - dh * 1.6, p.hind[0]![1] + 0.1, 2.2, 1.2],
  ],
});

const POSES: Record<PetPose, Pose> = {
  stand: STAND,
  crouch: {
    body: [13.6, 17.9, 7.3, 4.0],
    head: [10.2, 12.9, 6.4, 5.0],
    ears: [
      [14.2, 7.0, 1.7, 3.8],
      [10.2, 7.0, 1.8, 4.0],
    ],
    tilt: [0.5, 0.3],
    tail: [19.8, 16.8, 2.2, 2.1],
    hind: [[18, 21.3, 3.0, 1.2]],
    fore: [
      [8.2, 21.4, 1.8, 1.1],
      [12.2, 21.5, 1.8, 1.1],
    ],
  },
  stretch: {
    body: [14, 16.2, 7.6, 4.0],
    head: [9.6, 10.6, 6.3, 5.0],
    ears: [
      [14.4, 4.8, 1.6, 4.0],
      [10.6, 4.6, 1.7, 4.2],
    ],
    tilt: [0.6, 0.45],
    tail: [20.4, 15.0, 2.1, 2.1],
    hind: [[19.6, 21.2, 3.3, 1.2]],
    fore: [[6.6, 18.8, 1.7, 1.2]],
  },
  air: {
    body: [13.5, 16, 7.0, 4.2],
    head: [10, 10.8, 6.3, 5.1],
    ears: [
      [15.2, 5.6, 1.6, 3.9],
      [11.4, 5.2, 1.7, 4.1],
    ],
    tilt: [0.75, 0.6],
    tail: [19.8, 14.8, 2.1, 2.1],
    hind: [[18.4, 19.9, 2.5, 1.4]],
    fore: [
      [8, 19.7, 1.6, 1.1],
      [11.2, 20.1, 1.6, 1.1],
    ],
  },
  land: {
    body: [13.2, 16.8, 7.0, 4.4],
    head: [9.6, 11.4, 6.3, 5.1],
    ears: [
      [14.4, 5.8, 1.6, 3.9],
      [10.4, 5.6, 1.7, 4.1],
    ],
    tilt: [0.15, -0.1],
    tail: [19.6, 15.2, 2.1, 2.1],
    hind: [[18.6, 19.7, 2.6, 1.4]],
    fore: [
      [6.8, 21.4, 1.8, 1.1],
      [9.8, 21.6, 1.8, 1.1],
    ],
  },
  walkA: walkPose(STAND, -1.2, 1.0),
  walkB: walkPose(STAND, 1.0, -1.0),
};

/** 동물·자세의 크기 배율과 원점(24칸 좌표 → 40칸 격자). */
function frameOf(animal: PetId) {
  const sp = SPECIES[animal];
  const k = 1.5 * sp.size;
  return { sp, k, ox: PET_FOOT.x - 12 * k, oy: PET_FOOT.y - 22 * k };
}

function headOf(animal: PetId, pose: PetPose): Ellipse {
  const { k, ox, oy } = frameOf(animal);
  const [cx, cy, rx, ry] = POSES[pose].head;
  return { cx: ox + cx * k, cy: oy + cy * k, rx: rx * k * 1.04, ry: ry * k };
}

/**
 * 모자를 얹는 머리 점(쓴 모자 격자의 아래 가운데가 닿는 칸). 머리 꼭대기에서 2칸 안쪽.
 * 앞·뒤 모두 같은 머리 위치라 방향과 상관없다.
 */
export function headPoint(
  animal: PetId,
  pose: PetPose,
): { x: number; y: number } {
  const head = headOf(animal, pose);
  return { x: Math.round(head.cx), y: Math.round(head.cy - head.ry) + 2 };
}

/**
 * 머리만 보이는 자리(24×24칸, 서 있기 앞대각 머리 둘레).
 * 모자를 쓰면 모자 꼭대기가 잘리지 않을 만큼만 창을 올린다(턱 쪽이 조금 덜 보인다).
 */
export const HEAD_CROP_CELLS = 24;
export function headCrop(
  animal: PetId,
  hat?: Reward | undefined,
): { x: number; y: number } {
  const head = headOf(animal, 'stand');
  const max = PET_CELLS - HEAD_CROP_CELLS;
  const clamp = (v: number): number => Math.min(max, Math.max(0, v));
  let y = Math.round(head.cy) - 13;
  if (hat?.kind === 'hat') {
    const worn = wornHatGrid(hat);
    const firstRow = worn.px.findIndex((row) => row.some(Boolean));
    if (firstRow >= 0) {
      y = Math.min(y, headPoint(animal, 'stand').y - (worn.h - 1) + firstRow);
    }
  }
  return { x: clamp(Math.round(head.cx) - 12), y: clamp(y) };
}

/** 눈·입(앞대각만, 설계 D3). put은 머리 안 칠해진 칸만 바꾼다. */
function face(
  put: (x: number, y: number, c: string) => void,
  {
    hx,
    hy,
    s,
    sp,
    mood,
  }: {
    hx: number;
    hy: number;
    s: number;
    sp: Species;
    mood: PestMood;
  },
): void {
  const L = sp.line;
  const eyes = [hx + Math.round(-6 * s), hx + Math.round(1 * s)];
  const roundEye = (ex: number, top: number, shine: boolean): void => {
    for (let y = top; y <= hy + 1; y++) {
      put(ex, y, INK);
      put(ex + 1, y, INK);
    }
    if (shine) put(ex, top, WHITE);
  };
  eyes.forEach((ex, i) => {
    switch (mood) {
      case 'smug':
        put(ex, hy, INK);
        put(ex + 1, hy, INK);
        put(ex + 1, hy - 1, L);
        break;
      case 'taunt':
        if (i === 0) {
          put(ex + 1, hy - 1, INK);
          put(ex, hy, INK);
          put(ex + 1, hy + 1, INK);
        } else roundEye(ex, hy - 1, true);
        break;
      case 'sulky':
        roundEye(ex, hy, false);
        put(ex + (i === 0 ? 1 : 0), hy - 2, L);
        put(ex + (i === 0 ? 0 : 1), hy - 1, L);
        break;
      case 'surprised':
        roundEye(ex, hy - 2, true);
        break;
      case 'happy':
        put(ex, hy, INK);
        put(ex + 1, hy - 1, INK);
        put(ex + 2, hy, INK);
        break;
      case 'idle':
        roundEye(ex, hy - 1, true);
        break;
    }
  });
  for (const bx of [hx + Math.round(-8 * s), hx + Math.round(3 * s)]) {
    put(bx, hy + 2, BLUSH);
    put(bx + 1, hy + 2, BLUSH);
  }
  put(hx - 3, hy + 1, sp.nose);
  put(hx - 2, hy + 1, sp.nose === INK ? INK : PINK);
  switch (mood) {
    case 'smug':
      put(hx - 3, hy + 2, L);
      put(hx - 2, hy + 3, L);
      put(hx - 1, hy + 3, L);
      put(hx, hy + 2, L);
      break;
    case 'taunt':
      put(hx - 3, hy + 2, L);
      put(hx - 1, hy + 2, L);
      put(hx - 2, hy + 3, PINK);
      put(hx - 2, hy + 4, dark(PINK, 0.2));
      break;
    case 'sulky':
      put(hx - 3, hy + 3, L);
      put(hx - 2, hy + 2, L);
      put(hx - 1, hy + 3, L);
      break;
    case 'surprised':
      put(hx - 3, hy + 3, INK);
      put(hx - 2, hy + 3, INK);
      break;
    case 'happy':
      put(hx - 3, hy + 2, INK);
      put(hx - 2, hy + 2, INK);
      put(hx - 1, hy + 2, INK);
      put(hx - 2, hy + 3, PINK);
      break;
    case 'idle':
      put(hx - 3, hy + 2, L);
      put(hx - 1, hy + 2, L);
      put(hx - 2, hy + 3, L);
      break;
  }
}

function drawAnimal(
  animal: PetId,
  pose: PetPose,
  view: PetView,
  mood: PestMood,
): Grid {
  const { sp, k, ox, oy } = frameOf(animal);
  const back = view === 'back';
  const r = POSES[pose];
  const g = grid(PET_CELLS, PET_CELLS);
  const E = ([cx, cy, rx, ry]: Box4): Ellipse => ({
    cx: ox + cx * k,
    cy: oy + cy * k,
    rx: rx * k,
    ry: ry * k,
  });
  const F = sp.fur;
  const L = sp.line;
  const body = E(r.body);
  const head = headOf(animal, pose);
  const blob = (e: Ellipse, rmp: Ramp = F, line?: string | null): void =>
    ellipse(g, e, ball(e, rmp), line);
  const { cx: hx0, cy: hy0, rx: hr, ry: hry } = head;
  const ears: { behind: (() => void)[]; front: (() => void)[] } = {
    behind: [],
    front: [],
  };
  if (sp.ear === 'long') {
    r.ears.forEach(([cx, cy, rx, ry], i) => {
      const rot = r.tilt[i]!;
      const bx = ox + cx * k;
      const by = oy + (cy + ry) * k;
      const R = ry * k * 1.08;
      const e: Ellipse = {
        cx: bx + R * Math.sin(rot),
        cy: by - R * Math.cos(rot),
        rx: rx * k * 1.05,
        ry: R,
        rot,
      };
      ears.behind.push(() => {
        blob(e, F, i === 1 ? L : null);
        if (!back) {
          blob(
            {
              ...e,
              rx: e.rx - 1.3,
              ry: e.ry - 2.2,
              cx: e.cx - 0.9 * Math.sin(rot),
              cy: e.cy + 0.9 * Math.cos(rot),
            },
            pinkRamp,
          );
        }
      });
    });
  } else if (sp.ear === 'tri') {
    type P = readonly [number, number];
    const tri = (apex: P, a: P, b: P, i: number) => (): void => {
      poly(g, [apex, a, b], flat(F, apex[0], apex[1]), i === 1 ? L : null);
      if (!back) {
        const c = [
          (apex[0] + a[0] + b[0]) / 3,
          (apex[1] + a[1] + b[1]) / 3 + 0.8,
        ] as const;
        const s = (p: P): P => [
          c[0] + (p[0] - c[0]) * 0.5,
          c[1] + (p[1] - c[1]) * 0.5,
        ];
        poly(g, [s(apex), s(a), s(b)], light(PINK, 0.2));
      }
    };
    ears.behind.push(
      tri(
        [hx0 + hr * 0.45, hy0 - hry * 1.55],
        [hx0 + hr * 0.02, hy0 - hry * 0.6],
        [hx0 + hr * 0.8, hy0 - hry * 0.35],
        0,
      ),
      tri(
        [hx0 - hr * 0.5, hy0 - hry * 1.6],
        [hx0 - hr * 0.9, hy0 - hry * 0.35],
        [hx0 - hr * 0.05, hy0 - hry * 0.65],
        1,
      ),
    );
  } else if (sp.ear === 'flop') {
    const earFur = sp.earFur ?? F;
    const far: Ellipse = {
      cx: hx0 + hr * 0.85,
      cy: hy0 + hry * 0.05,
      rx: hr * 0.27,
      ry: hry * 0.62,
      rot: 0.35,
    };
    const near: Ellipse = {
      cx: hx0 - hr * 0.98,
      cy: hy0 + hry * 0.15,
      rx: hr * 0.24,
      ry: hry * 0.6,
      rot: -0.15,
    };
    if (back)
      ears.front.push(
        () => blob(far, earFur, L),
        () => blob(near, earFur, L),
      );
    else {
      ears.behind.push(() => blob(far, earFur));
      ears.front.push(() => blob(near, earFur, L));
    }
  } else {
    for (const [dx, dy, i] of [
      [0.35, -0.95, 0],
      [-0.4, -0.92, 1],
    ] as const) {
      const e: Ellipse = {
        cx: hx0 + hr * dx,
        cy: hy0 + hry * dy,
        rx: hr * 0.27,
        ry: hry * 0.36,
      };
      ears.behind.push(() => {
        blob(e, F, i === 1 ? L : null);
        if (!back)
          ellipse(
            g,
            { ...e, rx: e.rx - 1, ry: e.ry - 1.2, cy: e.cy + 0.6 },
            light(PINK, 0.25),
          );
      });
    }
  }
  // 꼬리: 앞모습이면 몸 뒤에, 뒷모습이면 몸 앞에 그린다.
  const tail = (): void => {
    const ax = back ? body.cx + body.rx * 0.25 : body.cx + body.rx * 0.85;
    const ay = back ? body.cy + body.ry * 0.35 : body.cy - body.ry * 0.1;
    const line = back ? L : null;
    if (sp.tail === 'pom') {
      const t = E(r.tail);
      const e = back
        ? {
            ...t,
            cx: t.cx - 2.1,
            cy: t.cy + 3.3,
            rx: t.rx * 1.1,
            ry: t.ry * 1.1,
          }
        : t;
      blob(e, back ? [WHITE, WHITE, '#fbeef1', '#efd3da'] : F, line);
    } else if (sp.tail === 'curl') {
      for (let i = 0; i <= 7; i++) {
        const t = i / 7;
        const rr = 1.5 * k * (1 - 0.2 * t);
        blob(
          {
            cx: ax + k * (1.2 + 2.6 * Math.sin(t * Math.PI * 0.85)),
            cy: ay - t * k * 9,
            rx: rr,
            ry: rr,
          },
          F,
          i === 7 ? line : null,
        );
      }
    } else if (sp.tail === 'wag') {
      blob(
        {
          cx: ax + 1.2 * k,
          cy: ay - 2.4 * k,
          rx: 1.3 * k,
          ry: 2.8 * k,
          rot: 0.6,
        },
        F,
        line,
      );
    } else {
      const bx = back ? ax + 4.5 * k : ax;
      const sc = back ? 0.75 : 1;
      const tf = rampOf(light(SQ, 0.25));
      blob(
        {
          cx: bx + 1.6 * k,
          cy: ay - 6 * k * sc,
          rx: 3.6 * k * sc,
          ry: 6.8 * k * sc,
          rot: 0.22,
        },
        tf,
        line,
      );
      blob(
        {
          cx: bx - 0.2 * k,
          cy: ay - 12 * k * sc,
          rx: 3 * k * sc,
          ry: 2.6 * k * sc,
          rot: -0.3,
        },
        tf,
        L,
      );
    }
  };
  if (!back) {
    tail();
    ears.behind.forEach((fn) => fn());
    r.hind.forEach((h) => blob(E(h)));
    blob(body, F, L);
    if (sp.belly)
      ellipse(
        g,
        {
          cx: body.cx - body.rx * 0.45,
          cy: body.cy + body.ry * 0.2,
          rx: body.rx * 0.42,
          ry: body.ry * 0.6,
        },
        sp.belly,
      );
    blob(head, F, L);
    ears.front.forEach((fn) => fn());
    if (sp.muzzle) {
      const m: Ellipse = {
        cx: hx0 - hr * 0.38,
        cy: hy0 + hry * 0.4,
        rx: hr * 0.4,
        ry: hry * 0.32,
      };
      ellipse(
        g,
        m,
        ball(m, [WHITE, WHITE, light(F[2], 0.6), light(F[2], 0.4)]),
      );
    }
    r.fore.forEach((fo) => blob(E(fo), F, L));
    const put = (x: number, y: number, c: string): void => {
      if (inEllipse(head, x, y) && g.px[y]?.[x]) g.px[y]![x] = c;
    };
    face(put, {
      hx: Math.round(hx0),
      hy: Math.round(hy0 + 0.5),
      s: sp.size,
      sp,
      mood,
    });
  } else {
    ears.behind.forEach((fn) => fn());
    blob(head, F);
    ears.front.forEach((fn) => fn());
    blob({ ...body, cy: body.cy + 0.45 }, F, L);
    r.hind.forEach((h) => blob(E(h), F, L));
    tail();
  }
  return outline(g);
}

const cache = new Map<string, Grid>();

/**
 * 동물 그림 격자(40×40). 같은 (동물, 방향, 자세, 표정, 모자)는 한 번만 만든다.
 * 뒷대각은 얼굴이 없어 표정과 상관없이 같은 그림이다(D3).
 */
export function petGrid({
  animal,
  view = 'front',
  pose = 'stand',
  mood = 'idle',
  hat,
}: {
  animal: PetId;
  view?: PetView;
  pose?: PetPose;
  mood?: PestMood;
  hat?: Reward | undefined;
}): Grid {
  const face = view === 'back' ? 'idle' : mood;
  const hatId = hat?.kind === 'hat' ? hat.id : '';
  const key = `${animal}|${view}|${pose}|${face}|${hatId}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let g: Grid;
  if (hatId && hat) {
    g = cloneGrid(petGrid({ animal, view, pose, mood: face }));
    const worn = wornHatGrid(hat);
    const p = headPoint(animal, pose);
    stamp(g, worn, p.x - worn.w / 2, p.y - (worn.h - 1));
  } else {
    g = drawAnimal(animal, pose, view, face);
  }
  cache.set(key, g);
  return g;
}

function cloneGrid(g: Grid): Grid {
  return { w: g.w, h: g.h, px: g.px.map((row) => [...row]) };
}
