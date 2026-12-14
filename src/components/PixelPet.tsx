// 앱 화면의 동물 그림(픽셀, 설계 D1·D3·D10). 앱 아이콘·공유 카드는 SVG IconPet을 쓴다.
// 크기: 몸 전체는 40칸 그림의 1배(40px)·2배(80px), 머리만은 24칸 영역 1배(24px).
import type { ReactElement } from 'react';
import type { PestMood } from '../lib/pest.ts';
import { getPestAnimal, HOP_POSES, type PetPose } from '../lib/pestAnimals.ts';
import { frameKey } from '../lib/pixel/frames.ts';
import {
  HEAD_CROP_CELLS,
  headCrop,
  petGrid,
  type PetView,
} from '../lib/pixel/pets.ts';
import type { Reward } from '../lib/rewards.ts';
import type { PetId } from '../types/settings.ts';
import { PixelSvg } from './PixelSvg.tsx';

type PetArtProps = {
  animal: PetId;
  mood?: PestMood;
  /** 쓰고 있는 모자. 내 동물 그림에만 넘긴다. */
  hat?: Reward | undefined;
};

/** 멈춘 동물 그림 하나(서 있기 앞대각이 기본). */
export function PixelPet({
  animal,
  mood = 'idle',
  hat,
  headOnly = false,
  size = headOnly ? HEAD_CROP_CELLS : 80,
  view = 'front',
  pose = 'stand',
}: PetArtProps & {
  /** 머리만(24칸 영역). */
  headOnly?: boolean;
  size?: number;
  view?: PetView;
  pose?: PetPose;
}): ReactElement {
  const grid = petGrid({ animal, view, pose, mood, hat });
  const crop = headOnly
    ? { ...headCrop(animal, hat), cells: HEAD_CROP_CELLS }
    : undefined;
  return (
    <PixelSvg
      grid={grid}
      size={size}
      crop={crop}
      data-animal={animal}
      data-mood={mood}
      data-hat={hat?.kind === 'hat' ? hat.id : undefined}
    />
  );
}

/** 그 동물이 쓰는 자세(서 있기 + 걸음 자세). 마당의 제자리 폴짝·웅크리기 때문에 깡충 자세는 모두 가진다. */
function posesOf(animal: PetId): readonly PetPose[] {
  const gait = getPestAnimal(animal).gait;
  return gait.kind === 'hop'
    ? ['stand', ...HOP_POSES]
    : ['stand', 'walkA', 'walkB', ...HOP_POSES];
}

/**
 * 움직이는 동물: 쓰는 자세를 모두 그려 두고 하나만 보인다(프레임마다 다시 그리지 않게).
 * 보일 프레임은 showFrame으로 바꾼다. 처음에는 서 있기 앞대각.
 */
export function PixelPetFrames({
  animal,
  mood = 'idle',
  hat,
  size,
}: PetArtProps & { size: number }): ReactElement {
  const frames = (['front', 'back'] as const).flatMap((view) =>
    posesOf(animal).map((pose) => ({ view, pose })),
  );
  return (
    <span data-frames="" style={{ display: 'block', lineHeight: 0 }}>
      {frames.map(({ view, pose }) => {
        const key = frameKey(view, pose);
        return (
          <PixelSvg
            key={key}
            grid={petGrid({ animal, view, pose, mood, hat })}
            size={size}
            data-frame={key}
            data-animal={animal}
            data-mood={mood}
            data-hat={hat?.kind === 'hat' ? hat.id : undefined}
            style={key === 'front-stand' ? undefined : { display: 'none' }}
          />
        );
      })}
    </span>
  );
}
