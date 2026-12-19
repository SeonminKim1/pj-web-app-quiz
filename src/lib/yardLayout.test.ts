import { describe, expect, it } from 'vitest';
import type { Point } from './pestMotion.ts';
import type { RandomFn } from './random.ts';
import {
  CELLS,
  CELL_BOX,
  EQUIPMENT,
  LINE_SPOTS,
  MIN_YARD_HEIGHT,
  SCENE,
  SHEET,
  SPARE_TILES,
  YARD_PET_SIZE,
  clampToFloor,
  depth,
  insidePoly,
  iso,
  obstacles,
  randomFloorPoint,
  sceneOffset,
  standingSpot,
  walkPolygon,
  type View,
} from './yardLayout.ts';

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

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** 낮은 폰, 기준 폰, 넓은 폰, 페이지 최대 폭(마당은 화면 폭 가득, 높이는 탭 막대 위까지). */
const VIEWS: View[] = [
  { width: 360, height: MIN_YARD_HEIGHT },
  { width: 360, height: 480 },
  { width: 360, height: 650 },
  { width: 412, height: 700 },
  { width: 480, height: 760 },
];

// Value: protects=칸 6개의 자리·번호·터치 영역(#52 Y1·Y2·Y12, AC1); fails_when=칸 순서가 바뀌거나(저장된 칸 번호의 물건이 다른 자리로) 버튼이 44px보다 작거나 겹치면; why_new=쿼터뷰 칸이 새로 생김; seam=none; no_claim=그림이 보기 좋은지
describe('칸(Y1·Y2·Y12)', () => {
  it('앞쪽 빈 자리 6곳, 번호는 뒤→앞·왼→오른', () => {
    expect(CELLS).toHaveLength(6);
    for (let i = 1; i < CELLS.length; i++) {
      const a = CELLS[i - 1]!.center;
      const b = CELLS[i]!.center;
      expect(b.y > a.y || (b.y === a.y && b.x > a.x)).toBe(true);
    }
    // 뒤쪽 3곳은 칸이 아니다.
    for (const spare of SPARE_TILES)
      expect(CELLS.some((c) => c.tile.join() === spare.join())).toBe(false);
  });

  it('버튼은 48 × 48, 서로 겹치지 않고, 놀이기구 자리와 떨어져 있다', () => {
    expect(CELL_BOX).toBeGreaterThanOrEqual(44);
    for (const [i, a] of CELLS.entries()) {
      expect(a.box.width).toBe(48);
      expect(a.box.height).toBe(48);
      // 마름모(48 × 24)의 아래 꼭짓점이 버튼 아래에 닿는다.
      expect(a.box.top + a.box.height).toBe(a.center.y + SCENE.halfH * 2);
      for (const b of CELLS.slice(i + 1)) {
        const apart =
          a.box.left + a.box.width <= b.box.left ||
          b.box.left + b.box.width <= a.box.left ||
          a.box.top + a.box.height <= b.box.top ||
          b.box.top + b.box.height <= a.box.top;
        expect(apart).toBe(true);
      }
      for (const e of EQUIPMENT)
        expect(distance(a.center, e.foot)).toBeGreaterThan(e.radius + 24);
    }
  });
});

