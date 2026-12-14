// 놀이터 마당 동물 움직임(설계 D34, D40, D41, D45, D46). 동물 네 마리를 requestAnimationFrame 하나로 움직이고,
// 프레임마다 React를 다시 그리지 않도록 구독(subscribe)으로 그리기 쪽에 넘긴다.
// 자리는 모두 이 hook이 정한다. 움직임 줄이기면 루프 없이 서 있는 자리(PR ③과 같은 자리)에만 둔다.
// 한 프레임에 동물들이 어떻게 움직이는지(비켜 가기, 쫓기, 제자리 동작 등)는 stepYard(yardMotion.ts, R17)가 정하고,
// 이 hook은 마당을 재고, 루프를 돌리고, 프레임을 넘긴다.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  standingPoint,
  yardBounds,
  type Area,
  type Bounds,
  type Box,
  type Point,
} from '../lib/pestMotion.ts';
import type { PetPose } from '../lib/pestAnimals.ts';
import type { RandomFn } from '../lib/random.ts';
import {
  crowdsSpot,
  redirectHome,
  startYardAnimal,
  stepYard,
  type YardAnimalState,
} from '../lib/yardMotion.ts';
import { useReducedMotion } from './useReducedMotion.ts';
import type { PetId } from '../types/settings.ts';

/** 마당에 서는 동물 하나. */
export type YardAnimalInput = {
  id: PetId;
  /** 좋아하는 물건이 없을 때 아래 줄 자리 번호. */
  slot: number;
  /** 그림 크기(px). */
  size: number;
  /** 좋아하는 물건이 놓인 칸(가장 앞 번호, D39), 없으면 undefined. */
  home: number | undefined;
  /** 고른 방해꾼(같은 높이면 앞에 그린다). */
  front: boolean;
};

/** 한 프레임의 동물 위치(마당 기준 px, 발밑)와 그리기에 필요한 값. */
export type YardFrame = {
  x: number;
  y: number;
  /** 걸음으로 뜬 높이(px). */
  hop: number;
  /** 바라보는 방향(라디안, 0 = 화면 쪽). */
  facing: number;
  /** 웅크린 정도(0~1, 설계 D50). */
  squash: number;
  /** 그림 자세(#51 설계 D9). 움직임 줄이기면 서 있기. */
  pose: PetPose;
  size: number;
  /** 겹칠 때 순서: 풀밭 아래쪽(가까운 쪽)일수록 크다(D45). */
  z: number;
};

export type YardMotion = {
  /** 그 동물의 프레임마다 불릴 함수를 등록한다. 돌려준 함수로 해제. 위치가 있으면 바로 한 번 불린다. */
  subscribe: (id: PetId, listener: (frame: YardFrame) => void) => () => void;
};

// 최대 한 프레임 시간(초). 잠깐 멈췄다 돌아와도 순간이동하지 않게.
const MAX_DT = 0.05;

/** 같은 높이면 고른 방해꾼이 앞(+1). */
function depthOrder(y: number, front: boolean): number {
  return Math.round(y) * 2 + (front ? 1 : 0);
}

function clampTo(point: Point, b: Bounds): Point {
  return {
    x: Math.min(b.right, Math.max(b.left, point.x)),
    y: Math.min(b.bottom, Math.max(b.top, point.y)),
  };
}

/**
 * 마당 동물 움직임 hook. yardRef는 마당, layerRef는 칸 목록(서 있는 자리와 풀밭 윗변을 잰다).
 * animals는 그릴 때마다 새로 만들어도 된다(좋아하는 칸이 바뀌면 그쪽으로 간다).
 */
