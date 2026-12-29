import React, { useMemo, useState } from 'react';
import type { GameRoomDetail } from '../../types';

type CheckerCell = null | 'r' | 'R' | 'b' | 'B';

interface CheckersBoardProps {
  room: GameRoomDetail;
  currentUserId: string | null;
  onMove: (payload: Record<string, unknown>) => Promise<void>;
  disabled: boolean;
}

export const CheckersBoard: React.FC<CheckersBoardProps> = ({ room, currentUserId, onMove, disabled }) => {
  const st = (room.state ?? {}) as {
    board?: CheckerCell[][];
    redId?: string;
    blackId?: string;
    chainPos?: [number, number] | null;
    lastMove?: string;
  };
  const [selected, setSelected] = useState<[number, number] | null>(null);

  const board = st.board ?? Array.from({ length: 8 }, () => Array<CheckerCell>(8).fill(null));
  const amRed = currentUserId === st.redId;
  const isMyTurn = room.status === 'active' && room.turnUserId === currentUserId && !disabled;

  const isMine = (cell: CheckerCell) => {
    if (!cell) return false;
    return amRed ? cell === 'r' || cell === 'R' : cell === 'b' || cell === 'B';
  };

  const validTargets = useMemo(() => {
    const out = new Set<string>();
    if (!isMyTurn) return out;
    const active = st.chainPos ?? selected;
    if (!active) return out;
    const [r, c] = active;
    const cell = board[r]?.[c];
    if (!cell || !isMine(cell)) return out;
    const dirs: Array<[number, number]> =
      cell === 'R' || cell === 'B'
        ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
        : cell === 'r'
          ? [[-1, -1], [-1, 1]]
          : [[1, -1], [1, 1]];

    const jumps: string[] = [];
    const steps: string[] = [];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && !board[nr][nc] && !st.chainPos) {
        steps.push(`${nr},${nc}`);
      }
      const jr = r + dr * 2;
      const jc = c + dc * 2;
      if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !board[jr][jc]) {
        const mid = board[nr]?.[nc];
        if (mid && !isMine(mid)) jumps.push(`${jr},${jc}`);
      }
    }
    const list = jumps.length > 0 ? jumps : st.chainPos ? [] : steps;
    for (const k of list) out.add(k);
    return out;
  }, [board, selected, st.chainPos, isMyTurn, amRed]);

  const handleSquare = async (r: number, c: number) => {
    if (!isMyTurn) return;
    const active = st.chainPos ?? selected;
    if (active && validTargets.has(`${r},${c}`)) {
      const [fromR, fromC] = active;
      setSelected(null);
      await onMove({ fromR, fromC, toR: r, toC: c });
      return;
    }
    if (st.chainPos) return;
    if (isMine(board[r][c])) {
      setSelected(selected && selected[0] === r && selected[1] === c ? null : [r, c]);
    } else {
      setSelected(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <span className="font-semibold text-[#202124]">
          Playing as {amRed ? 'Violet/Red' : 'Charcoal'}
          {st.chainPos && isMyTurn && (
            <span className="ml-2 px-2 py-0.5 rounded-lg bg-[#7057F5] text-white text-[11px] font-bold">
              Multi-jump required!
            </span>
          )}
        </span>
        {st.lastMove && <span className="text-[#7A7A74]">{st.lastMove}</span>}
      </div>

      <div className="w-full max-w-[440px] mx-auto aspect-square rounded-2xl overflow-hidden border-2 border-[#E6E4DB] shadow-sm grid grid-cols-8 grid-rows-8 select-none">
        {board.map((row, r) =>
          row.map((cell, c) => {
            const dark = (r + c) % 2 === 1;
            const active = (st.chainPos && st.chainPos[0] === r && st.chainPos[1] === c) || (selected && selected[0] === r && selected[1] === c);
            const target = validTargets.has(`${r},${c}`);
            const isKing = cell === 'R' || cell === 'B';
            const isRedPiece = cell === 'r' || cell === 'R';
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => handleSquare(r, c)}
                className={`relative flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-[#7057F5]/65'
                    : target
                      ? 'bg-[#C7F36B]/55'
                      : dark
                        ? 'bg-[#545764]/65'
                        : 'bg-[#F2F1EB]'
                }`}
              >
                {cell && (
                  <div
                    className={`w-[74%] h-[74%] rounded-full border-2 shadow-md flex items-center justify-center text-[13px] font-extrabold ${
                      isRedPiece
                        ? 'bg-[#7057F5] border-white/80 text-white'
                        : 'bg-[#1D1B29] border-white/60 text-white'
                    }`}
                  >
                    {isKing ? '♛' : ''}
                  </div>
                )}
                {target && !cell && (
                  <span className="w-3.5 h-3.5 rounded-full bg-[#7057F5]" />
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
