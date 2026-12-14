import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { IconPet } from './IconPet.tsx';

// Value: protects=앱 아이콘·공유 카드가 쓰는 SVG 동물 그림이 픽셀 아트 작업 전과 같다(#51 완료 조건 5); fails_when=IconPet의 경로·색·크기가 바뀌거나 모자를 그리면; why_new=SVG 동물이 아이콘·카드 전용이 되어 화면 테스트로 잡히지 않음; seam=none; no_claim=PNG 픽셀(같은 SVG면 같은 PNG)
it('앱 아이콘·공유 카드의 SVG 동물 그림이 그대로다', () => {
  const icon = render(
    <svg>
      <IconPet animal="rabbit" headOnly x={36} y={40} size={440} />
    </svg>,
  );
  expect(icon.container.innerHTML).toMatchSnapshot('app-icon');
  const card = render(<IconPet animal="rabbit" mood="smug" />);
  expect(card.container.innerHTML).toMatchSnapshot('og-card');
});

// Value: protects=앱 화면은 픽셀 동물만 쓰고 SVG 동물은 앱 아이콘에만(설계 D14, 완료 조건 1); fails_when=src/pages·src/components의 다른 파일이 IconPet을 import하면; why_new=동물 그리는 방법이 둘이 됨; seam=none; no_claim=scripts/의 빌드 스크립트(아이콘·카드는 써도 됨)
it('앱 화면 파일은 AppIcon 말고는 IconPet을 가져다 쓰지 않는다', () => {
  const sources = import.meta.glob<string>(
    ['../pages/*.tsx', '../pages/*.ts', './*.tsx', './*.ts'],
    { query: '?raw', import: 'default', eager: true },
  );
  const allowed = ['./AppIcon.tsx', './IconPet.tsx', './IconPet.test.tsx'];
  const offenders = Object.entries(sources)
    .filter(([path]) => !allowed.includes(path))
    .filter(([, text]) => /from '.*\/IconPet\.tsx'/.test(text))
    .map(([path]) => path);
  expect(Object.keys(sources).length).toBeGreaterThan(20);
  expect(offenders).toEqual([]);
});
