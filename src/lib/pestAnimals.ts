// 방해꾼 동물 설정. 화면 코드는 동물 id로 분기하지 않고 이 값을 읽는다.
// 생김새는 src/lib/pixel/pets.ts(픽셀 그림)가 동물별로 그린다.
import type { PetId } from '../types/settings.ts';
import { randomIntBetween, type RandomFn } from './random.ts';

/** 그림 자세(설계 D9): 서 있기, 깡충 4장(웅크림 → 뻗음 → 공중 → 착지), 걷기 2장. */
export type PetPose =
  'stand' | 'crouch' | 'stretch' | 'air' | 'land' | 'walkA' | 'walkB';

/** 깡충 한 번의 자세 순서. */
export const HOP_POSES = ['crouch', 'stretch', 'air', 'land'] as const;
const WALK_POSES = ['walkA', 'walkB'] as const;

/**
 * 걷는 모양(D9): 깡충(자세마다 몸이 뜨는 높이, 그림 칸 단위 정수) 또는 걷기(다리 프레임만, 뜨지 않음).
 * frameMs는 한 자세의 길이.
 */
export type PetGait =
  | {
      kind: 'hop';
      frameMs: number;
      lift: readonly [number, number, number, number];
    }
  | { kind: 'walk'; frameMs: number };

/** 동물 하나의 설정. */
export type PestAnimal = {
  id: PetId;
  /** 화면에 보일 이름. */
  label: string;
  /** 가지고 노는 물건 이름. */
  toy: string;
  /** 설정 화면의 성격 설명. */
  description: string;
  gait: PetGait;
  /** 돌아다니는 빠르기(px/초). */
  speed: number;
  /** 다음 가리기까지의 간격(ms). */
  coverDelay: { min: number; max: number };
};

/** 고를 수 있는 동물(설정 화면에 이 순서로). */
export const PEST_ANIMALS: readonly PestAnimal[] = [
  {
    id: 'rabbit',
    label: '토끼',
    toy: '당근',
    description: '깡충깡충 뛰어다녀요',
    gait: { kind: 'hop', frameMs: 100, lift: [0, 3, 7, 1] },
    speed: 90,
    coverDelay: { min: 15_000, max: 30_000 },
  },
  {
    id: 'dog',
    label: '강아지',
    toy: '뼈다귀',
    description: '얌전히 걸어 다녀요 · 덜 자주 가려요',
    gait: { kind: 'walk', frameMs: 160 },
    speed: 50,
    coverDelay: { min: 30_000, max: 50_000 },
  },
  {
    id: 'cat',
    label: '고양이',
    toy: '털실 공',
    description: '살금살금 다녀요',
    gait: { kind: 'walk', frameMs: 220 },
    speed: 65,
    coverDelay: { min: 20_000, max: 40_000 },
  },
  {
    id: 'squirrel',
    label: '다람쥐',
    toy: '도토리',
    description: '쪼르르 재빨라요',
    gait: { kind: 'hop', frameMs: 60, lift: [0, 2, 5, 1] },
    speed: 130,
    coverDelay: { min: 12_000, max: 25_000 },
  },
];

/** 걸음으로 뜨는 높이의 최댓값(그림 칸). 화면 px는 그림 배율을 곱한다(몸이 영역 위로 잘리지 않게). */
export const MAX_GAIT_LIFT = Math.max(
  ...PEST_ANIMALS.map((animal) =>
    animal.gait.kind === 'hop' ? Math.max(...animal.gait.lift) : 0,
  ),
);

/** 값이 고를 수 있는 동물 id인지 확인한다. */
export function isPetId(value: unknown): value is PetId {
  return PEST_ANIMALS.some((animal) => animal.id === value);
}

/** 동물 id로 설정을 찾는다. */
export function getPestAnimal(id: PetId): PestAnimal {
  const found = PEST_ANIMALS.find((animal) => animal.id === id);
  // PetId와 PEST_ANIMALS가 어긋났을 때만 온다(테스트로 막는다).
  if (!found) throw new Error(`알 수 없는 방해꾼 동물: ${id}`);
  return found;
}

/** 움직인 시간(초)의 자세와 뜬 높이(그림 칸, 0 이상 정수). 시간 0은 첫 자세. */
export function gaitFrame({
  gait,
  seconds,
}: {
  gait: PetGait;
  seconds: number;
}): { pose: PetPose; lift: number } {
  const index = Math.max(0, Math.floor((seconds * 1000) / gait.frameMs));
  if (gait.kind === 'walk') return { pose: WALK_POSES[index % 2]!, lift: 0 };
  const i = index % HOP_POSES.length;
  return { pose: HOP_POSES[i]!, lift: gait.lift[i]! };
}

/** 폴짝에서 땅에 웅크리는 앞 몫과 내려앉은 뒤 몫(0~1 진행). */
const HOP_CROUCH = 0.2;
const HOP_LANDED = 0.9;

/**
 * 한 번 폴짝(0~1 진행)의 자세와 높이(그림 칸): 웅크림(땅) → 뻗음 → 공중 → 착지(거의 땅) → 땅.
 * 높이는 뜬 구간에서만 오르내리고, 자세는 그 높이에 맞춘다(gaitFrame처럼 웅크림은 땅에서).
 */
export function hopFrame({ t, height }: { t: number; height: number }): {
  pose: PetPose;
  lift: number;
} {
  const u = Math.min(1, Math.max(0, t));
  if (u < HOP_CROUCH) return { pose: 'crouch', lift: 0 };
  if (u >= HOP_LANDED) return { pose: 'land', lift: 0 };
  const v = (u - HOP_CROUCH) / (HOP_LANDED - HOP_CROUCH);
  const lift = Math.round(Math.sin(Math.PI * v) * height);
  const pose: PetPose = v < 0.35 ? 'stretch' : v < 0.85 ? 'air' : 'land';
  return { pose, lift };
}

/** 그 동물의 다음 가리기까지 간격(ms, 간격 범위 안 무작위). */
export function nextCoverDelayFor({
  animal,
  random,
}: {
  animal: PestAnimal;
  random: RandomFn;
}): number {
  const { min, max } = animal.coverDelay;
  return randomIntBetween({ min, max, random });
}

/** 동물별 간식 이름(간식 주기 버튼·문구). */
export const TREAT_NAME: Record<PetId, string> = {
  rabbit: '당근',
  dog: '뼈다귀',
  cat: '생선',
  squirrel: '도토리',
};
