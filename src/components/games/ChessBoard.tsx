import React, { useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import type { GameRoomDetail } from '../../types';

interface ChessBoardProps {
  room: GameRoomDetail;
  currentUserId: string | null;
  onMove: (payload: Record<string, unknown>) => Promise<void>;
  disabled: boolean;
}

const PIECE_UNICODE: Record<string, string> = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚',
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export const ChessBoard: React.FC<ChessBoardProps> = ({ room, currentUserId, onMove, disabled }) => {
  const st = (room.state ?? {}) as {
    fen?: string;
    history?: string[];
    lastMove?: { from: string; to: string; san: string } | null;
    whiteId?: string;
    blackId?: string;
  };
  const [selected, setSelected] = useState<string | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: string; to: string } | null>(null);

  const fen = st.fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const amBlack = currentUserId !== null && st.blackId === currentUserId;
  const myColor = amBlack ? 'b' : 'w';
  const isMyTurn = room.status === 'active' && room.turnUserId === currentUserId && !disabled;

  const legalTargets = useMemo(() => {
    if (!selected || !isMyTurn) return new Set<string>();
    const moves = chess.moves({ square: selected as Square, verbose: true });
    return new Set(moves.map((m) => m.to));
  }, [chess, selected, isMyTurn]);

  const displayRanks = amBlack ? [...RANKS].reverse() : RANKS;
  const displayFiles = amBlack ? [...FILES].reverse() : FILES;

  const handleSquareClick = async (sq: string) => {
    if (!isMyTurn) return;
    if (selected && legalTargets.has(sq)) {
      const piece = chess.get(selected as Square);
      const isPromo =
        piece?.type === 'p' && ((piece.color === 'w' && sq[1] === '8') || (piece.color === 'b' && sq[1] === '1'));
      if (isPromo) {
        setPendingPromo({ from: selected, to: sq });
        return;
      }
      const from = selected;
      setSelected(null);
      await onMove({ from, to: sq });
      return;
    }
    const piece = chess.get(sq as Square);
    if (piece && piece.color === myColor) {
      setSelected(sq === selected ? null : sq);
    } else {
      setSelected(null);
    }
  };

  const handlePromote = async (promo: string) => {
    if (!pendingPromo) return;
    const { from, to } = pendingPromo;
    setPendingPromo(null);
    setSelected(null);
    await onMove({ from, to, promotion: promo });
  };

  const inCheck = chess.inCheck();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_220px] gap-5 items-start">
      <div className="space-y-3">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-semibold text-[#202124]">
            Playing as <span className="capitalize">{myColor === 'w' ? 'White' : 'Black'}</span>
            {inCheck && <span className="ml-2 px-2 py-0.5 rounded-lg bg-red-500 text-white text-[11px] font-bold">CHECK</span>}
          </span>
          {st.lastMove && (
            <span className="text-[#7A7A74]">Last move: <strong className="text-[#202124]">{st.lastMove.san}</strong></span>
          )}
        </div>

        <div className="w-full max-w-[460px] mx-auto aspect-square rounded-2xl overflow-hidden border-2 border-[#E6E4DB] shadow-sm grid grid-cols-8 grid-rows-8 select-none">
          {displayRanks.map((rank, rIdx) =>
            displayFiles.map((file, fIdx) => {
              const sq = `${file}${rank}`;
              const piece = chess.get(sq as Square);
              const isDark = (FILES.indexOf(file) + Number(rank)) % 2 === 0;
              const isSel = selected === sq;
              const isTarget = legalTargets.has(sq);
              const isLast = st.lastMove && (st.lastMove.from === sq || st.lastMove.to === sq);

              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => handleSquareClick(sq)}
                  className={`relative flex items-center justify-center text-[28px] sm:text-[36px] leading-none transition-colors ${
                    isSel
                      ? 'bg-[#7057F5]/65'
                      : isLast
                        ? isDark
                          ? 'bg-[#7057F5]/35'
                          : 'bg-[#C7F36B]/55'
                        : isDark
                          ? 'bg-[#6F7382]/55'
                          : 'bg-[#F2F1EB]'
                  }`}
                >
                  {fIdx === 0 && (
                    <span className="absolute top-0.5 left-1 text-[9px] font-semibold opacity-60 text-[#202124]">
                      {rank}
                    </span>
                  )}
                  {rIdx === 7 && (
                    <span className="absolute bottom-0.5 right-1 text-[9px] font-semibold opacity-60 text-[#202124]">
                      {file}
                    </span>
                  )}
                  {piece && (
                    <span
                      className={`drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)] ${
                        piece.color === 'w' ? 'text-white' : 'text-[#18181B]'
                      }`}
                    >
                      {PIECE_UNICODE[`${piece.color}${piece.type}`]}
                    </span>
                  )}
                  {isTarget && !piece && (
                    <span className="w-3.5 h-3.5 rounded-full bg-[#7057F5]/65" />
                  )}
                  {isTarget && piece && (
                    <span className="absolute inset-0.5 rounded-full border-4 border-[#7057F5]/75 pointer-events-none" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {pendingPromo && (
          <div className="max-w-[460px] mx-auto rounded-2xl bg-white border border-[#7057F5] p-3 flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[#202124]">Promote pawn to:</span>
            <div className="flex gap-1.5">
              {(['q', 'r', 'b', 'n'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handlePromote(p)}
                  className="w-9 h-9 rounded-xl bg-[#F2F1EB] hover:bg-[#7057F5] hover:text-white text-[20px] flex items-center justify-center"
                >
                  {PIECE_UNICODE[`${myColor}${p}`]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-[#F2F1EB] border border-[#E6E4DB] p-3.5 space-y-2 max-h-[380px] overflow-y-auto">
        <div className="text-[12px] font-semibold uppercase tracking-wide text-[#7A7A74]">Moves ({st.history?.length ?? 0})</div>
        {(st.history?.length ?? 0) === 0 ? (
          <div className="text-[12.5px] text-[#7A7A74]">No moves yet.</div>
        ) : (
          <div className="grid grid-cols-2 gap-1 text-[12.5px] font-mono text-[#202124]">
            {(st.history ?? []).map((san, idx) => (
              <div key={idx} className="px-2 py-1 rounded-lg bg-white">
                <span className="text-[#7A7A74] mr-1">{idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}.` : ''}</span>
                {san}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
