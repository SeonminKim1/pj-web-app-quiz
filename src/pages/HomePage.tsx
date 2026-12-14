import { useRef, useState, type ReactElement } from 'react';
import { Link } from 'react-router';
import { AppIcon } from '../components/AppIcon.tsx';
import { PetPicker } from '../components/PetPicker.tsx';
import { PixelPet } from '../components/PixelPet.tsx';
import { SettingsButton } from '../components/SettingsButton.tsx';
import { useProgress } from '../hooks/useProgress.ts';
import { useSettings } from '../hooks/useSettings.ts';
import { hatOf, unseenYardItems } from '../lib/progress.ts';
import { getReward } from '../lib/rewards.ts';
import { RewardArt } from '../components/RewardArt.tsx';
import { PEST_ANIMALS, getPestAnimal } from '../lib/pestAnimals.ts';
import { DataErrorView } from '../components/DataErrorView.tsx';
import { GoldBadge, LoadingView } from '../components/StatusViews.tsx';
import { TopicCard } from '../components/TopicCard.tsx';
import { useHomePage } from '../hooks/useHomePage.ts';
import { titleFor } from '../lib/titles.ts';
import styles from './Page.module.css';

/** 첫 화면: 앱 아이콘·로고, 보유 골드, 주제 카드(들어갈 수 없는 주제는 "준비 중"). */
// 놀이터 입구 그림: 24px 버튼 안이라 24칸 작은 물건(정수배, #51 D1).
const YARD_ICON = getReward('item-ball-pink')!;

export function HomePage(): ReactElement {
  const {
    gold,
    state,
    retry,
    openTopic,
    goHome,
    next,
    openNext,
    nextError,
    retryNext,
  } = useHomePage();
  const { settings, choosePet } = useSettings();
  const { progress } = useProgress();
  const newYardItems = unseenYardItems(progress).length > 0;
  const [picking, setPicking] = useState(false);
  // 시트를 닫으면 포커스를 방해꾼 버튼으로 되돌린다(useModalSheet: 되돌리기는 여는 쪽이 한다).
  const petButtonRef = useRef<HTMLButtonElement>(null);
  // 칭호는 칭호 표가 있는 주제를 이어서 풀 때만.
  const title = next?.titles
    ? titleFor({ solved: next.solved, total: next.total, table: next.titles })
    : undefined;
  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <button
          ref={petButtonRef}
          type="button"
          className={styles.heroPet}
          aria-label={`방해꾼 바꾸기, 지금 ${getPestAnimal(settings.pet).label}`}
          onClick={() => setPicking(true)}
        >
          <PixelPet
            animal={settings.pet}
            hat={hatOf({ progress, pet: settings.pet })}
            headOnly
            size={24}
          />
          방해꾼
        </button>
        {/* 놀이터 입구(설계 D20): 방해꾼 버튼 바로 아래. 아직 안 본 물건 보상이 있으면 분홍 점(D38). */}
        <Link
          to="/playground"
          className={styles.heroYard}
          aria-label={newYardItems ? '놀이터, 새 물건 있음' : '놀이터'}
        >
          <RewardArt reward={YARD_ICON} size={24} />
          놀이터
          {newYardItems && <span className={styles.dot} aria-hidden="true" />}
        </Link>
        <span className={styles.heroGold}>
          <GoldBadge gold={gold} />
          <SettingsButton />
        </span>
        <AppIcon size={72} />
        <h1 className={styles.logo}>
          게임 <span className={styles.logoAccent}>놀이터</span>
        </h1>
      </header>
      {next && (
        <section className={styles.continue} aria-label="이어서 풀기">
          {/* 카드 위에 올라앉은 방해꾼들(장식). 고른 동물이 맨 앞에서 으쓱. */}
          <div className={styles.parade} aria-hidden="true">
            {[...PEST_ANIMALS]
              .sort((a, b) =>
                a.id === settings.pet ? -1 : b.id === settings.pet ? 1 : 0,
              )
              .map((animal, i) => (
                <span key={animal.id} style={{ zIndex: 4 - i }}>
                  <PixelPet
                    animal={animal.id}
                    hat={hatOf({ progress, pet: animal.id })}
                    mood={i === 0 ? 'smug' : 'idle'}
                    size={40}
                  />
                </span>
              ))}
          </div>
          {title && (
            <p className={styles.title}>
              <span className={styles.titleName}>{title.name}</span>
              {title.next && (
                <span className={styles.titleNext}>
                  {title.next.name}까지 {title.next.remaining}문제
                </span>
              )}
            </p>
          )}
          <p className={styles.continueStatus}>
            {next.stageNo
              ? next.solved === 0
                ? `${next.topicLabel} ${next.total}문제, 스테이지 ${next.stageCount}개`
                : `${next.topicLabel} · ${next.stageName} 차례예요`
              : `${next.topicLabel} 다 풀었어요`}
          </p>
          <div
            className={styles.continueBar}
            role="progressbar"
            aria-label="푼 문제"
            aria-valuemin={0}
            aria-valuemax={next.total}
            aria-valuenow={next.solved}
          >
            <span
              style={{
                // 조금이라도 풀었으면 보이게(546문제 중 2문제는 0.4%라 안 보인다).
                width:
                  next.solved === 0
                    ? 0
                    : `max(10px, ${(next.solved / next.total) * 100}%)`,
              }}
            />
          </div>
          <p className={styles.continueCount}>
            {next.solved} / {next.total}문제
          </p>
          <button
            type="button"
            className={styles.continueButton}
            onClick={openNext}
          >
            {next.stageNo
              ? next.solved === 0
                ? `${next.firstName}부터 시작하기`
                : `이어서 풀기 · ${next.stageName}`
              : '다시 풀어 보기'}
          </button>
        </section>
      )}
      {/* 이어서 풀 주제의 문제 파일을 못 받으면 카드 자리에 다시 시도(주제 목록 에러와 겹치면 목록 쪽만). */}
      {nextError && state.status !== 'error' && (
        <DataErrorView error={nextError} onRetry={retryNext} onHome={goHome} />
      )}
      {state.status === 'loading' && <LoadingView />}
      {state.status === 'error' && (
        <DataErrorView error={state.error} onRetry={retry} onHome={goHome} />
      )}
      {state.status === 'ready' && (
        <>
          <h2 className={styles.sectionLabel}>스테이지 고르기</h2>
          <ul className={styles.list} aria-label="주제">
            {state.data.map((card) => (
              <li key={card.id}>
                <TopicCard
                  label={card.label}
                  detail={card.detail}
                  enterable={card.enterable}
                  onSelect={() => openTopic(card.id)}
                />
              </li>
            ))}
          </ul>
        </>
      )}
      <footer className={styles.footer}>
        <Link to="/privacy">개인정보처리방침</Link>
      </footer>
      {picking && (
        <PetPicker
          current={settings.pet}
          onChoose={choosePet}
          onClose={() => {
            setPicking(false);
            petButtonRef.current?.focus();
          }}
        />
      )}
    </main>
  );
}
