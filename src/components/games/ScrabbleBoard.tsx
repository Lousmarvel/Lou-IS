import React, { useState } from 'react';
import { RefreshCw, RotateCcw, Search, Send, Shuffle } from 'lucide-react';
import { api } from '../../lib/api';
import type { GameRoomDetail } from '../../types';

interface ScrabbleTile {
  id: string;
  letter: string;
  points: number;
}

interface PlacedCell {
  letter: string;
  points: number;
}

interface DraftPlacement {
  r: number;
  c: number;
  tileId: string;
  letter: string;
  points: number;
  isBlank: boolean;
}

interface ScrabbleBoardProps {
  room: GameRoomDetail;
  currentUserId: string | null;
  onMove: (payload: Record<string, unknown>) => Promise<void>;
  disabled: boolean;
}

const BONUS_STYLES: Record<string, string> = {
  TW: 'bg-[#EF4444]/20 text-[#DC2626]',
  DW: 'bg-[#F59E0B]/20 text-[#B45309]',
  TL: 'bg-[#3B82F6]/20 text-[#1D4ED8]',
  DL: 'bg-[#B9D8FF]/45 text-[#1E40AF]',
  ST: 'bg-[#7057F5]/25 text-[#7057F5]',
};

export const ScrabbleBoard: React.FC<ScrabbleBoardProps> = ({ room, currentUserId, onMove, disabled }) => {
  const st = (room.state ?? {}) as {
    board?: Array<Array<PlacedCell | null>>;
    bonusGrid?: string[][];
    bagCount?: number;
    scores?: Record<string, number>;
    rackCounts?: Record<string, number>;
    myRack?: ScrabbleTile[];
    lastAction?: string;
  };
  const board = st.board ?? Array.from({ length: 15 }, () => Array<PlacedCell | null>(15).fill(null));
  const bonusGrid = st.bonusGrid ?? Array.from({ length: 15 }, () => Array<string>(15).fill(''));
  const myRack = st.myRack ?? [];
  const isMyTurn = room.status === 'active' && room.turnUserId === currentUserId && !disabled;

  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<DraftPlacement[]>([]);
  const [rackOrder, setRackOrder] = useState<string[]>([]);
  const [wordQuery, setWordQuery] = useState('');
  const [wordResult, setWordResult] = useState<{ word: string; valid: boolean } | null>(null);
  const [blankPending, setBlankPending] = useState<{ r: number; c: number; tile: ScrabbleTile } | null>(null);
  const [blankLetter, setBlankLetter] = useState('E');

  const orderedRack = [...myRack].sort((a, b) => {
    const ia = rackOrder.indexOf(a.id);
    const ib = rackOrder.indexOf(b.id);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });

  const usedTileIds = new Set(drafts.map((d) => d.tileId));

  const handleCellClick = (r: number, c: number) => {
    if (!isMyTurn) return;
    const existingDraft = drafts.find((d) => d.r === r && d.c === c);
    if (existingDraft) {
      setDrafts((prev) => prev.filter((d) => !(d.r === r && d.c === c)));
      return;
    }
    if (board[r][c] || !selectedTileId) return;
    const tile = myRack.find((t) => t.id === selectedTileId);
    if (!tile || usedTileIds.has(tile.id)) return;
    if (tile.letter === '_') {
      setBlankPending({ r, c, tile });
      return;
    }
    setDrafts((prev) => [...prev, { r, c, tileId: tile.id, letter: tile.letter, points: tile.points, isBlank: false }]);
    setSelectedTileId(null);
  };

  const confirmBlank = () => {
    if (!blankPending) return;
    const clean = blankLetter.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1) || 'E';
    setDrafts((prev) => [
      ...prev,
      { r: blankPending.r, c: blankPending.c, tileId: blankPending.tile.id, letter: clean, points: 0, isBlank: true },
    ]);
    setBlankPending(null);
    setSelectedTileId(null);
  };

  const handlePlay = async () => {
    if (drafts.length === 0) return;
    const payload = {
      action: 'play',
      placements: drafts.map((d) => ({
        r: d.r,
        c: d.c,
        tileId: d.tileId,
        blankLetter: d.isBlank ? d.letter : undefined,
      })),
    };
    await onMove(payload);
    setDrafts([]);
    setSelectedTileId(null);
  };

  const handleExchange = async () => {
    if (myRack.length === 0) return;
    const ids = drafts.length > 0 ? drafts.map((d) => d.tileId) : selectedTileId ? [selectedTileId] : myRack.slice(0, 2).map((t) => t.id);
    setDrafts([]);
    setSelectedTileId(null);
    await onMove({ action: 'exchange', tileIds: ids });
  };

  const handleShuffle = () => {
    const ids = myRack.map((t) => t.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setRackOrder(ids);
  };

  const handleCheckWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wordQuery.trim()) return;
    try {
      const res = await api.checkWord(wordQuery);
      setWordResult(res);
    } catch {
      setWordResult(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Scores */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {room.players.map((p) => {
            const active = room.turnUserId === p.id && room.status === 'active';
            return (
              <div
                key={p.id}
                className={`px-3.5 py-2 rounded-2xl border bg-white text-[13px] flex items-center gap-2 ${
                  active ? 'border-[#7057F5] ring-2 ring-[#7057F5]/20' : 'border-[#E6E4DB]'
                }`}
              >
                <span className="font-semibold text-[#202124]">{p.displayName}</span>
                <span className="font-bold text-[#7057F5]">{st.scores?.[p.id] ?? 0}</span>
              </div>
            );
          })}
        </div>
        <span className="text-[12.5px] text-[#7A7A74]">Bag: <strong className="text-[#202124]">{st.bagCount ?? 0}</strong> tiles</span>
      </div>

      {st.lastAction && <div className="text-[12.5px] text-[#5C5F66] text-center">{st.lastAction}</div>}

      {/* 15x15 Board */}
      <div className="overflow-x-auto pb-1">
        <div className="w-[465px] sm:w-[540px] mx-auto grid grid-cols-15 gap-[2px] p-1.5 rounded-2xl bg-[#E6E4DB] border border-[#E6E4DB]">
          {board.map((row, r) =>
            row.map((cell, c) => {
              const draft = drafts.find((d) => d.r === r && d.c === c);
              const bonus = bonusGrid[r]?.[c] || '';
              const showLetter = draft?.letter ?? cell?.letter;
              const showPts = draft ? draft.points : cell?.points;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  className={`aspect-square rounded-[4px] flex items-center justify-center relative text-[11px] sm:text-[13px] font-extrabold transition-all ${
                    draft
                      ? 'bg-[#C7F36B] text-[#202124] ring-1 ring-[#202124]'
                      : cell
                        ? 'bg-[#F5EBD6] text-[#202124]'
                        : BONUS_STYLES[bonus] || 'bg-[#FAFAF7] text-[#7A7A74]'
                  }`}
                >
                  {showLetter ? (
                    <>
                      <span>{showLetter}</span>
                      <span className="absolute bottom-[1px] right-[2px] text-[7px] font-semibold leading-none opacity-75">
                        {showPts}
                      </span>
                    </>
                  ) : (
                    <span className="text-[7px] sm:text-[8px] font-bold tracking-tight">
                      {bonus === 'ST' ? '★' : bonus}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Blank tile prompt */}
      {blankPending && (
        <div className="max-w-sm mx-auto rounded-2xl bg-white border border-[#7057F5] p-3 flex items-center gap-2">
          <span className="text-[12.5px] font-medium text-[#202124]">Blank tile letter:</span>
          <input
            value={blankLetter}
            onChange={(e) => setBlankLetter(e.target.value.toUpperCase().slice(0, 1))}
            className="w-12 px-2 py-1 rounded-xl border border-[#E6E4DB] bg-[#FAFAF7] text-center font-bold uppercase text-[#202124]"
          />
          <button
            type="button"
            onClick={confirmBlank}
            className="px-3 py-1 rounded-xl bg-[#7057F5] text-white text-[12px] font-semibold"
          >
            Place
          </button>
          <button
            type="button"
            onClick={() => setBlankPending(null)}
            className="px-2 py-1 text-[12px] text-[#7A7A74]"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Player Rack */}
      <div className="rounded-2xl bg-[#F2F1EB] border border-[#E6E4DB] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {orderedRack.map((tile) => {
            const used = usedTileIds.has(tile.id);
            const selected = selectedTileId === tile.id;
            return (
              <button
                key={tile.id}
                type="button"
                disabled={used || !isMyTurn}
                onClick={() => setSelectedTileId(selected ? null : tile.id)}
                className={`w-11 h-12 rounded-xl border-2 relative flex items-center justify-center text-[17px] font-extrabold transition-all ${
                  used
                    ? 'opacity-25 bg-white border-[#E6E4DB]'
                    : selected
                      ? 'bg-[#7057F5] text-white border-[#7057F5] -translate-y-1'
                      : 'bg-white text-[#202124] border-[#E6E4DB] hover:border-[#7057F5]'
                }`}
              >
                {tile.letter === '_' ? '★' : tile.letter}
                <span className="absolute bottom-0.5 right-1 text-[8.5px] font-semibold opacity-75">
                  {tile.points}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={!isMyTurn || drafts.length === 0}
            onClick={handlePlay}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7057F5] hover:bg-[#5A40E6] disabled:opacity-40 text-white text-[13px] font-semibold"
          >
            <Send className="w-3.5 h-3.5" />
            Play Word ({drafts.length})
          </button>
          <button
            type="button"
            onClick={() => setDrafts([])}
            disabled={drafts.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E6E4DB] disabled:opacity-40 text-[12.5px] text-[#202124]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Recall
          </button>
          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E6E4DB] text-[12.5px] text-[#202124]"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle
          </button>
          <button
            type="button"
            disabled={!isMyTurn || (st.bagCount ?? 0) === 0}
            onClick={handleExchange}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E6E4DB] disabled:opacity-40 text-[12.5px] text-[#202124]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Swap
          </button>
          <button
            type="button"
            disabled={!isMyTurn}
            onClick={() => {
              setDrafts([]);
              onMove({ action: 'pass' });
            }}
            className="px-3 py-2 rounded-xl bg-white border border-[#E6E4DB] disabled:opacity-40 text-[12.5px] text-[#5C5F66]"
          >
            Pass
          </button>
        </div>

        <form onSubmit={handleCheckWord} className="flex items-center justify-center gap-2 pt-1">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7A7A74] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={wordQuery}
              onChange={(e) => {
                setWordQuery(e.target.value);
                setWordResult(null);
              }}
              placeholder="Check dictionary word..."
              className="pl-8 pr-3 py-1.5 rounded-xl bg-white border border-[#E6E4DB] text-[12.5px] text-[#202124] w-48"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-xl bg-[#202124] text-white text-[12px] font-medium"
          >
            Verify
          </button>
          {wordResult && (
            <span className={`text-[12px] font-semibold ${wordResult.valid ? 'text-emerald-600' : 'text-red-500'}`}>
              {wordResult.word}: {wordResult.valid ? 'Valid' : 'Not found'}
            </span>
          )}
        </form>
      </div>
    </div>
  );
};
