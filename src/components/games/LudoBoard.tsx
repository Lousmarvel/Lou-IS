import React from 'react';
import { Dices } from 'lucide-react';
import type { GameRoomDetail } from '../../types';

interface LudoBoardProps {
  room: GameRoomDetail;
  currentUserId: string | null;
  onMove: (payload: Record<string, unknown>) => Promise<void>;
  disabled: boolean;
}

const SEAT_COLORS = [
  { name: 'Violet', bg: '#7057F5', soft: '#7057F522' },
  { name: 'Lime', bg: '#65A30D', soft: '#C7F36B55' },
  { name: 'Sky', bg: '#2563EB', soft: '#B9D8FF55' },
  { name: 'Coral', bg: '#DC2626', soft: '#FCA5A544' },
];

// 52-square ring mapped onto a clean 15x15 Ludo grid
const RING_COORDS: Array<[number, number]> = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];

const HOME_STRETCH_COORDS: Record<number, Array<[number, number]>> = {
  0: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  13: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
  26: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  39: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
};

const YARD_SLOTS: Record<number, Array<[number, number]>> = {
  0: [[2, 2], [2, 3], [3, 2], [3, 3]],
  13: [[2, 11], [2, 12], [3, 11], [3, 12]],
  26: [[11, 11], [11, 12], [12, 11], [12, 12]],
  39: [[11, 2], [11, 3], [12, 2], [12, 3]],
};

