// 픽셀 숫자(#53 설계 결정 10). 그림은 aria-hidden이라, 읽을 글자는 부르는 쪽이 따로 준다.
import { useState, type ReactElement } from 'react';
import { heartGrid, textGrid, textZoom } from '../lib/pixel/glyphs.ts';
import { PixelSvg } from './PixelSvg.tsx';
import styles from './PixelText.module.css';

function useTextZoom(): number {
  const [zoom] = useState(textZoom);
  return zoom;
}

/** 숫자·'/'를 칸 scale배(× 글자 크기 배율)로 그린다. 색은 CSS color. */
export function PixelText({
  text,
  scale,
}: {
  text: string;
  scale: number;
}): ReactElement {
  const zoom = useTextZoom();
  const g = textGrid(text);
  return (
    <span className={styles.text} data-pixel-text={text}>
      <PixelSvg grid={g} size={g.w * scale * zoom} />
    </span>
  );
}

/** 진행 점 하트(7×6칸). 속 색은 CSS color. 장식이라 글자 크기를 따르지 않는다(R4). */
export function PixelHeart({ scale }: { scale: number }): ReactElement {
  const g = heartGrid();
  return <PixelSvg grid={g} size={g.w * scale} />;
}
