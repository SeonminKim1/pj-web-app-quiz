// 픽셀 격자를 SVG로 그린다(색마다 path 하나, crispEdges). 크기는 격자 칸 수의 정수배만(설계 D1·D8).
import type { CSSProperties, ReactElement } from 'react';
import { gridPaths, pixelScale, type Grid } from '../lib/pixel/raster.ts';

export function PixelSvg({
  grid,
  size,
  crop,
  flip = false,
  style,
  ...data
}: {
  grid: Grid;
  /** 화면 폭(px). 보이는 칸 수(crop 폭 또는 격자 폭)의 정수배. */
  size: number;
  /** 보이는 영역(정사각형, 칸). 없으면 격자 전체. */
  crop?: { x: number; y: number; cells: number };
  flip?: boolean;
  style?: CSSProperties;
  [key: `data-${string}`]: string | undefined;
}): ReactElement {
  const cells = crop?.cells ?? grid.w;
  const scale = pixelScale(cells, size);
  const view = crop
    ? `${crop.x} ${crop.y} ${crop.cells} ${crop.cells}`
    : `0 0 ${grid.w} ${grid.h}`;
  return (
    <svg
      viewBox={view}
      width={size}
      height={crop ? size : grid.h * scale}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      style={style}
      {...data}
    >
      <g transform={flip ? `matrix(-1 0 0 1 ${grid.w} 0)` : undefined}>
        {gridPaths(grid).map(({ color, d }) => (
          <path key={color} fill={color} d={d} />
        ))}
      </g>
    </svg>
  );
}
