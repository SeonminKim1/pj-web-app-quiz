import { playCue } from '../lib/sound.ts';
import { TitleToast } from '../components/TitleToast.tsx';
import { useTitleUp } from '../hooks/useTitleUp.ts';
import { usePhaseSound } from '../hooks/usePhaseSound.ts';
import { useState, useEffect, type ReactElement } from 'react';
import { useNavigate } from 'react-router';
import { useProgress } from '../hooks/useProgress.ts';
import { useSettings } from '../hooks/useSettings.ts';
import { hatOf } from '../lib/progress.ts';
import { AnswerInput } from '../components/AnswerInput.tsx';
import { DataErrorView } from '../components/DataErrorView.tsx';
import { HintPanel } from '../components/HintPanel.tsx';
import { PestLayer } from '../components/PestLayer.tsx';
import { ProgressDots, QuestionNav } from '../components/QuestionNav.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { Playground } from '../components/Playground.tsx';
import { StageResult, type HatWear } from '../components/StageResult.tsx';
import type { PestAnimal } from '../lib/pestAnimals.ts';
import type { Reward } from '../lib/rewards.ts';
import { LoadingView } from '../components/StatusViews.tsx';
import {
  useCategoryPlayPage,
  useStagePlayPage,
  type StagePlayPageView,
  type StagePlayTarget,
} from '../hooks/useStagePlayPage.ts';
import { MbtiAxesPicker } from '../components/MbtiAxesPicker.tsx';
import { useStageSession } from '../hooks/useStageSession.ts';
import { loadNickname, useShare } from '../hooks/useShare.ts';
import { ManualCopy, ShareToast } from '../components/ShareFeedback.tsx';
import { ShareButton } from '../components/ShareButton.tsx';
import styles from './Page.module.css';
import type { YardLocationState } from './YardPage.tsx';

/** 풀이 화면(/topics/:topicId/stages/:stageNo): 주소의 주제·스테이지를 확인하고 풀이 세션을 띄운다. */
export function StagePlayPage(): ReactElement {
  return <PlayScreen view={useStagePlayPage()} />;
}

/** 카테고리 단위 주제 풀이(/topics/:topicId/categories/:categoryNo): 카테고리 하나를 스테이지처럼 푼다. */
export function CategoryPlayPage(): ReactElement {
  return <PlayScreen view={useCategoryPlayPage()} />;
}

function PlayScreen({ view }: { view: StagePlayPageView }): ReactElement {
  const { state, listLabel, retry, goHome, goList, goNextStage } = view;
  if (state.status === 'loading') {
    return (
      <Shell>
        <LoadingView />
      </Shell>
    );
  }
  if (state.status === 'error') {
    return (
      <Shell>
        <DataErrorView
          error={state.error}
          onRetry={retry}
          onHome={goHome}
          onList={goList}
        />
      </Shell>
    );
  }
  const { topic, stage } = state.data;
  return (
    <StageSession
      // 다음 스테이지로 가면 세션(풀 문제 목록, 풀이 상태)을 새로 만든다.
      key={`${topic.id}-${stage.no}`}
      target={state.data}
      listLabel={listLabel}
      onList={goList}
      onNextStage={goNextStage}
    />
  );
}

function Shell({ children }: { children: ReactElement }): ReactElement {
  return <main className={styles.page}>{children}</main>;
}

type StageSessionProps = {
  target: StagePlayTarget;
  listLabel: string;
  onList: () => void;
  onNextStage: () => void;
};

