import { useEffect, useState, type ReactElement } from 'react';
import type { Reward } from '../lib/rewards.ts';
import { josa } from '../lib/shareLink.ts';
import type { PetId } from '../types/settings.ts';
import { PixelPet } from './PixelPet.tsx';
import { RewardArt } from './RewardArt.tsx';
import styles from './StageResult.module.css';

type StageResultProps = {
  /** 이번에 맞힌 수 / 이번에 나온 문제 수. */
  correctCount: number;
  played: number;
  goldEarned: number;
  /** 스테이지 전체 진행(저장된 진행 기준). */
  solvedCount: number;
  total: number;
  completed: boolean;
  hasNext: boolean;
  /** 이번에 새로 받은 보상(설계 D6). */
  newReward?: Reward | undefined;
  /** 이번에 새로 오른 칭호. */
  newTitle?: string | undefined;
  /** 보상이 붙은 스티커첩 칸 이름("3번", "연애"). */
  stickerSpot?: string;
  /** 새 보상이 모자면 방금 같이 푼 방해꾼에게 씌우는 버튼(설계 D28·D32). */
  wear?: HatWear | undefined;
  /** 새 보상이 놀이터 물건이면 놀이터에서 바로 놓으러 가기(설계 D6, F7). */
  onPlace?: (() => void) | undefined;
  onList: () => void;
  onNext: () => void;
};

/** 결과 카드의 "씌우기": 누가 쓰는지, 지금 쓰고 있는지, 누를 때. */
export type HatWear = {
  animal: PetId;
  /** 동물 이름("토끼"). */
  animalName: string;
  wearing: boolean;
  onToggle: () => void;
};

const KIND_LABEL: Record<Reward['kind'], string> = {
  hat: '모자',
  item: '놀이터 물건',
  big: '놀이터 큰 물건',
};

/** 스테이지 결과. 새 보상이 있으면 제목 바로 아래에 보상 카드를 먼저 보인다(설계 D6·D7). */
export function StageResult({
  correctCount,
  played,
  goldEarned,
  solvedCount,
  total,
  completed,
  hasNext,
  newReward,
  newTitle,
  stickerSpot = '',
  wear,
  onPlace,
  onList,
  onNext,
}: StageResultProps): ReactElement {
  // 읽어 주기 칸은 비운 채 먼저 그리고 다음 차례에 글을 넣는다. 처음부터 글이 든 상태 칸은 화면 읽기 프로그램이 읽지 않는다.
  const [announce, setAnnounce] = useState('');
  useEffect(() => {
    if (!newReward) return;
    const timer = setTimeout(() => setAnnounce(`새 보상 ${newReward.name}`), 0);
    return () => clearTimeout(timer);
  }, [newReward]);
  return (
    <section
      aria-label="스테이지 결과"
      className={styles.result}
      data-completed={completed}
    >
      <h2>{completed ? '스테이지 완료!' : '스테이지 결과'}</h2>
      <p className={styles.srOnly} role="status">
        {announce}
      </p>
      {newReward && (
        <div className={styles.reward}>
          <span className={styles.rewardLabel}>새 보상!</span>
          <span
            className={styles.rewardArt}
            data-big={newReward.kind === 'big'}
            aria-hidden="true"
          >
            {newReward.kind === 'big' && (
              <span className={styles.sparkles}>
                <span />
                <span />
                <span />
                <span />
              </span>
            )}
            {wear?.wearing ? (
              <PixelPet
                animal={wear.animal}
                hat={newReward}
                mood="smug"
                size={80}
              />
            ) : (
              <RewardArt reward={newReward} size={96} />
            )}
          </span>
          <span className={styles.rewardName}>{newReward.name}</span>
          <span className={styles.rewardKind}>
            {KIND_LABEL[newReward.kind]}
          </span>
          <span className={styles.rewardNote}>
            스티커첩 {stickerSpot} 칸에 붙었어요
          </span>
          {onPlace && newReward.kind !== 'hat' && (
            <button type="button" className={styles.wear} onClick={onPlace}>
              놀이터에 놓기
            </button>
          )}
          {wear && newReward.kind === 'hat' && (
            <>
              {/* 이름은 그대로 두고 눌림 상태로 알린다(다시 누르면 전에 쓰던 모자로, 설계 D32). */}
              <button
                type="button"
                className={styles.wear}
                aria-pressed={wear.wearing}
                onClick={wear.onToggle}
              >
                씌우기
              </button>
              {wear.wearing && (
                <span className={styles.rewardNote}>
                  {josa(wear.animalName, '이', '가')} 쓰고 있어요
                </span>
              )}
            </>
          )}
        </div>
      )}
      {newTitle && (
        <p className={styles.title}>
          새 칭호: <strong>{newTitle}</strong>
        </p>
      )}
      {/* 성적은 보이는 한 줄 + 넘긴 문제가 있을 때만 한 줄 더(설계 결정 5). 화면 읽기는 온전한 문장을 숨은 글자로 읽는다. */}
      <div className={styles.body}>
        <p className={styles.srOnly}>
          이번에 {played}문제 중 {correctCount}문제를 맞혔어요. 얻은 골드{' '}
          {goldEarned}. 스테이지 진행 {solvedCount}/{total}.
        </p>
        <p className={styles.score} aria-hidden="true">
          맞힘 {correctCount}/{played} · 골드 +{goldEarned}
        </p>
        {!completed && solvedCount < total && (
          <p className={styles.note}>
            넘긴 {total - solvedCount}문제는 다시 풀 수 있어요
          </p>
        )}
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.list} onClick={onList}>
          목록으로
        </button>
        {hasNext && (
          <button type="button" className={styles.next} onClick={onNext}>
            다음 스테이지
          </button>
        )}
      </div>
    </section>
  );
}