const SAFE_GLOBALS = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export const LudoBoard: React.FC<LudoBoardProps> = ({ room, currentUserId, onMove, disabled }) => {
  const st = (room.state ?? {}) as {
    tokens?: Record<string, number[]>;
    offsets?: Record<string, number>;
    dice?: number | null;
    mustMove?: boolean;
    lastAction?: string;
  };
  const tokensMap = st.tokens ?? {};
  const offsetsMap = st.offsets ?? {};
  const isMyTurn = room.status === 'active' && room.turnUserId === currentUserId && !disabled;
  const dice = st.dice ?? null;
  const mustMove = Boolean(st.mustMove);

  const canMoveToken = (pos: number) => {
    if (!isMyTurn || !mustMove || dice === null) return false;
    if (pos === -1) return dice === 6;
    if (pos >= 56) return false;
    return pos + dice <= 56;
  };

  const tokenCoord = (playerId: string, tokenIdx: number, pos: number): [number, number] | null => {
    const offset = offsetsMap[playerId] ?? 0;
    if (pos === -1) return YARD_SLOTS[offset]?.[tokenIdx] ?? [2, 2];
    if (pos >= 0 && pos <= 50) return RING_COORDS[(offset + pos) % 52];
    if (pos >= 51 && pos <= 56) return HOME_STRETCH_COORDS[offset]?.[pos - 51] ?? [7, 7];
    return null;
  };

  // Group all tokens onto grid cell keys
  const occupants = new Map<string, Array<{ playerId: string; tokenIdx: number; seat: number; pos: number; movable: boolean }>>();
  room.players.forEach((p, idx) => {
    const list = tokensMap[p.id] ?? [-1, -1, -1, -1];
    list.forEach((pos, tIdx) => {
      const coord = tokenCoord(p.id, tIdx, pos);
      if (!coord) return;
      const key = `${coord[0]},${coord[1]}`;
      const arr = occupants.get(key) ?? [];
      arr.push({
        playerId: p.id,
        tokenIdx: tIdx,
        seat: idx,
        pos,
        movable: p.id === currentUserId && canMoveToken(pos),
      });
      occupants.set(key, arr);
    });
  });

  const cellStyle = (r: number, c: number): React.CSSProperties => {
    // 4 yards
    if (r < 6 && c < 6) return { backgroundColor: SEAT_COLORS[0].soft };
    const topRightActive = room.players.some((p) => offsetsMap[p.id] === 13);
    const botRightActive = room.players.some((p) => offsetsMap[p.id] === 26);
    const botLeftActive = room.players.some((p) => offsetsMap[p.id] === 39);
    if (r < 6 && c > 8) return { backgroundColor: topRightActive ? SEAT_COLORS[1].soft : 'transparent' };
    if (r > 8 && c > 8) return { backgroundColor: botRightActive ? SEAT_COLORS[2 % SEAT_COLORS.length].soft : 'transparent' };
    if (r > 8 && c < 6) return { backgroundColor: botLeftActive ? SEAT_COLORS[3].soft : 'transparent' };
    // Center finish
    if (r >= 6 && r <= 8 && c >= 6 && c <= 8) return { backgroundColor: '#7057F533' };
    // Home stretches
    if (r === 7 && c >= 1 && c <= 5) return { backgroundColor: SEAT_COLORS[0].soft };
    if (c === 7 && r >= 1 && r <= 5) return { backgroundColor: SEAT_COLORS[1].soft };
    if (r === 7 && c >= 9 && c <= 13) return { backgroundColor: SEAT_COLORS[2].soft };
    if (c === 7 && r >= 9 && r <= 13) return { backgroundColor: SEAT_COLORS[3].soft };
    return {};
  };

  const safeKeys = new Set(Array.from(SAFE_GLOBALS).map((idx) => `${RING_COORDS[idx][0]},${RING_COORDS[idx][1]}`));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {room.players.map((p, idx) => {
            const color = SEAT_COLORS[idx % SEAT_COLORS.length];
            const finished = (tokensMap[p.id] ?? []).filter((t) => t === 56).length;
            const active = room.turnUserId === p.id && room.status === 'active';
            return (
              <div
                key={p.id}
                className={`px-3 py-1.5 rounded-xl border text-[12.5px] flex items-center gap-2 bg-white ${
                  active ? 'border-[#7057F5] ring-2 ring-[#7057F5]/20' : 'border-[#E6E4DB]'
                }`}
              >
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: color.bg }} />
                <span className="font-semibold text-[#202124]">{p.displayName}</span>
                <span className="text-[#7A7A74]">{finished}/4 home</span>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!isMyTurn || mustMove}
          onClick={() => onMove({ action: 'roll' })}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#7057F5] hover:bg-[#5A40E6] disabled:opacity-40 text-white text-[13px] font-semibold transition-colors"
        >
          <Dices className="w-4 h-4" />
          {dice !== null && mustMove ? `Rolled ${dice} — pick token` : dice !== null ? `Roll Die (last: ${dice})` : 'Roll Die'}
        </button>
      </div>

      {st.lastAction && <div className="text-[12.5px] text-[#5C5F66] text-center">{st.lastAction}</div>}

      <div className="w-full max-w-[480px] mx-auto aspect-square rounded-2xl overflow-hidden border-2 border-[#E6E4DB] bg-white grid grid-cols-15 grid-rows-15">
        {Array.from({ length: 15 }).map((_, r) =>
          Array.from({ length: 15 }).map((__, c) => {
            const key = `${r},${c}`;
            const list = occupants.get(key) ?? [];
            const isSafe = safeKeys.has(key);
            const isTrack =
              RING_COORDS.some(([rr, cc]) => rr === r && cc === c) ||
              Object.values(HOME_STRETCH_COORDS).some((arr) => arr.some(([rr, cc]) => rr === r && cc === c));
            return (
              <div
                key={key}
                style={cellStyle(r, c)}
                className={`relative flex items-center justify-center ${
                  isTrack ? 'border border-[#E6E4DB]/70' : ''
                }`}
              >
                {isSafe && list.length === 0 && (
                  <span className="text-[10px] text-[#7A7A74]/60">★</span>
                )}
                {list.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-0.5 z-10">
                    {list.map((t) => {
                      const col = SEAT_COLORS[t.seat % SEAT_COLORS.length].bg;
                      return (
                        <button
                          key={`${t.playerId}-${t.tokenIdx}`}
                          type="button"
                          disabled={!t.movable}
                          onClick={() => onMove({ action: 'move', tokenIdx: t.tokenIdx })}
                          className={`${
                            list.length > 1 ? 'w-3.5 h-3.5' : 'w-[72%] h-[72%] min-w-[14px] min-h-[14px]'
                          } rounded-full border-2 border-white shadow-sm transition-transform ${
                            t.movable ? 'ring-2 ring-[#202124] animate-pulse scale-110 cursor-pointer' : 'cursor-default'
                          }`}
                          style={{ backgroundColor: col }}
                          title={t.movable ? 'Click to move this token' : undefined}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