// Value: protects=어느 폰에서나 칸 6개와 놀이기구가 닫힌 시트 위에 다 보인다(#52 Y13·AC2); fails_when=자르는 방향이 바뀌거나(앞쪽 칸이 시트 아래로) 장면이 정수 px가 아니면(픽셀 흐림); why_new=장면 맞추기가 새로 생김; seam=none; no_claim=실제 기기 주소창 높이
describe('sceneOffset(Y13)', () => {
  it('가로는 가운데, 충분히 높으면 위에 붙인다', () => {
    expect(sceneOffset({ width: 360, height: 650 })).toEqual({ x: -60, y: 0 });
    expect(sceneOffset({ width: 480, height: 760 })).toEqual({ x: 0, y: 0 });
  });

  it.each(VIEWS)(
    '$width × $height: 칸·놀이기구가 시트 위에 다 보이고 정수 px',
    (view) => {
      const off = sceneOffset(view);
      expect(Number.isInteger(off.x) && Number.isInteger(off.y)).toBe(true);
      const visibleBottom = view.height - SHEET.closed;
      for (const { box } of CELLS) {
        expect(box.left + off.x).toBeGreaterThanOrEqual(0);
        expect(box.left + box.width + off.x).toBeLessThanOrEqual(view.width);
        expect(box.top + off.y).toBeGreaterThanOrEqual(0);
        expect(box.top + box.height + off.y).toBeLessThanOrEqual(visibleBottom);
      }
      for (const e of EQUIPMENT) {
        expect(e.foot.y + off.y).toBeLessThanOrEqual(visibleBottom);
        expect(e.foot.y - 48 + off.y).toBeGreaterThanOrEqual(0);
      }
    },
  );
});

// Value: protects=동물이 바닥 밖·울타리 밖·시트 아래로 나가지 않고 놀이기구를 비켜 간다(#52 Y16, AC4); fails_when=다각형 자르기·고르기·당기기가 틀리면; why_new=직사각형 범위가 다각형으로 바뀜; seam=none; no_claim=걷는 모양(yardMotion 테스트)
describe('다니는 바닥(Y16)', () => {
  it.each(VIEWS)(
    '$width × $height: 다각형은 바닥 마름모·화면·시트 위 안',
    (view) => {
      const poly = walkPolygon(view, YARD_PET_SIZE);
      expect(poly.length).toBeGreaterThanOrEqual(3);
      const off = sceneOffset(view);
      const diamond = [
        iso(0, 0),
        iso(SCENE.cols, 0),
        iso(SCENE.cols, SCENE.rows),
        iso(0, SCENE.rows),
      ];
      for (const p of poly) {
        expect(insidePoly(p, diamond)).toBe(true);
        expect(p.x + off.x).toBeGreaterThanOrEqual(YARD_PET_SIZE / 2 - 0.01);
        expect(p.x + off.x).toBeLessThanOrEqual(
          view.width - YARD_PET_SIZE / 2 + 0.01,
        );
        expect(p.y + off.y).toBeLessThanOrEqual(view.height - SHEET.closed);
        expect(p.y + off.y - YARD_PET_SIZE).toBeGreaterThanOrEqual(0);
      }
    },
  );

  it('고른 지점은 모두 바닥 안, 놀이기구·큰 물건 밖', () => {
    const floor = {
      poly: walkPolygon({ width: 360, height: 650 }, YARD_PET_SIZE),
      obstacles: obstacles([4]),
    };
    const random = seeded(7);
    for (let i = 0; i < 2000; i++) {
      const p = randomFloorPoint(floor, random);
      expect(insidePoly(p, floor.poly)).toBe(true);
      for (const o of floor.obstacles)
        expect(distance(p, o.center)).toBeGreaterThanOrEqual(o.radius);
    }
  });

  it.each([
    { width: 360, height: MIN_YARD_HEIGHT },
    { width: 360, height: 450 },
  ])(
    '$width × $height 낮은 화면, 앞 두 칸에 큰 물건: 고른 지점이 바닥 가장자리에 밀려 물건 안으로 돌아가지 않는다',
    (view) => {
      const floor = {
        poly: walkPolygon(view, YARD_PET_SIZE),
        obstacles: obstacles([4, 5]),
      };
      const random = seeded(11);
      for (let i = 0; i < 3000; i++) {
        const p = randomFloorPoint(floor, random);
        expect(insidePoly(p, floor.poly, 1e-6)).toBe(true);
        for (const o of floor.obstacles)
          expect(distance(p, o.center)).toBeGreaterThanOrEqual(o.radius);
      }
    },
  );

  it('밖의 점은 가장 가까운 가장자리로 당기고, 안의 점은 그대로', () => {
    const floor = {
      poly: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 50 },
        { x: 0, y: 50 },
      ],
      obstacles: [],
    };
    expect(clampToFloor({ x: 40, y: 20 }, floor)).toEqual({ x: 40, y: 20 });
    expect(clampToFloor({ x: 140, y: 20 }, floor)).toEqual({ x: 100, y: 20 });
    expect(clampToFloor({ x: -5, y: -5 }, floor)).toEqual({ x: 0, y: 0 });
  });

  it('큰 물건이 놓인 칸만 장애물이 된다', () => {
    expect(obstacles([])).toHaveLength(EQUIPMENT.length);
    const withBig = obstacles([2, 5]);
    expect(withBig).toHaveLength(EQUIPMENT.length + 2);
    expect(withBig.at(-1)!.center).toEqual(CELLS[5]!.center);
  });
});

