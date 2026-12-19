// 놀이터 마당(#52 쿼터뷰, 설계 Y1–Y3·Y8·Y12·Y13·Y16–Y19, D33): 1배 장면(480 × 652) 하나를 마당 안에 둔다.
// 배경은 빌드 때 구운 PNG, 그 위에 놀이기구·칸 물건·동물을 발밑 순서로 겹치고(Y17), 칸 버튼·빈 칸 무늬·놓기 표시는
// 늘 맨 위에 둔다. 장면 자리·칸·놀이기구 자리는 모두 yardLayout.ts가 정한다(가로 가운데, 낮으면 하늘부터 자름).
// 동물은 useYardMotion이 움직인다(D34, D40): 좋아하는 물건 옆(여러 개면 칸 번호가 가장 작은 곳, D39)에
// 머물다 돌아다니고 돌아온다. 움직임 줄이기면 그 자리(없으면 모래밭 앞 줄, Y18)에 서 있다. 동물은 누를 수 없다(장식).
// 놓기 모드(D17): 위에 "어느 칸에 놓을까요?" + 취소, 빈 칸은 "+", 찬 칸은 "바꾸기".
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import ground from '../assets/yard/ground.png';
import meadow from '../assets/yard/meadow.png';
import {
  useYardMotion,
  type YardAnimalInput,
  type YardMotion,
} from '../hooks/useYardMotion.ts';
import { PEST_ANIMALS } from '../lib/pestAnimals.ts';
import { facingSide } from '../lib/pestMotion.ts';
import { YARD_CELLS } from '../lib/progress.ts';
import { likedBy, type Reward } from '../lib/rewards.ts';
import { showFrame, viewOf } from '../lib/pixel/frames.ts';
import { equipmentArt } from '../lib/pixel/yardArt.ts';
import {
  CELLS,
  EQUIPMENT,
  SCENE,
  YARD_PET_SIZE,
  depth,
  sceneOffset,
  type View,
} from '../lib/yardLayout.ts';
import type { PetId } from '../types/settings.ts';
import { PixelPetFrames } from './PixelPet.tsx';
import { PixelSvg } from './PixelSvg.tsx';
import { RewardArt } from './RewardArt.tsx';
import styles from './YardScene.module.css';

type YardSceneProps = {
  /** 칸마다 놓인 물건(길이 6, 빈칸은 undefined). */
  items: readonly (Reward | undefined)[];
  /** 고른 방해꾼(맨 앞에 선다). */
  pet: PetId;
  /** 동물마다 쓰고 있는 모자. */
  hatOf: (pet: PetId) => Reward | undefined;
  /** 놓는 중인 물건(놓기 모드), 아니면 undefined. */
  placing: Reward | undefined;
  onCell: (cell: number) => void;
  onCancelPlacing: () => void;
};

/** 동물이 머무는 칸: 좋아하는 물건이 놓인 가장 앞 번호 칸, 없으면 undefined(모래밭 앞 줄의 차례 자리). */
function standingCell(
  items: readonly (Reward | undefined)[],
  pet: PetId,
): number | undefined {
  const cell = items.findIndex((item) => item && likedBy(item) === pet);
  return cell >= 0 ? cell : undefined;
}

