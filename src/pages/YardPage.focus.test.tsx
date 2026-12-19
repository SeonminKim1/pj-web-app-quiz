import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AppRoutes, ProgressProvider, SettingsProvider } from '../App.tsx';
import { createProgressStore } from '../data/progressRepository.ts';
import { createSettingsStore } from '../data/settingsRepository.ts';
import * as repository from '../data/quizRepository.ts';

beforeEach(() => {
  vi.spyOn(repository, 'fetchManifest').mockResolvedValue({
    version: 1,
    topics: [],
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

// Value: protects=놓기를 누르면 그 버튼이 닫힌 시트(inert)에 들어가도 포커스가 첫 빈 칸으로 옮겨 키보드로 바로 고른다(#52 Y14, design-review FINDING-002); fails_when=포커스가 body로 떨어지면; why_new=시트가 닫히며 누른 버튼이 inert가 됨; seam=none; no_claim=스크린리더가 실제로 읽는 문장
it('놓기를 누르면 포커스가 첫 빈 칸으로 간다', async () => {
  const store = createProgressStore({ storage: null });
  store.save({
    version: 1,
    gold: 30,
    topics: {},
    earnedRewards: ['item-yarn-pink'],
  });
  const user = userEvent.setup();
  render(
    <ProgressProvider store={store}>
      <SettingsProvider store={createSettingsStore({ storage: null })}>
        <MemoryRouter initialEntries={['/playground']}>
          <AppRoutes />
        </MemoryRouter>
      </SettingsProvider>
    </ProgressProvider>,
  );
  await user.click(screen.getByRole('button', { name: '분홍 털실 공 놓기' }));
  const yard = screen.getByRole('region', { name: '놀이터 마당' });
  expect(
    within(yard).getByRole('button', {
      name: '칸 2, 비어 있음, 여기에 놓기',
    }),
  ).toHaveFocus();
});

// Value: protects=놓기 모드에서 시트를 다시 열어 다른 물건의 놓기를 눌러도 포커스가 첫 빈 칸으로 간다(#52 code-review); fails_when=포커스 옮기기가 놓기 모드 시작에만 걸려 두 번째부터 body로 떨어지면; why_new=FINDING-002 수정의 빈틈; seam=none; no_claim=스크린리더가 실제로 읽는 문장
it('놓기 모드에서 다른 물건으로 바꿔 골라도 포커스가 칸으로 간다', async () => {
  const store = createProgressStore({ storage: null });
  store.save({
    version: 1,
    gold: 30,
    topics: {},
    earnedRewards: ['item-yarn-pink'],
    ownedItems: ['item-balloon-yellow'],
  });
  const user = userEvent.setup();
  render(
    <ProgressProvider store={store}>
      <SettingsProvider store={createSettingsStore({ storage: null })}>
        <MemoryRouter initialEntries={['/playground']}>
          <AppRoutes />
        </MemoryRouter>
      </SettingsProvider>
    </ProgressProvider>,
  );
  await user.click(screen.getByRole('button', { name: '분홍 털실 공 놓기' }));
  const yard = screen.getByRole('region', { name: '놀이터 마당' });
  const cell = within(yard).getByRole('button', {
    name: '칸 2, 비어 있음, 여기에 놓기',
  });
  expect(cell).toHaveFocus();
  // 시트를 다시 열고(내 물건 탭) 다른 물건을 고른다.
  await user.click(
    screen.getByRole('button', { name: /내려서 마당 보기|올려서 보기/ }),
  );
  await user.click(screen.getByRole('button', { name: '노랑 풍선 놓기' }));
  expect(cell).toHaveFocus();
});
