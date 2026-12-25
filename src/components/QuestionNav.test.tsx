// Value: protects=진행 점이 문제마다 한 칸이고 맞힌 칸·지금 칸을 표시한다; fails_when=칸 수가 문제 수와 어긋나거나 맞힘·지금 표시가 다른 칸에 붙으면; why_new=진행 칸은 FINDING-004에서 새로 생김(#53에서 머리 아래로 옮김); seam=none; no_claim=칸 색(CSS)
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { ProgressDots, QuestionNav } from './QuestionNav.tsx';

it('진행 점: 문제마다 한 칸, 맞힌 칸과 지금 칸을 표시한다', () => {
  const { container } = render(
    <ProgressDots current={2} total={4} solved={[true, false, true, false]} />,
  );
  const cells = [...container.querySelectorAll('[class*="cell"]')];
  expect(cells).toHaveLength(4);
  expect(cells.map((c) => c.hasAttribute('data-solved'))).toEqual([
    true,
    false,
    true,
    false,
  ]);
  expect(cells.map((c) => c.hasAttribute('data-current'))).toEqual([
    false,
    true,
    false,
    false,
  ]);
});

// Value: protects=맞힌 문제에서는 ›가 숨고 ‹는 남는다(확인 자리 "다음 ›" 하나로 넘어감); fails_when=solved 조건이 빠지거나 ‹까지 숨으면; why_new=#53 R1·R6 새 동작; seam=none; no_claim=none beyond protects
it('맞힌 문제면 ›를 숨기고 ‹는 남긴다. 읽는 이름은 "판 · n / N"', () => {
  const props = {
    label: '스테이지 2',
    current: 2,
    total: 4,
    canPrev: true,
    next: 'next' as const,
    onPrev: () => {},
    onNext: () => {},
  };
  const { rerender } = render(<QuestionNav {...props} solved={false} />);
  expect(screen.getByText('스테이지 2 · 2 / 4')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '다음 문제' })).toBeEnabled();

  rerender(<QuestionNav {...props} solved />);
  expect(screen.queryByRole('button', { name: '다음 문제' })).toBeNull();
  expect(screen.getByRole('button', { name: '이전 문제' })).toBeEnabled();
});

// Value: protects=›로 맞힌 문제에 오면 ›가 사라져도 키보드 포커스가 문서 맨 앞으로 튀지 않고 ‹에 남는다; fails_when=› 숨김 뒤 포커스를 옮기지 않으면; why_new=code-review가 찾은 #53 회귀; seam=none; no_claim=포커스 테두리 모양
it('›로 맞힌 문제에 오면 포커스를 ‹로 옮긴다', async () => {
  const props = {
    label: '스테이지 2',
    total: 4,
    canPrev: true,
    next: 'next' as const,
    onPrev: () => {},
  };
  let current = 2;
  const { rerender } = render(
    <QuestionNav
      {...props}
      current={current}
      solved={false}
      onNext={() => {
        current = 3;
      }}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: '다음 문제' }));
  rerender(
    <QuestionNav {...props} current={current} solved onNext={() => {}} />,
  );
  expect(screen.getByRole('button', { name: '이전 문제' })).toHaveFocus();
});
