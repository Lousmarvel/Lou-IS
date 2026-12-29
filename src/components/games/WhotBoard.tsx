import React, { useState } from 'react';
import type { GameRoomDetail } from '../../types';

type WhotShape = 'circle' | 'triangle' | 'cross' | 'square' | 'star' | 'whot';

interface WhotCard {
  id: string;
  shape: WhotShape;
  number: number;
}

interface WhotBoardProps {
  room: GameRoomDetail;
  currentUserId: string | null;
  onMove: (payload: Record<string, unknown>) => Promise<void>;
  disabled: boolean;
}

const SHAPE_COLORS: Record<WhotShape, string> = {
  circle: '#7057F5',
  triangle: '#10B981',
  cross: '#EF4444',
  square: '#3B82F6',
  star: '#F59E0B',
  whot: '#202124',
};

const SHAPE_LABELS: Record<Exclude<WhotShape, 'whot'>, string> = {
  circle: 'Circle',
  triangle: 'Triangle',
  cross: 'Cross',
  square: 'Square',
  star: 'Star',
};

function ShapeSvg({ shape, size = 34 }: { shape: WhotShape; size?: number }) {
  const color = SHAPE_COLORS[shape];
  if (shape === 'circle') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="14" fill={color} />
      </svg>
    );
  }
  if (shape === 'triangle') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40">
        <polygon points="20,5 35,33 5,33" fill={color} />
      </svg>
    );
  }
  if (shape === 'cross') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40">
        <path d="M15 5h10v10h10v10H25v10H15V25H5V15h10z" fill={color} />
      </svg>
    );
  }
  if (shape === 'square') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40">
        <rect x="7" y="7" width="26" height="26" rx="4" fill={color} />
      </svg>
    );
  }
  if (shape === 'star') {
    return (
      <svg width={size} height={size} viewBox="0 0 40 40">
        <polygon
          points="20,4 24.8,14.2 36,15.4 27.6,23.1 29.9,34.2 20,28.6 10.1,34.2 12.4,23.1 4,15.4 15.2,14.2"
          fill={color}
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="15" fill="#7057F5" />
      <text x="20" y="25" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="800">
        W
      </text>
    </svg>
  );
}

function CardView({
  card,
  playable,
  onClick,
  size = 'md',
}: {
  card: WhotCard;
  playable?: boolean;
  onClick?: () => void;
  size?: 'md' | 'lg';
}) {
  const dims = size === 'lg' ? 'w-28 h-40' : 'w-20 h-28 sm:w-24 sm:h-34';
  const color = SHAPE_COLORS[card.shape];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`${dims} relative rounded-2xl bg-white border-2 flex flex-col items-center justify-center shadow-sm transition-all ${
        playable
          ? 'border-[#7057F5] ring-2 ring-[#7057F5]/30 -translate-y-1 hover:-translate-y-2.5 cursor-pointer'
          : onClick
            ? 'border-[#E6E4DB] opacity-75 hover:opacity-100 cursor-pointer'
            : 'border-[#E6E4DB] cursor-default'
      }`}
    >
      <span
        className="absolute top-2 left-2.5 text-[12px] font-extrabold leading-none"
        style={{ color: card.shape === 'whot' ? '#7057F5' : color }}
      >
        {card.number}
      </span>
      <ShapeSvg shape={card.shape} size={size === 'lg' ? 48 : 34} />
      <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-[#7A7A74]">
        {card.shape}
      </span>
      <span
        className="absolute bottom-2 right-2.5 text-[12px] font-extrabold leading-none rotate-180"
        style={{ color: card.shape === 'whot' ? '#7057F5' : color }}
      >
        {card.number}
      </span>
    </button>
  );
}

