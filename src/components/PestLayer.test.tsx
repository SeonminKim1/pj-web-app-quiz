import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PestMotion } from '../hooks/usePestMotion.ts';
import { PestLayer } from './PestLayer.tsx';

function fakeMotion(): PestMotion {
  return {
    subscribe: vi.fn(() => () => {}),
    handlers: {
      onPointerDown: vi.fn(),
      onPointerMove: vi.fn(),
      onPointerUp: vi.fn(),
      onPointerCancel: vi.fn(),
      onLostPointerCapture: vi.fn(),
      onClick: vi.fn(),
      onKeyDown: vi.fn(),
    },
  };
}

function renderLayer({
  motion = fakeMotion(),
  line = '안 보이지~?' as string | undefined,
} = {}) {
  render(
    <PestLayer
      areaRef={createRef<HTMLDivElement>()}
      behavior="roaming"
      mood="smug"
      dizzy={false}
      line={line}
      motion={motion}
    >
      <p>지구가 제일 힘들었던 시기는?</p>
    </PestLayer>,
  );
  return motion;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PestLayer', () => {
  it('풀이 화면은 그대로 보이고, 방해꾼은 2D 그림으로 그린다', () => {
    renderLayer();
    expect(
      screen.getByText('지구가 제일 힘들었던 시기는?'),
    ).toBeInTheDocument();
    expect(screen.getByText('안 보이지~?')).toBeInTheDocument();
    expect(screen.getByTestId('pest-2d')).toBeInTheDocument();
  });

  it('잡는 영역 버튼이 탭·키보드를 움직임 처리로 올린다', async () => {
    const user = userEvent.setup();
    const motion = renderLayer({ line: undefined });
    const button = screen.getByRole('button', { name: '방해꾼 쫓아내기' });

    await user.click(button);
    expect(motion.handlers.onPointerDown).toHaveBeenCalled();
    expect(motion.handlers.onPointerUp).toHaveBeenCalled();
    expect(motion.handlers.onClick).toHaveBeenCalledTimes(1);

    button.focus();
    await user.keyboard('{ArrowLeft}');
    expect(motion.handlers.onKeyDown).toHaveBeenCalled();
    expect(motion.subscribe).toHaveBeenCalled();
  });

  // Value: protects=프레임마다 위치를 옮기고, 가는 쪽으로 좌우만 뒤집고, 자세·방향 프레임 하나만 보인다(#51 D9, 뜨면 높이만큼 위로); fails_when=몸을 늘이고 줄이거나(픽셀 흐림) pose를 무시하면; why_new=몸 늘이기가 자세 프레임으로 바뀜; seam=none; no_claim=실제 그림 모양
  it('프레임마다 위치를 옮기고, 가는 쪽을 보고, 자세 프레임을 바꾼다', () => {
    let push: ((frame: unknown) => void) | undefined;
    const motion = fakeMotion();
    motion.subscribe = vi.fn((fn) => {
      push = fn as (frame: unknown) => void;
      return () => {};
    });
    renderLayer({ motion, line: undefined });
    const jelly = screen.getByTestId('pest-2d');
    const figure = jelly.firstElementChild as HTMLElement;
    const shown = (): string[] =>
      [...figure.querySelectorAll<SVGElement>('[data-frame]')]
        .filter((svg) => svg.style.display !== 'none')
        .map((svg) => svg.dataset.frame!);
    const area = { width: 360, height: 400 };
    const base = { y: 200, size: 80, area };
    act(() =>
      push?.({ ...base, x: 100, hop: 0, pose: 'stand', facing: -Math.PI / 2 }),
    );
    expect(jelly.style.transform).toBe('translate(60px, 120px)');
    // 그림은 왼쪽을 본다: 왼쪽으로 가면 뒤집지 않는다.
    expect(figure.style.transform).toBe('scaleX(1)');
    expect(shown()).toEqual(['front-stand']);
    act(() =>
      push?.({ ...base, x: 120, hop: 14, pose: 'air', facing: Math.PI / 2 }),
    );
    expect(jelly.style.transform).toBe('translate(80px, 106px)');
    expect(figure.style.transform).toBe('scaleX(-1)');
    expect(shown()).toEqual(['front-air']);
    act(() =>
      push?.({ ...base, x: 120, hop: 0, pose: 'land', facing: Math.PI }),
    );
    expect(shown()).toEqual(['back-land']);
  });

  it('표정이 바뀌면 그 표정으로 다시 그린다', () => {
    const areaRef = createRef<HTMLDivElement>();
    const props = {
      areaRef,
      behavior: 'roaming' as const,
      dizzy: false,
      line: undefined,
      motion: fakeMotion(),
    };
    const { rerender, container } = render(
      <PestLayer {...props} mood="idle">
        <p>문제</p>
      </PestLayer>,
    );
    expect(container.querySelector('svg')).toHaveAttribute('data-mood', 'idle');
    rerender(
      <PestLayer {...props} mood="smug">
        <p>문제</p>
      </PestLayer>,
    );
    expect(container.querySelector('svg')).toHaveAttribute('data-mood', 'smug');
  });
});