// 스테이지 한 번 풀기.
function StageSession({
  target,
  listLabel,
  onList,
  onNextStage,
}: StageSessionProps): ReactElement {
  const {
    play,
    pest,
    pestAreaRef,
    playgroundRef,
    animal,
    questionRef,
    gold,
    replay,
    overall,
    newReward,
    newTitle: resultTitle,
    hasNextStage,
  } = useStageSession(target);
  const { state, item, hints } = play;
  usePhaseSound({ phase: state.phase, fresh: state.fresh });
  // 첫 화면 "이어서 풀기"가 이 주제로 오도록 기억한다.
  const { setLastTopic } = useSettings();
  const { progress } = useProgress();
  const hatWear = useHatWear({ reward: newReward, animal });
  const navigate = useNavigate();
  useEffect(
    () => setLastTopic(target.topic.id),
    [setLastTopic, target.topic.id],
  );
  const newTitle = useTitleUp({
    topicId: target.topic.id,
    total: target.itemCount,
    table: target.topic.titles,
  });
  const { topic } = target;
  const axesMode = topic.play[0] === 'mbtiAxes';
  // 공유 주소가 없는 주제는 공유 버튼을 숨긴다.
  const canShare = topic.share !== undefined;
  // 지금 문제를 친구한테 내기. 방금 맞힌 문제면 결과(힌트 수)도 함께 보낸다.
  const shareView = useShare({
    prefix: topic.share?.prefix,
    id: item?.id ?? '',
    question: item?.question ?? '',
  });
  const shareCurrent = () => {
    if (!item) return;
    const justSolved = state.phase === 'correct' && state.fresh;
    void shareView.share({
      info: justSolved
        ? { from: loadNickname(), hints: hints.opened.length, result: 's' }
        : { from: loadNickname() },
      timing: justSolved ? 'post' : 'pre',
    });
  };

  if (state.phase === 'result') {
    return (
      <Shell>
        <StageResult
          correctCount={state.correctCount}
          played={play.playable}
          goldEarned={state.goldTotal}
          {...overall}
          newReward={newReward}
          newTitle={resultTitle}
          wear={hatWear}
          onPlace={
            newReward && newReward.kind !== 'hat'
              ? () =>
                  navigate('/playground', {
                    replace: true,
                    state: { place: newReward.id } satisfies YardLocationState,
                  })
              : undefined
          }
          stickerSpot={
            target.topic.round.byCategory
              ? target.stageLabel
              : `${target.stage.no}번`
          }
          hasNext={hasNextStage}
          onList={onList}
          onNext={onNextStage}
        />
      </Shell>
    );
  }

  const feedback =
    state.phase === 'correct'
      ? `정답! ${item?.answer ?? ''}${play.lastGold > 0 ? ` · 골드 +${play.lastGold}` : ''}`
      : play.wrongFeedback;
  const advanceLabel = play.isLast ? '결과 보기 ›' : '다음 ›';

  return (
    <main className={styles.playPage}>
      {/* 머리 한 줄 "주제 · 판 · n/10" + 진행 점(설계 결정 3·13, R2·R7). 읽는 이름은 아래 이동 줄의 숨은 글자. */}
      <PageHeader
        backLabel={listLabel}
        onBack={onList}
        kicker={target.topic.label}
        title={target.stageLabel}
        heading={false}
        count={`${state.index + 1}/${play.total}`}
        gold={gold}
        progress={
          <ProgressDots
            current={state.index + 1}
            total={play.total}
            solved={play.solvedMarks}
          />
        }
      />
      <PestLayer
        areaRef={pestAreaRef}
        behavior={pest.behavior}
        mood={pest.mood}
        dizzy={pest.dizzy}
        line={pest.line}
        motion={pest.motion}
        animal={animal.id}
        hat={hatOf({ progress, pet: animal.id })}
        fedId={pest.fedId}
        inviting={pest.inviting}
        avoidRef={questionRef}
      >
        {/* 방해꾼이 평소 노는 곳: 머리 줄 바로 아래(ui-play-layout spec "놀이터"). */}
        <Playground
          playgroundRef={playgroundRef}
          animal={animal.id}
          onFeed={() => {
            playCue('treat');
            pest.feed();
          }}
        />
        <div className={styles.questionBox}>
          <span className={styles.qTag} aria-hidden="true">
            Q{state.index + 1}
          </span>
          {replay && <span className={styles.replayTag}>다시 풀기</span>}
          <p ref={questionRef} className={styles.question}>
            {item?.question}
          </p>
          {canShare && <ShareButton onClick={shareCurrent} />}
        </div>
        {shareView.manualText && (
          <ManualCopy
            text={shareView.manualText}
            onClose={shareView.closeManual}
          />
        )}
        <HintPanel
          key={item?.id ?? ''}
          opened={hints.opened}
          total={hints.total}
          next={hints.next}
          canOpen={hints.canOpen}
          goldShort={hints.goldShort}
          onOpen={() => {
            playCue('hint');
            play.openNextHint();
            pest.hint();
          }}
        />
        {axesMode ? (
          <MbtiAxesPicker
            questionKey={item?.id ?? ''}
            reward={state.fresh ? play.lastGold : 0}
            selection={play.selection}
            lockedAxes={play.lockedAxes}
            feedback={feedback}
            phase={state.phase}
            canSubmit={play.canSubmit}
            canAdvance={play.canAdvance}
            advanceLabel={advanceLabel}
            onPick={play.pickAxis}
            onSubmit={play.submit}
            onAdvance={play.advance}
          />
        ) : (
          <AnswerInput
            questionKey={item?.id ?? ''}
            reward={state.fresh ? play.lastGold : 0}
            charCount={play.charCount}
            wordLengths={play.wordLengths}
            slots={play.slots}
            feedback={feedback}
            value={state.input}
            phase={state.phase}
            canSubmit={play.canSubmit}
            canAdvance={play.canAdvance}
            advanceLabel={advanceLabel}
            onChange={play.setInput}
            onSubmit={play.submit}
            onAdvance={play.advance}
          />
        )}
        {/* ‹ ›는 답 입력 아래(설계 결정 3). 맞히면 ›는 숨고 "다음 ›" 하나로 넘어간다(R1·R6). */}
        <QuestionNav
          label={target.stageLabel}
          current={state.index + 1}
          total={play.total}
          canPrev={play.canPrev}
          next={play.isLast ? 'result' : 'next'}
          solved={state.phase === 'correct'}
          onPrev={play.prev}
          onNext={play.next}
        />
      </PestLayer>
      <ShareToast text={shareView.toast} />
      <TitleToast name={newTitle} />
    </main>
  );
}

// 결과 카드 "씌우기"(설계 D28·D32): 방금 같이 푼 방해꾼에게 바로 씌우고, 다시 누르면 전에 쓰던 모자로 되돌린다.
function useHatWear({
  reward,
  animal,
}: {
  reward: Reward | undefined;
  animal: PestAnimal;
}): HatWear | undefined {
  const { progress, equipHat } = useProgress();
  // 처음 씌우기 전에 쓰던 모자(없으면 맨머리).
  const [before, setBefore] = useState<string | undefined>(undefined);
  if (reward?.kind !== 'hat') return undefined;
  const wearing = hatOf({ progress, pet: animal.id })?.id === reward.id;
  return {
    animal: animal.id,
    animalName: animal.label,
    wearing,
    onToggle: () => {
      if (wearing) {
        equipHat(animal.id, before);
        return;
      }
      setBefore(hatOf({ progress, pet: animal.id })?.id);
      equipHat(animal.id, reward.id);
    },
  };
}