// Value: protects=움직임 줄이기 자리가 보이는 바닥 위, 놀이기구 밖이고 고른 방해꾼이 맨 앞(#52 Y18); fails_when=자리가 시트 아래·놀이기구 안으로 가거나 줄 순서가 바뀌면; why_new=아래 줄 자리가 모래밭 앞 줄로 바뀜; seam=none; no_claim=그림이 겹쳐 보이는 모양
describe('서 있는 자리(Y18)', () => {
  it.each(VIEWS)(
    '$width × $height: 줄 자리와 물건 옆 자리가 다니는 바닥 안',
    (view) => {
      const poly = walkPolygon(view, YARD_PET_SIZE);
      for (let slot = 0; slot < 4; slot++)
        expect(insidePoly(standingSpot(undefined, slot), poly, 1)).toBe(true);
      for (let cell = 0; cell < CELLS.length; cell++)
        expect(insidePoly(standingSpot(cell, 0), poly, 1)).toBe(true);
    },
  );

  it('줄 자리는 놀이기구 밖이고 서로 떨어져 있으며 마지막 자리가 가장 앞', () => {
    for (const [i, p] of LINE_SPOTS.entries()) {
      for (const e of EQUIPMENT)
        expect(distance(p, e.foot)).toBeGreaterThanOrEqual(e.radius);
      for (const q of LINE_SPOTS.slice(i + 1))
        expect(distance(p, q)).toBeGreaterThanOrEqual(YARD_PET_SIZE);
    }
    const ys = LINE_SPOTS.map((p) => p.y);
    expect(Math.max(...ys)).toBe(ys[3]);
  });

  it('물건 옆 자리끼리는 동물 하나 이상 떨어져 있다(맞닿은 앞 두 칸도)', () => {
    for (let a = 0; a < CELLS.length; a++)
      for (let b = a + 1; b < CELLS.length; b++)
        expect(
          distance(standingSpot(a, 0), standingSpot(b, 0)),
        ).toBeGreaterThanOrEqual(YARD_PET_SIZE);
  });

  it('물건 옆 자리는 다른 큰 물건 칸과 겹치지 않는다', () => {
    const all = obstacles([0, 1, 2, 3, 4, 5]);
    for (let cell = 0; cell < CELLS.length; cell++) {
      const p = standingSpot(cell, 0);
      for (const o of all)
        expect(distance(p, o.center)).toBeGreaterThanOrEqual(o.radius);
    }
  });
});

// Value: protects=발밑이 아래일수록 앞, 같으면 고른 방해꾼이 앞(D45, #52 Y17); fails_when=순서 식이 바뀌면; why_new=물건·놀이기구도 같은 순서로 겹침; seam=none; no_claim=none beyond protects
it('겹침 순서: 발밑이 아래일수록 앞, 같은 높이면 고른 방해꾼', () => {
  expect(depth(300)).toBeLessThan(depth(301));
  expect(depth(300, true)).toBeGreaterThan(depth(300));
  expect(depth(300, true)).toBeLessThan(depth(301));
});