export function useYardMotion({
  yardRef,
  layerRef,
  animals,
  random = Math.random,
}: {
  yardRef: { current: HTMLElement | null };
  layerRef: { current: HTMLElement | null };
  animals: readonly YardAnimalInput[];
  random?: RandomFn;
}): YardMotion {
  const animalsRef = useRef(animals);
  const randomRef = useRef(random);
  useEffect(() => {
    animalsRef.current = animals;
    randomRef.current = random;
  });
  const geometry = useRef<{ area: Area; layer: Box } | undefined>(undefined);
  const states = useRef(new Map<PetId, YardAnimalState>());
  /** 상태가 반영한 좋아하는 칸(바뀌었는지 알려고). */
  const homeCells = useRef(new Map<PetId, number | undefined>());
  const listeners = useRef(new Map<PetId, Set<(frame: YardFrame) => void>>());
  const reducedMotion = useReducedMotion();
  // 프레임·재기 함수가 읽는 값. 아래 전환 effect가 reducedMotion을 따라 바꾼다.
  const reduced = useRef(false);
  const [hidden, setHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden,
  );

  const boundsOf = useCallback(
    (animal: YardAnimalInput): Bounds | undefined => {
      const g = geometry.current;
      if (!g) return undefined;
      return yardBounds({
        area: g.area,
        size: animal.size,
        grassTop: g.layer.top,
      });
    },
    [],
  );

  /** 서 있는 자리. 움직일 때는 다니는 범위 안으로 당긴다(움직임 줄이기면 PR ③ 자리 그대로). */
  const standing = useCallback(
    (animal: YardAnimalInput, cell: number | undefined): Point | undefined => {
      const g = geometry.current;
      if (!g) return undefined;
      const point = standingPoint({
        layer: g.layer,
        cell,
        slot: animal.slot,
        size: animal.size,
      });
      if (reduced.current) return point;
      const b = boundsOf(animal);
      return b ? clampTo(point, b) : point;
    },
    [boundsOf],
  );

  /** 서 있는 자리에서 새로 시작하는 상태(처음, 움직임 줄이기 전환). */
  const fresh = useCallback(
    (animal: YardAnimalInput): YardAnimalState | undefined => {
      const point = standing(animal, animal.home);
      const bounds = boundsOf(animal);
      if (!point || !bounds) return undefined;
      return startYardAnimal({
        id: animal.id,
        size: animal.size,
        point,
        bounds,
        homeSpot:
          animal.home === undefined ? undefined : standing(animal, animal.home),
        random: randomRef.current,
      });
    },
    [standing, boundsOf],
  );

  const frameOf = useCallback(
    (animal: YardAnimalInput): YardFrame | undefined => {
      const s = states.current.get(animal.id);
      if (!s) return undefined;
      return {
        x: s.point.x,
        y: s.point.y,
        hop: s.hop,
        facing: s.facing,
        squash: s.squash,
        pose: reduced.current ? 'stand' : s.pose,
        size: animal.size,
        z: depthOrder(s.point.y, animal.front),
      };
    },
    [],
  );

  const emit = useCallback(() => {
    for (const animal of animalsRef.current) {
      const set = listeners.current.get(animal.id);
      if (!set?.size) continue;
      const f = frameOf(animal);
      if (!f) continue;
      for (const listener of set) listener(f);
    }
  }, [frameOf]);

  /** 좋아하는 칸이 바뀐 동물은 바로 그쪽으로(치웠으면 다시 돌아다니기). 움직임 줄이기면 자리만 옮긴다. */
  const syncHomes = useCallback(() => {
    if (!geometry.current) return;
    for (const animal of animalsRef.current) {
      const s = states.current.get(animal.id);
      if (!s) {
        // 처음에는 서 있는 자리에서 시작한다(움직임 줄이기 배치와 같은 자리, D41).
        const created = fresh(animal);
        if (created) states.current.set(animal.id, created);
        homeCells.current.set(animal.id, animal.home);
        continue;
      }
      if (homeCells.current.get(animal.id) === animal.home) continue;
      homeCells.current.set(animal.id, animal.home);
      s.homeSpot =
        animal.home === undefined ? undefined : standing(animal, animal.home);
      if (reduced.current) {
        s.point = standing(animal, animal.home) ?? s.point;
        s.hop = 0;
        s.pose = 'stand';
        continue;
      }
      redirectHome(s, randomRef.current);
    }
  }, [fresh, standing]);

  // 동작 줄이기 설정이 바뀌면(화면을 보는 도중에도) 바로 전환한다. 켜면 서 있는 자리에 멈추고,
  // 끄면 그 자리에서 처음처럼 다시 다닌다. 재기 effect보다 먼저 선언해 처음 값도 여기서 넣는다.
  useEffect(() => {
    if (reduced.current === reducedMotion) return;
    reduced.current = reducedMotion;
    for (const animal of animalsRef.current) {
      const s = states.current.get(animal.id);
      if (!s) continue;
      if (reducedMotion) {
        s.point = standing(animal, animal.home) ?? s.point;
        s.hop = 0;
        s.facing = 0;
        s.squash = 0;
        s.pose = 'stand';
        continue;
      }
      // 쫓기·자세 같은 하던 일은 버리고 서 있는 자리에서 새로 시작한다.
      const created = fresh(animal);
      if (created) states.current.set(animal.id, created);
    }
    emit();
  }, [reducedMotion, standing, fresh, emit]);

  // 마당과 칸 목록을 재고(크기 변경도), 위치·목표를 새 범위 안으로 당긴다.
  useEffect(() => {
    const yard = yardRef.current;
    if (!yard) return;
    const measure = (): void => {
      const rect = yard.getBoundingClientRect();
      const layerRect = layerRef.current?.getBoundingClientRect() ?? rect;
      geometry.current = {
        area: { width: rect.width, height: rect.height },
        layer: {
          left: layerRect.left - rect.left,
          top: layerRect.top - rect.top,
          width: layerRect.width,
          height: layerRect.height,
        },
      };
      for (const animal of animalsRef.current) {
        const s = states.current.get(animal.id);
        if (!s) continue;
        const cell = homeCells.current.get(animal.id);
        if (reduced.current) {
          s.point = standing(animal, cell) ?? s.point;
          continue;
        }
        const b = boundsOf(animal);
        if (!b) continue;
        s.bounds = b;
        s.point = clampTo(s.point, b);
        s.homeSpot = cell === undefined ? undefined : standing(animal, cell);
        const act = s.activity;
        if (act.kind === 'walk') {
          // 좋아하는 물건 쪽으로 가는 중이면 그 칸의 새 자리로, 아니면 목표를 범위 안으로.
          const to =
            s.leg.kind === 'home' && s.homeSpot
              ? s.homeSpot
              : clampTo(act.path.to, b);
          act.path = { ...act.path, from: s.point, to };
          act.best = Math.hypot(to.x - s.point.x, to.y - s.point.y);
          act.stuck = 0;
        } else if (
          act.kind === 'rest' &&
          s.leg.kind === 'home' &&
          s.homeSpot &&
          !crowdsSpot(s, s.homeSpot, [...states.current.values()])
        ) {
          // 머무는 중이면 새 자리로(그 자리에 다른 동물이 있으면 범위 안 지금 자리에 둔다, D48).
          s.point = s.homeSpot;
        }
      }
      syncHomes();
      emit();
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(yard);
    return () => observer.disconnect();
  }, [yardRef, layerRef, standing, boundsOf, syncHomes, emit]);

  // 좋아하는 칸이 바뀌면(놓기·옮기기·빼기) 바로 반영한다. 움직임 줄이기에서는 프레임이 없으니 여기서 그린다(O2).
  const homes = animals.map((a) => `${a.id}:${a.home ?? '-'}`).join(',');
  useEffect(() => {
    syncHomes();
    emit();
  }, [homes, syncHomes, emit]);

  // 다른 탭으로 가면 멈춘다(D34, D46). 풀이 화면 방해꾼(usePest)과 같은 방식.
  useEffect(() => {
    const onChange = (): void => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  const step = useCallback((dt: number): void => {
    const world: YardAnimalState[] = [];
    for (const animal of animalsRef.current) {
      const s = states.current.get(animal.id);
      if (s) world.push(s);
    }
    stepYard(world, dt, randomRef.current);
  }, []);

  // 프레임 루프. 숨긴 탭·움직임 줄이기에서는 돌리지 않는다.
  useEffect(() => {
    if (hidden || reducedMotion) return;
    let handle = 0;
    let last = performance.now();
    const loop = (now: number): void => {
      const dt = Math.min(MAX_DT, Math.max(0, (now - last) / 1000));
      last = now;
      step(dt);
      emit();
      handle = requestAnimationFrame(loop);
    };
    handle = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(handle);
  }, [hidden, reducedMotion, step, emit]);

  const subscribe = useCallback(
    (id: PetId, listener: (frame: YardFrame) => void) => {
      let set = listeners.current.get(id);
      if (!set) {
        set = new Set();
        listeners.current.set(id, set);
      }
      set.add(listener);
      const animal = animalsRef.current.find((a) => a.id === id);
      const f = animal && frameOf(animal);
      if (f) listener(f);
      return () => {
        set.delete(listener);
      };
    },
    [frameOf],
  );

  return useMemo(() => ({ subscribe }), [subscribe]);
}