export const WhotBoard: React.FC<WhotBoardProps> = ({ room, currentUserId, onMove, disabled }) => {
  const [wildCardId, setWildCardId] = useState<string | null>(null);
  const st = (room.state ?? {}) as {
    topCard?: WhotCard | null;
    deckCount?: number;
    calledShape?: Exclude<WhotShape, 'whot'> | null;
    pendingPick?: number;
    pendingType?: 'pick2' | 'pick3' | null;
    lastAction?: string;
    handCounts?: Record<string, number>;
    myHand?: WhotCard[];
  };

  const isMyTurn = room.status === 'active' && room.turnUserId === currentUserId && !disabled;
  const topCard = st.topCard ?? null;
  const myHand = st.myHand ?? [];
  const opponents = room.players.filter((p) => p.id !== currentUserId);

  const isCardPlayable = (card: WhotCard) => {
    if (!topCard || !isMyTurn) return false;
    if ((st.pendingPick ?? 0) > 0) {
      if (st.pendingType === 'pick2') return card.number === 2;
      if (st.pendingType === 'pick3') return card.number === 5;
      return false;
    }
    if (card.number === 20 || card.shape === 'whot') return true;
    const matchShape = st.calledShape ?? topCard.shape;
    return card.shape === matchShape || card.number === topCard.number;
  };

  const handleCardClick = async (card: WhotCard) => {
    if (!isMyTurn || !isCardPlayable(card)) return;
    if (card.number === 20 || card.shape === 'whot') {
      setWildCardId(card.id);
      return;
    }
    await onMove({ action: 'play', cardId: card.id });
  };

  const handleChooseWildShape = async (shape: Exclude<WhotShape, 'whot'>) => {
    if (!wildCardId) return;
    const id = wildCardId;
    setWildCardId(null);
    await onMove({ action: 'play', cardId: id, chosenShape: shape });
  };

  return (
    <div className="space-y-5">
      {/* Opponents */}
      <div className="flex flex-wrap gap-3 justify-center">
        {opponents.map((opp) => {
          const count = st.handCounts?.[opp.id] ?? 0;
          const active = room.turnUserId === opp.id && room.status === 'active';
          return (
            <div
              key={opp.id}
              className={`px-4 py-2.5 rounded-2xl border bg-white flex items-center gap-3 ${
                active ? 'border-[#7057F5] ring-2 ring-[#7057F5]/20' : 'border-[#E6E4DB]'
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-[#7057F5]/15 text-[#7057F5] font-bold text-sm flex items-center justify-center">
                {opp.displayName.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <div className="text-[13px] font-semibold text-[#202124]">{opp.displayName}</div>
                <div className="text-[11.5px] text-[#7A7A74]">{count} {count === 1 ? 'card' : 'cards'} left</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Table center */}
      <div className="rounded-3xl bg-[#F2F1EB] border border-[#E6E4DB] p-6 sm:p-8 flex flex-col items-center gap-4">
        <div className="flex items-center gap-6 sm:gap-10">
          <button
            type="button"
            disabled={!isMyTurn}
            onClick={() => onMove({ action: 'draw' })}
            className={`w-28 h-40 rounded-2xl border-2 border-dashed border-[#7057F5]/50 bg-[#7057F5]/10 flex flex-col items-center justify-center gap-1.5 transition-all ${
              isMyTurn ? 'hover:bg-[#7057F5]/20 cursor-pointer' : 'opacity-60 cursor-default'
            }`}
          >
            <span className="text-[13px] font-bold text-[#7057F5]">Market</span>
            <span className="text-[11px] text-[#5C5F66]">{st.deckCount ?? 0} cards</span>
            {(st.pendingPick ?? 0) > 0 && isMyTurn && (
              <span className="mt-1 px-2 py-0.5 rounded-lg bg-red-500 text-white text-[11px] font-bold">
                Pick +{st.pendingPick}
              </span>
            )}
          </button>

          {topCard && <CardView card={topCard} size="lg" />}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 text-[12.5px]">
          {st.calledShape && (
            <span className="px-3 py-1 rounded-xl bg-[#7057F5] text-white font-semibold inline-flex items-center gap-1.5">
              Demanded: {SHAPE_LABELS[st.calledShape]}
            </span>
          )}
          {(st.pendingPick ?? 0) > 0 && (
            <span className="px-3 py-1 rounded-xl bg-red-500/15 text-red-600 font-semibold">
              Penalty active: Pick {st.pendingPick} ({st.pendingType === 'pick2' ? 'play 2' : 'play 5'} or draw)
            </span>
          )}
          {st.lastAction && <span className="text-[#5C5F66]">{st.lastAction}</span>}
        </div>
      </div>

      {/* Wild Shape Chooser */}
      {wildCardId && (
        <div className="rounded-2xl bg-white border border-[#7057F5] p-4 space-y-3 text-center">
          <div className="text-[13.5px] font-semibold text-[#202124]">Choose the next shape for WHOT! 20</div>
          <div className="flex flex-wrap justify-center gap-2">
            {(['circle', 'triangle', 'cross', 'square', 'star'] as Array<Exclude<WhotShape, 'whot'>>).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => handleChooseWildShape(s)}
                className="px-3.5 py-2 rounded-xl border border-[#E6E4DB] hover:border-[#7057F5] bg-[#FAFAF7] inline-flex items-center gap-2 text-[13px] font-medium text-[#202124]"
              >
                <ShapeSvg shape={s} size={18} />
                {SHAPE_LABELS[s]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setWildCardId(null)}
              className="px-3 py-2 rounded-xl text-[12.5px] text-[#7A7A74] hover:text-[#202124]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Player Hand */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[12.5px]">
          <span className="font-semibold text-[#202124]">
            Your hand ({myHand.length}) {isMyTurn ? '— Your turn!' : ''}
          </span>
          <span className="text-[#7A7A74]">1=Hold on · 2=Pick 2 · 5=Pick 3 · 8=Suspend · 14=General Market · 20=WHOT!</span>
        </div>
        <div className="flex flex-wrap gap-2.5 justify-center py-2">
          {myHand.map((card) => (
            <CardView
              key={card.id}
              card={card}
              playable={isCardPlayable(card)}
              onClick={() => handleCardClick(card)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
