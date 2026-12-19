// 놀이터 아래쪽(설계 D13 + D33, #52 Y4·Y6·Y14·Y15): 화면 아래 고정 탭 막대 "내 물건 / 상점 / 모자"와 그 위 아래 시트.
// 시트는 닫히면 손잡이 줄(92px, 카드 윗부분이 살짝 보임), 열리면 300px로 가로로 넘기는 카드 줄을 보인다.
// 탭을 누르면 그 탭으로 열리고, 열린 탭을 다시 누르면 닫힌다(Y4). 시트는 마당을 가리지만 막지 않는 판이다(Y14).
// 상점 카드를 누르면 사기 시트(D16), 사면 "…을 샀어요 · 바로 놓기" 알림. 모자 탭은 HatRow(PR ②).
// 안내 줄은 손잡이 바로 위 한 자리에 하나만 뜬다(Y6): 산 알림이 있으면 그것, 없으면 status.
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { useModalSheet } from '../hooks/useModalSheet.ts';
import { useProgress } from '../hooks/useProgress.ts';
import { getPestAnimal } from '../lib/pestAnimals.ts';
import { ownedYardItems, placedItems } from '../lib/progress.ts';
import {
  SHOP_ITEM_IDS,
  SHOP_PRICE,
  getYardItem,
  likedBy,
  type Reward,
} from '../lib/rewards.ts';
import { josa } from '../lib/shareLink.ts';
import type { PetId } from '../types/settings.ts';
import { HatRow } from './HatRow.tsx';
import { PixelPet } from './PixelPet.tsx';
import { RewardArt } from './RewardArt.tsx';
import styles from './ItemShelf.module.css';

export type ShelfTab = 'mine' | 'shop' | 'hats';

const TABS: readonly { id: ShelfTab; label: string }[] = [
  { id: 'mine', label: '내 물건' },
  { id: 'shop', label: '상점' },
  { id: 'hats', label: '모자' },
];

const SHOP_ITEMS: readonly Reward[] = SHOP_ITEM_IDS.flatMap(
  (id) => getYardItem(id) ?? [],
);

