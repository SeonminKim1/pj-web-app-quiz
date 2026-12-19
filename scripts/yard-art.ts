// 놀이터 마당 배경 PNG 만들기(#52 R2·R3): src/lib/pixel/yardArt.ts의 groundArt를 1배 PNG로 굽는다.
// 결과 src/assets/yard/ground.png는 생성물이라 커밋하지 않는다(.gitignore). YardScene이 import하면 Vite가
// 해시 이름으로 내고, 서비스 워커의 /assets/ 저장 규칙이 그대로 오프라인·교체를 맡는다.
// 같은 그림이면 파일을 다시 쓰지 않는다(개발 서버가 괜히 새로 읽지 않게).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { groundArt } from '../src/lib/pixel/yardArt.ts';
import { gridToPng } from './yard-art/png.ts';

const OUT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../src/assets/yard/ground.png',
);

const png = gridToPng(groundArt());
let same = false;
try {
  same = readFileSync(OUT).equals(png);
} catch {
  // 처음 만든다.
}
if (!same) {
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, png);
}
console.log(
  `yard-art: ${same ? '그대로' : '새로 씀'} ${OUT} (${png.length} bytes)`,
);
