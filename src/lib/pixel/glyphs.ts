// 픽셀 숫자와 하트(#53 설계 결정 10): 글꼴을 더하지 않고 숫자만 픽셀 격자로 그린다.
// 숫자 칸은 'currentColor'로 칠해 CSS 글자색(잉크, 연한 잉크)을 그대로 따른다. 하트 속도 같다(테두리만 잉크).
import { grid, INK, type Grid } from './raster.ts';

/** 숫자 한 자의 높이(칸). 폭은 3칸, 글자 사이 1칸. */
const GLYPH_H = 5;

const CURRENT = 'currentColor';

// 3×5 글자. '#'이 칠하는 칸.
const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '###', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '..#', '..#', '..#'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
  '/': ['..#', '..#', '.#.', '#..', '#..'],
};

/** 그릴 수 있는 글자만인지(숫자와 '/'). */
export const isPixelText = (text: string): boolean =>
  text.length > 0 && [...text].every((c) => c in GLYPHS);

/** 글자열을 한 줄 격자로. 칠한 칸은 currentColor. 없는 글자는 오류(조용히 빠지면 숫자가 틀려 보인다). */
export function textGrid(text: string): Grid {
  const chars = [...text];
  const g = grid(Math.max(1, chars.length * 4 - 1), GLYPH_H);
  chars.forEach((c, i) => {
    const rows = GLYPHS[c];
    if (!rows) throw new Error(`픽셀 글자에 없는 글자예요: ${c}`);
    rows.forEach((row, y) => {
      [...row].forEach((v, x) => {
        if (v === '#') g.px[y]![i * 4 + x] = CURRENT;
      });
    });
  });
  return g;
}

/**
 * 기기 글자 크기 배율(16px = 1). 픽셀은 정수배만이라 반올림하고 1보다 작게는 줄이지 않는다.
 * 글자를 키운 사람에게 숫자만 작게 남지 않게(R1, docs/eng/pixel-digits.md).
 */
export function textZoom(): number {
  if (typeof document === 'undefined') return 1;
  const px = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(px) ? Math.max(1, Math.round(px / 16)) : 1;
}

// 7×6 하트: 'o'는 속(currentColor), '#'는 잉크 테두리.
const HEART = [
  '.##.##.',
  '#oo#oo#',
  '#ooooo#',
  '.#ooo#.',
  '..#o#..',
  '...#...',
] as const;

/** 진행 점 하트. 속 색은 CSS color로 정한다. */
export function heartGrid(): Grid {
  const g = grid(HEART[0].length, HEART.length);
  HEART.forEach((row, y) => {
    [...row].forEach((v, x) => {
      if (v === '#') g.px[y]![x] = INK;
      else if (v === 'o') g.px[y]![x] = CURRENT;
    });
  });
  return g;
}
