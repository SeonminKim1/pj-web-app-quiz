import { useEffect, useRef, type ReactElement } from 'react';
import { PixelHeart } from './PixelText.tsx';
import styles from './QuestionNav.module.css';

/** › 버튼이 하는 일: 다음 문제, 결과 보기(넌센스 마지막), 막힘(MBTI 마지막). */
type QuestionNavNext = 'next' | 'result' | 'disabled';

type QuestionNavProps = {
  /** 읽는 이름의 판 이름(예: "스테이지 1", "연애"). */
  label: string;
  /** 지금 문제 자리(1부터)와 판의 문제 수. */
  current: number;
  total: number;
  canPrev: boolean;
  next: QuestionNavNext;
  /** 지금 문제를 맞혔으면 ›를 숨긴다: 확인 자리의 "다음 ›" 하나로 넘어간다(R1·R6). */
  solved: boolean;
  onPrev: () => void;
  onNext: () => void;
};

/** 답 입력 아래 "‹ ›" 줄(설계 결정 3). 화살표는 이름으로 읽히고, 판·자리는 숨은 글자로 읽힌다. */
export function QuestionNav({
  label,
  current,
  total,
  canPrev,
  next,
  solved,
  onPrev,
  onNext,
}: QuestionNavProps): ReactElement {
  const prevRef = useRef<HTMLButtonElement>(null);
  // ›로 맞힌 문제에 오면 ›가 사라져 포커스가 문서 맨 앞으로 튄다. 그때는 ‹로 옮긴다.
  const movedByNext = useRef(false);
  useEffect(() => {
    if (movedByNext.current && solved) prevRef.current?.focus();
    movedByNext.current = false;
  }, [current, solved]);
  return (
    <div role="group" aria-label="문제 이동" className={styles.nav}>
      <button
        type="button"
        className={styles.arrow}
        ref={prevRef}
        aria-label="이전 문제"
        disabled={!canPrev}
        onClick={onPrev}
      >
        ‹
      </button>
      <span
        className={styles.srOnly}
      >{`${label} · ${current} / ${total}`}</span>
      {!solved && (
        <button
          type="button"
          className={styles.arrow}
          aria-label={next === 'result' ? '결과 보기' : '다음 문제'}
          disabled={next === 'disabled'}
          onClick={() => {
            movedByNext.current = true;
            onNext();
          }}
        >
          ›
        </button>
      )}
    </div>
  );
}

type ProgressDotsProps = {
  /** 지금 문제 자리(1부터). */
  current: number;
  total: number;
  /** 자리마다 맞혔는지. */
  solved: readonly boolean[];
};

/**
 * 머리 아래 진행 점: 문제마다 픽셀 하트 하나(맞힌 하트는 민트, 지금 하트는 분홍·한 단계 크게, #53 설계 결정 10).
 * 읽지 않는다(머리의 n/10과 이동 줄이 읽힌다).
 */
export function ProgressDots({
  current,
  total,
  solved,
}: ProgressDotsProps): ReactElement {
  return (
    <span className={styles.track} aria-hidden="true" data-progress="">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={styles.cell}
          data-solved={solved[i] || undefined}
          data-current={i === current - 1 || undefined}
        >
          <PixelHeart scale={i === current - 1 ? 3 : 2} />
        </span>
      ))}
    </span>
  );
}
