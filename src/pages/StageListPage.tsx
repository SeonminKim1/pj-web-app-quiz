import { PageHeader } from '../components/PageHeader.tsx';
import type { ReactElement } from 'react';
import { DataErrorView } from '../components/DataErrorView.tsx';
import { LoadingView } from '../components/StatusViews.tsx';
import { StickerAlbum } from '../components/StickerAlbum.tsx';
import { CollectedSheet } from '../components/CollectedSheet.tsx';
import { useStageList } from '../hooks/useStageList.ts';
import styles from './Page.module.css';

/** 스테이지 목록: 스테이지마다 진행률·완료 표시, 잠금 없이 아무 스테이지나 고른다. */
export function StageListPage(): ReactElement {
  const { label, gold, state, retry, unseen, closeUnseen, openStage, goHome } =
    useStageList();
  return (
    <main className={styles.page}>
      <PageHeader
        backLabel="처음으로"
        onBack={goHome}
        title={label}
        gold={gold}
      />
      {state.status === 'loading' && <LoadingView />}
      {state.status === 'error' && (
        <DataErrorView error={state.error} onRetry={retry} onHome={goHome} />
      )}
      {state.status === 'ready' && (
        <StickerAlbum
          album={state.data}
          heading="스테이지"
          size="small"
          verb="풂"
          onSelect={openStage}
        />
      )}
      {unseen.length > 0 && (
        <CollectedSheet rewardIds={unseen} onClose={closeUnseen} />
      )}
    </main>
  );
}
