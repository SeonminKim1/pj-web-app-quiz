import type { ReactElement, ReactNode } from 'react';
import { GoldBadge } from './StatusViews.tsx';
import { SettingsButton } from './SettingsButton.tsx';
import { PixelText } from './PixelText.tsx';
import { isPixelText } from '../lib/pixel/glyphs.ts';
import styles from './PageHeader.module.css';

type PageHeaderProps = {
  /** ← 버튼이 읽히는 이름(예: "스테이지 목록", "처음 화면"). */
  backLabel: string;
  onBack: () => void;
  /** 가운데 글자(예: "넌센스 · 스테이지 1", "게임 놀이터"). */
  title: string;
  /** 제목 위 작은 글자(풀이의 주제 이름 "넌센스", "MBTI"). 360px 머리에서 한 줄에 다 들어가지 않아 두 층으로 둔다. */
  kicker?: string;
  /** 제목을 h1로 둘지. 풀이처럼 다른 곳에서 읽어 주는 화면은 false. */
  heading?: boolean;
  /** 제목 옆 "3/10". 큰 글자로 한 줄이 좁아지면 진행 점 줄 오른쪽으로 내려간다(설계 결정 13). */
  count?: string;
  gold: number;
  /** 머리 아래 진행 점 줄(풀이 화면). */
  progress?: ReactNode;
};

/**
 * 머리 한 줄: [←] 제목 · n/10 [골드][설정] + 진행 점 줄(설계 결정 3·12·13, R2).
 * 머리 줄과 진행 점 줄을 한 격자에 두어, 좁으면 n/10만 아랫줄로 옮긴다(CSS 컨테이너 쿼리).
 */
export function PageHeader({
  backLabel,
  onBack,
  title,
  kicker,
  heading = true,
  count,
  gold,
  progress,
}: PageHeaderProps): ReactElement {
  const Title = heading ? 'h1' : 'span';
  return (
    <header className={styles.header}>
      <div className={styles.grid}>
        <button
          type="button"
          className={styles.back}
          aria-label={backLabel}
          onClick={onBack}
        >
          ←
        </button>
        <Title
          className={styles.title}
          aria-hidden={heading ? undefined : true}
        >
          {kicker && <span className={styles.kicker}>{kicker}</span>}
          <span className={styles.titleText}>{title}</span>
        </Title>
        {count && (
          <span className={styles.count} aria-hidden="true">
            {isPixelText(count) ? <PixelText text={count} scale={2} /> : count}
          </span>
        )}
        <span className={styles.end}>
          <GoldBadge gold={gold} compact />
          <SettingsButton />
        </span>
        {progress && <div className={styles.progress}>{progress}</div>}
      </div>
    </header>
  );
}