/** 마당 크기(px). 바뀔 때마다 다시 잰다. */
function useViewSize(ref: { current: HTMLElement | null }): View {
  const [view, setView] = useState<View>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (): void => {
      const rect = el.getBoundingClientRect();
      setView((old) =>
        old.width === rect.width && old.height === rect.height
          ? old
          : { width: rect.width, height: rect.height },
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return view;
}

/** 물건 그림 크기(px): 작은 물건 24, 큰 물건 48(그림 칸의 1배, #51 D1). */
const artSize = (item: Reward): number => (item.kind === 'big' ? 48 : 24);

export function YardScene({
  items,
  pet,
  hatOf,
  placing,
  onCell,
  onCancelPlacing,
}: YardSceneProps): ReactElement {
  const yardRef = useRef<HTMLElement>(null);
  const view = useViewSize(yardRef);
  const offset = sceneOffset(view);
  // 고른 방해꾼은 모래밭 앞 줄 맨 끝(맨 앞) 자리.
  const animals: YardAnimalInput[] = [...PEST_ANIMALS]
    .sort((a, b) => (a.id === pet ? 1 : b.id === pet ? -1 : 0))
    .map((animal, slot) => ({
      id: animal.id,
      slot,
      size: YARD_PET_SIZE,
      home: standingCell(items, animal.id),
      front: animal.id === pet,
    }));
  const bigCells = items.flatMap((item, cell) =>
    item?.kind === 'big' ? [cell] : [],
  );
  const motion = useYardMotion({ yardRef, animals, bigCells });
  // 놓기를 누른 버튼은 닫힌 시트(inert) 안으로 들어가 포커스가 사라진다.
  // 그때는 첫 빈 칸(없으면 칸 1)으로 옮겨 키보드로 바로 고르게 한다(Y14).
  const cellsRef = useRef<HTMLOListElement>(null);
  // 놓기 모드에서 다른 물건으로 바꿔 골라도(시트가 다시 닫힘) 같은 일을 하도록 물건 id에 건다.
  const placingId = placing?.id;
  useEffect(() => {
    if (placingId === undefined) return;
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest('[inert]')) {
      return;
    }
    const cells = cellsRef.current?.querySelectorAll('button');
    const empty = [...(cells ?? [])].find(
      (cell) => cell.dataset.filled === 'false',
    );
    (empty ?? cells?.[0])?.focus();
  }, [placingId]);
  return (
    <section
      ref={yardRef}
      className={styles.yard}
      aria-label="놀이터 마당"
      data-placing={placing !== undefined}
      // 장면보다 긴 화면: 배경 그림 아래를 같은 풀밭 무늬로 잇는다(타일 원점 = 장면 원점).
      style={{
        backgroundImage: `url(${meadow})`,
        backgroundPosition: `${offset.x}px ${offset.y}px`,
      }}
    >
      <div
        className={styles.scene}
        style={{
          width: SCENE.width,
          height: SCENE.height,
          transform: `translate(${offset.x}px, ${offset.y}px)`,
        }}
      >
        <img
          className={styles.ground}
          src={ground}
          alt=""
          width={SCENE.width}
          height={SCENE.height}
          draggable={false}
        />
        <div className={styles.things} aria-hidden="true">
          {EQUIPMENT.map((equipment) => {
            const art = equipmentArt(equipment.kind);
            return (
              <span
                key={equipment.kind}
                className={styles.thing}
                data-equipment={equipment.kind}
                style={{
                  left: equipment.foot.x - art.footX,
                  top: equipment.foot.y - art.footY,
                  zIndex: depth(equipment.foot.y),
                }}
              >
                <PixelSvg grid={art.grid} size={art.grid.w} />
              </span>
            );
          })}
          {CELLS.map((cell, index) => {
            const item = items[index];
            if (!item) return null;
            const size = artSize(item);
            return (
              <span
                key={index}
                className={styles.thing}
                data-cell-art={index}
                style={{
                  left: cell.center.x - size / 2,
                  top: cell.center.y + 4 - size,
                  zIndex: depth(cell.center.y),
                }}
              >
                <RewardArt reward={item} size={size} />
              </span>
            );
          })}
          {animals.map((animal) => (
            <YardAnimal
              key={animal.id}
              animal={animal}
              motion={motion}
              hat={hatOf(animal.id)}
            />
          ))}
        </div>
        <ol ref={cellsRef} className={styles.cells}>
          {Array.from({ length: YARD_CELLS }, (_, index) => {
            const item = items[index];
            const box = CELLS[index]!.box;
            const label = item
              ? `칸 ${index + 1}, ${item.name}`
              : `칸 ${index + 1}, 비어 있음`;
            return (
              <li
                key={index}
                className={styles.cellItem}
                style={{
                  left: box.left,
                  top: box.top,
                  width: box.width,
                  height: box.height,
                }}
              >
                <button
                  type="button"
                  className={styles.cell}
                  data-filled={item !== undefined}
                  aria-label={placing ? `${label}, 여기에 놓기` : label}
                  onClick={() => onCell(index)}
                >
                  <svg
                    className={styles.tile}
                    viewBox="0 0 48 24"
                    width={48}
                    height={24}
                    aria-hidden="true"
                    focusable="false"
                  >
                    <polygon points="24,1 47,12 24,23 1,12" />
                  </svg>
                  {placing &&
                    (item ? (
                      <span className={styles.swap} aria-hidden="true">
                        바꾸기
                      </span>
                    ) : (
                      <span className={styles.plus} aria-hidden="true">
                        +
                      </span>
                    ))}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      {placing && (
        <div className={styles.banner} role="status">
          어느 칸에 놓을까요?
          <button
            type="button"
            className={styles.cancel}
            onClick={onCancelPlacing}
          >
            취소
          </button>
        </div>
      )}
    </section>
  );
}

/** 마당 동물 하나. 위치·겹침 순서·몸 모양은 프레임마다 style로만 바꾼다(리렌더 없음). */
function YardAnimal({
  animal,
  motion,
  hat,
}: {
  animal: YardAnimalInput;
  motion: YardMotion;
  hat: Reward | undefined;
}): ReactElement {
  const outerRef = useRef<HTMLSpanElement>(null);
  const figureRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let flip = 1;
    return motion.subscribe(animal.id, (frame) => {
      const outer = outerRef.current;
      if (outer) {
        outer.style.transform = `translate(${frame.x - frame.size / 2}px, ${frame.y - frame.size - frame.hop}px)`;
        outer.style.zIndex = String(frame.z);
        outer.style.visibility = 'visible';
      }
      const figure = figureRef.current;
      if (figure) {
        // 그림은 왼쪽을 본다: 오른쪽으로 갈 때 뒤집는다. 몸 모양은 자세 프레임이 맡는다(#51 D9).
        flip = facingSide({ facing: frame.facing, flip });
        figure.style.transform = `scaleX(${-flip})`;
        showFrame(figure, viewOf(frame.facing), frame.pose);
      }
    });
  }, [motion, animal.id]);
  return (
    <span
      ref={outerRef}
      className={styles.animal}
      data-by-item={animal.home !== undefined}
      data-front={animal.front}
    >
      <span ref={figureRef} className={styles.figure}>
        <PixelPetFrames
          animal={animal.id}
          hat={hat}
          mood={animal.front ? 'smug' : 'idle'}
          size={animal.size}
        />
      </span>
    </span>
  );
}
