import { expect, it } from 'vitest';
import { groundArt, MEADOW_TILE, meadowTile } from './yardArt.ts';

// Value: protects=키 큰 화면에서 배경 그림 아래에 까는 풀밭 타일이 그림 맨 아래 풀밭과 같은 무늬로 이어진다(design-review FINDING-003); fails_when=풀밭 규칙을 바꾸고 타일을 안 바꾸거나 되풀이 길이가 어긋나면(이음매가 보임); why_new=타일이 새로 생김; seam=none; no_claim=브라우저의 배경 위치 계산
it('풀밭 타일은 배경 그림 맨 아래 풀밭과 같은 무늬다', () => {
  const tile = meadowTile();
  const ground = groundArt();
  expect([tile.w, tile.h]).toEqual([MEADOW_TILE, MEADOW_TILE]);
  let same = 0;
  let total = 0;
  for (let y = ground.h - MEADOW_TILE; y < ground.h; y++)
    for (let x = 0; x < ground.w; x++) {
      total++;
      if (ground.px[y]![x] === tile.px[y % MEADOW_TILE]![x % MEADOW_TILE])
        same++;
    }
  // 풀밭 위 꽃·풀포기만 다르다.
  expect(same / total).toBeGreaterThan(0.95);
});
