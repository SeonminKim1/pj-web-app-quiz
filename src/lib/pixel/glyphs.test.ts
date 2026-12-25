import { afterEach, expect, it } from 'vitest';
import { heartGrid, isPixelText, textGrid, textZoom } from './glyphs.ts';
import { INK } from './raster.ts';

const shape = (text: string): string =>
  textGrid(text)
    .px.map((row) => row.map((c) => (c ? '#' : '.')).join(''))
    .join('/');

// Value: protects=0~9 픽셀 숫자가 서로 다르게 보이고, 폭이 글자 수대로 정해진다(#53 결정 10); fails_when=두 숫자 모양이 같아지거나(예: 6과 8) 글자 사이 1칸이 빠지면; why_new=픽셀 숫자가 새로 생김; seam=none; no_claim=실제 화면에서 읽기 쉬운지(design-review에서 봄)
it('0~9는 모두 다른 3×5 모양이고, 글자 사이에 1칸을 둔다', () => {
  const digits = '0123456789'.split('');
  expect(new Set(digits.map(shape)).size).toBe(10);
  const g = textGrid('10/10');
  expect([g.w, g.h]).toEqual([5 * 4 - 1, 5]);
  // 첫 글자와 둘째 글자 사이 칸(x=3)은 비어 있다.
  expect(g.px.every((row) => row[3] === null)).toBe(true);
  // 칠한 칸은 CSS 글자색을 따른다.
  expect(
    g.px
      .flat()
      .filter(Boolean)
      .every((c) => c === 'currentColor'),
  ).toBe(true);
});

// Value: protects=그릴 수 없는 글자를 조용히 빼지 않는다(골드·n/10 숫자가 틀려 보이지 않게); fails_when=없는 글자를 건너뛰면; why_new=새 함수; seam=none; no_claim=-
it('숫자와 / 말고는 그리지 않는다', () => {
  expect(isPixelText('5/10')).toBe(true);
  expect(isPixelText('')).toBe(false);
  expect(isPixelText('연애')).toBe(false);
  expect(() => textGrid('1,000')).toThrow();
});

// Value: protects=하트 테두리는 잉크, 속은 CSS 색(맞힘 민트·지금 분홍)을 따른다; fails_when=속을 고정 색으로 칠하면 상태가 안 보임; why_new=하트가 새로 생김; seam=none; no_claim=-
it('하트는 7×6, 테두리는 잉크이고 속은 currentColor', () => {
  const g = heartGrid();
  expect([g.w, g.h]).toEqual([7, 6]);
  const colors = new Set(g.px.flat().filter(Boolean));
  expect(colors).toEqual(new Set([INK, 'currentColor']));
});

afterEach(() => {
  document.documentElement.style.fontSize = '';
});

// Value: protects=기기 글자를 키우면 픽셀 숫자도 정수배로 커진다(글자만 커지고 숫자는 작게 남지 않게); fails_when=배율을 1로 고정하거나 반올림을 빼면(정수배가 아닌 크기 → 오류); why_new=새 함수; seam=documentElement font-size; no_claim=실제 기기 설정 값
it('글자 크기 배율은 16px 단위로 반올림하고 1보다 작아지지 않는다', () => {
  document.documentElement.style.fontSize = '32px';
  expect(textZoom()).toBe(2);
  document.documentElement.style.fontSize = '20px';
  expect(textZoom()).toBe(1);
  document.documentElement.style.fontSize = '12px';
  expect(textZoom()).toBe(1);
});