export function ItemShelf({
  tab,
  onTab,
  open,
  onOpen,
  status,
  pet,
  onPlace,
}: {
  tab: ShelfTab;
  onTab: (tab: ShelfTab) => void;
  /** 시트가 열렸는가(Y15). */
  open: boolean;
  onOpen: (open: boolean) => void;
  /** 손잡이 위 안내 줄(Y6). 산 알림이 뜨는 동안은 가려진다. */
  status?: ReactNode;
  pet: PetId;
  /** 물건을 칸에 놓으러 가기(놓기 모드). */
  onPlace: (item: Reward) => void;
}): ReactElement {
  const { progress, buyItem, unplaceItem } = useProgress();
  const owned = ownedYardItems(progress);
  const ownedIds = new Set(owned.map((item) => item.id));
  // 놓인 물건 id → 칸 번호(빼기에 쓴다).
  const placedCell = new Map(
    placedItems(progress).flatMap((item, cell) =>
      item ? [[item.id, cell] as const] : [],
    ),
  );
  const [buying, setBuying] = useState<Reward | undefined>(undefined);
  const [bought, setBought] = useState<Reward | undefined>(undefined);
  // 산 알림은 3초 뒤 사라진다(D16).
  useEffect(() => {
    if (!bought) return;
    const timer = setTimeout(() => setBought(undefined), 3000);
    return () => clearTimeout(timer);
  }, [bought]);

  const card = (item: Reward, action: ReactElement): ReactElement => {
    const fan = likedBy(item);
    return (
      <li key={item.id} className={styles.card}>
        {fan && (
          <span
            className={styles.face}
            role="img"
            aria-label={`${josa(getPestAnimal(fan).label, '이', '가')} 좋아해요`}
          >
            <PixelPet animal={fan} headOnly size={24} />
          </span>
        )}
        <span className={styles.art} aria-hidden="true">
          <RewardArt reward={item} size={48} />
        </span>
        <span className={styles.name}>{item.name}</span>
        {action}
      </li>
    );
  };

  const placeButton = (item: Reward, label = '놓기'): ReactElement => {
    const cell = placedCell.get(item.id);
    // 놓인 물건은 빼기(칸이 비고, 다시 놓기로 다른 칸에 옮길 수 있다).
    return cell !== undefined ? (
      <button
        type="button"
        className={styles.unplace}
        aria-label={`${item.name} 빼기, 칸 ${cell + 1}`}
        onClick={() => unplaceItem(cell)}
      >
        빼기
      </button>
    ) : (
      <button
        type="button"
        className={styles.place}
        aria-label={`${item.name} ${label}`}
        onClick={() => {
          // 칸을 고르는 동안에는 안내 줄이 앞 칸을 가리지 않게 산 알림도 걷는다.
          setBought(undefined);
          onPlace(item);
        }}
      >
        {label}
      </button>
    );
  };

  // 탭: 닫혀 있으면 그 탭으로 열고, 열린 탭을 다시 누르면 닫는다(Y4).
  const pickTab = (next: ShelfTab): void => {
    if (!open) {
      onTab(next);
      onOpen(true);
    } else if (next === tab) onOpen(false);
    else onTab(next);
  };
  const label = TABS.find((item) => item.id === tab)!.label;

  const bubble = bought ? (
    <div className={styles.bubble} role="status">
      {josa(bought.name, '을', '를')} 샀어요
      <button
        type="button"
        className={styles.bubbleAction}
        onClick={() => {
          setBought(undefined);
          onPlace(bought);
        }}
      >
        바로 놓기
      </button>
    </div>
  ) : (
    status
  );

  return (
    <>
      <div
        className={styles.drawer}
        data-open={open}
        // 닫힌 시트의 카드 윗부분을 눌러도 연다(카드는 inert라 시트가 누름을 받는다, Y15).
        onClick={() => {
          if (!open) onOpen(true);
        }}
      >
        {bubble && (
          // 안내 줄의 버튼("다시", "바로 놓기")은 시트를 열지 않는다.
          <div
            className={styles.bubbleSlot}
            onClick={(event) => event.stopPropagation()}
          >
            {bubble}
          </div>
        )}
        <button
          type="button"
          className={styles.handle}
          aria-expanded={open}
          aria-controls="yard-sheet-panel"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(!open);
          }}
        >
          <span className={styles.grip} aria-hidden="true" />
          {label} · {open ? '내려서 마당 보기' : '올려서 보기'}
        </button>
        <div id="yard-sheet-panel" className={styles.panel} inert={!open}>
          {tab === 'mine' && (
            <ul className={styles.row} aria-label="내 물건">
              {owned.map((item) => card(item, placeButton(item)))}
            </ul>
          )}
          {tab === 'shop' && (
            <ul className={styles.row} aria-label="상점">
              {SHOP_ITEMS.map((item) =>
                ownedIds.has(item.id)
                  ? card(item, placeButton(item, '가짐 · 놓기'))
                  : card(
                      item,
                      <button
                        type="button"
                        className={styles.price}
                        data-short={progress.gold < SHOP_PRICE}
                        aria-label={`${item.name}, ${SHOP_PRICE}골드`}
                        onClick={() => setBuying(item)}
                      >
                        <span className={styles.coin} aria-hidden="true" />
                        {SHOP_PRICE}
                      </button>,
                    ),
              )}
            </ul>
          )}
          {tab === 'hats' && (
            <div className={styles.hats}>
              <HatRow animal={pet} />
            </div>
          )}
        </div>
      </div>
      <nav className={styles.bar} aria-label="놀이터 탭">
        <div
          role="tablist"
          className={styles.tabs}
          onKeyDown={(event) => {
            // 왼쪽·오른쪽 화살표로 탭을 옮긴다(끝에서 돌아간다, D23).
            const step =
              event.key === 'ArrowRight'
                ? 1
                : event.key === 'ArrowLeft'
                  ? -1
                  : 0;
            if (step === 0) return;
            event.preventDefault();
            const index = TABS.findIndex((item) => item.id === tab);
            const next = TABS[(index + step + TABS.length) % TABS.length]!;
            if (open) onTab(next.id);
            else pickTab(next.id);
            event.currentTarget
              .querySelector<HTMLElement>(`[data-tab="${next.id}"]`)
              ?.focus();
          }}
        >
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              data-tab={item.id}
              aria-selected={tab === item.id}
              tabIndex={tab === item.id ? 0 : -1}
              className={styles.tab}
              onClick={() => pickTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </nav>
      {buying && (
        <BuySheet
          item={buying}
          gold={progress.gold}
          onClose={() => setBuying(undefined)}
          onBuy={() => {
            const result = buyItem(buying.id);
            setBuying(undefined);
            if (result.ok) setBought(buying);
          }}
        />
      )}
    </>
  );
}

function BuySheet({
  item,
  gold,
  onBuy,
  onClose,
}: {
  item: Reward;
  gold: number;
  onBuy: () => void;
  onClose: () => void;
}): ReactElement {
  const sheetRef = useModalSheet(onClose);
  const short = SHOP_PRICE - gold;
  const fan = likedBy(item);
  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        ref={sheetRef}
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="buy-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <span className={styles.sheetArt} aria-hidden="true">
          <RewardArt reward={item} size={96} />
        </span>
        <h2 id="buy-title" className={styles.sheetTitle}>
          {josa(item.name, '을', '를')} {SHOP_PRICE}골드에 살까요?
        </h2>
        {fan && (
          <p className={styles.sheetNote}>
            {josa(getPestAnimal(fan).label, '이', '가')} 좋아해요
          </p>
        )}
        {short > 0 && (
          <p className={styles.short} role="status">
            골드 {short} 모자라요
          </p>
        )}
        <div className={styles.sheetActions}>
          <button type="button" className={styles.cancel} onClick={onClose}>
            취소
          </button>
          <button
            type="button"
            className={styles.buy}
            disabled={short > 0}
            onClick={onBuy}
          >
            사기
          </button>
        </div>
      </div>
    </div>
  );
}
