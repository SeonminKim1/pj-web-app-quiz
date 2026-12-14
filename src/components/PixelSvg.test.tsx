import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { grid, pixelScale, rect } from '../lib/pixel/raster.ts';
import { PixelSvg } from './PixelSvg.tsx';

// Value: protects=픽셀 그림은 칸 수의 정수배 크기로만, 선명하게(crispEdges) 그린다(#51 D1·D8, 완료 조건 3); fails_when=56px처럼 정수배가 아닌 크기를 받아들이거나 crispEdges를 빼면(흐린 픽셀); why_new=픽셀 그림이 새로 생김; seam=none; no_claim=기기 배율(2.625배)에서의 모습(design-review에서 봄)
it('정수배가 아닌 크기는 거부하고, 정수배면 정수 좌표 path로 선명하게 그린다', () => {
  expect(pixelScale(24, 48)).toBe(2);
  expect(() => pixelScale(24, 56)).toThrow();
  expect(() => pixelScale(40, 20)).toThrow();
  const g = grid(4, 4);
  rect(g, 0, 0, 1, 3, '#ff0000');
  rect(g, 2, 0, 3, 3, '#00ff00');
  const { container } = render(<PixelSvg grid={g} size={8} />);
  const svg = container.querySelector('svg')!;
  expect(svg.getAttribute('shape-rendering')).toBe('crispEdges');
  expect(svg.getAttribute('width')).toBe('8');
  const paths = [...svg.querySelectorAll('path')];
  expect(paths.map((p) => p.getAttribute('fill'))).toEqual([
    '#ff0000',
    '#00ff00',
  ]);
  for (const p of paths) expect(p.getAttribute('d')).not.toMatch(/\.\d/);
});
