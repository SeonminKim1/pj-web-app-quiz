// 움직이는 동물 그림의 프레임 고르기(PixelPetFrames와 그것을 움직이는 PestLayer·YardScene이 같이 쓴다).
import type { PetPose } from '../pestAnimals.ts';
import type { PetView } from './pets.ts';

/** 프레임 이름(방향-자세). */
export function frameKey(view: PetView, pose: PetPose): string {
  return `${view}-${pose}`;
}

/** 프레임 묶음(PixelPetFrames를 품은 요소)에서 그 프레임만 보인다. 없는 자세면 서 있기. */
export function showFrame(
  root: HTMLElement,
  view: PetView,
  pose: PetPose,
): void {
  let key = frameKey(view, pose);
  if (!root.querySelector(`[data-frame="${key}"]`))
    key = frameKey(view, 'stand');
  for (const frame of root.querySelectorAll<SVGElement>('[data-frame]')) {
    frame.style.display = frame.dataset.frame === key ? '' : 'none';
  }
}

/** 가는 방향(라디안, 0 = 화면 쪽)으로 앞대각·뒷대각을 고른다: 화면 위쪽으로 가면 등이 보인다. */
export function viewOf(facing: number): PetView {
  return Math.cos(facing) < -0.3 ? 'back' : 'front';
}
