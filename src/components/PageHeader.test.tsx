// Value: protects=목록·풀이·공유 문제 머리가 한 부품으로 같은 제목·n/10·← 이름·골드를 낸다(#53 R2); fails_when=부품이 count를 빼먹거나 ← 이름·제목 단계(h1 여부)가 바뀌면; why_new=새 부품; seam=none; no_claim=큰 글자에서 n/10 줄바꿈(CSS 컨테이너 쿼리, /design-review가 봄)
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SettingsProvider } from '../App.tsx';
import { createSettingsStore } from '../data/settingsRepository.ts';
import { PageHeader } from './PageHeader.tsx';

function renderHeader(props: Partial<Parameters<typeof PageHeader>[0]> = {}) {
  const onBack = vi.fn();
  render(
    <SettingsProvider store={createSettingsStore({ storage: null })}>
      <PageHeader
        backLabel="스테이지 목록"
        onBack={onBack}
        title="넌센스 · 스테이지 1"
        gold={300}
        {...props}
      />
    </SettingsProvider>,
  );
  return { onBack };
}

it('목록 머리: 제목은 h1, ←는 이름으로 읽히고 누르면 돌아간다, 골드와 설정이 있다', async () => {
  const { onBack } = renderHeader({ title: '넌센스', backLabel: '처음으로' });
  expect(
    screen.getByRole('heading', { level: 1, name: '넌센스' }),
  ).toBeVisible();
  expect(screen.getByLabelText('보유 골드 300')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '설정' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: '처음으로' }));
  expect(onBack).toHaveBeenCalledOnce();
});

it('풀이 머리: 제목은 제목 단계가 아니고, n/10과 진행 줄을 함께 낸다', () => {
  renderHeader({
    heading: false,
    count: '3/10',
    progress: <span data-testid="dots" />,
  });
  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.getByText('넌센스 · 스테이지 1')).toBeInTheDocument();
  expect(document.querySelector('[data-pixel-text="3/10"]')).not.toBeNull();
  expect(screen.getByTestId('dots')).toBeInTheDocument();
});
