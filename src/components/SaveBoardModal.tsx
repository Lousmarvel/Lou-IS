import { useEffect, useState } from 'react';
import { Bookmark, Check, Lock, Plus, X } from 'lucide-react';
import { api } from '../lib/api';
import type { Board, SaveTarget } from '../types';
import { SafeImage } from './SafeImage';

interface SaveBoardModalProps {
  target: SaveTarget | null;
  onClose: () => void;
  onUpdated: (target: SaveTarget, savedBoardIds: string[]) => void;
  onToast: (message: string) => void;
}

function isIncludedInBoard(board: Board, target: SaveTarget): boolean {
  if (target.type === 'pin') return board.pinIds.includes(target.id);
  return (board.savedItems ?? []).some((s) => s.type === target.type && s.itemId === target.id);
}

export function SaveBoardModal({ target, onClose, onUpdated, onToast }: SaveBoardModalProps) {
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setLoading(true);
    setError(null);
    api
      .listBoards(true)
      .then((res) => setBoards(res.items))
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load collections.'))
      .finally(() => setLoading(false));
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  if (!target) return null;

  const toggleBoard = async (board: Board) => {
    setError(null);
    try {
      const res = await api.toggleItemInBoard(board.id, target.type, target.id);
      const nextBoards = boards.map((b) => (b.id === board.id ? res.board : b));
      setBoards(nextBoards);
      const nextSavedIds = nextBoards.filter((b) => isIncludedInBoard(b, target)).map((b) => b.id);
      onUpdated(target, nextSavedIds);
      onToast(res.saved ? `Saved to ${board.name}` : `Removed from ${board.name}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update collection.');
    }
  };

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2) return;
    setCreating(true);
    setError(null);
    try {
      const created = await api.createBoard({ name: newName.trim(), isPublic });
      const toggleRes = await api.toggleItemInBoard(created.board.id, target.type, target.id);
      const nextBoards = [toggleRes.board, ...boards];
      setBoards(nextBoards);
      setNewName('');
      const nextSavedIds = nextBoards.filter((b) => isIncludedInBoard(b, target)).map((b) => b.id);
      onUpdated(target, nextSavedIds);
      onToast(`Saved to new collection "${created.board.name}"`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create collection.');
    } finally {
      setCreating(false);
    }
  };

  const typeLabel =
    target.type === 'pin'
      ? 'Visual'
      : target.type === 'thought'
        ? 'Thought'
        : target.type === 'question'
          ? 'Question'
          : target.type === 'answer'
            ? 'Answer'
            : 'Brainstorm';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-board-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E6E6E2] overflow-hidden shadow-xl animate-fade-in">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#E6E6E2]">
          <div className="flex items-center gap-3 min-w-0">
            {target.thumbnailUrl ? (
              <SafeImage
                src={target.thumbnailUrl}
                alt={target.title}
                className="h-10 w-10 rounded-lg object-cover shrink-0 bg-[#F6F6F4]"
              />
            ) : (
              <div className="h-10 w-10 rounded-lg bg-[#EEF5F2] text-[#1B4D3E] flex items-center justify-center shrink-0">
                <Bookmark className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <h2 id="save-board-title" className="text-sm font-semibold text-[#141413]">
                Save {typeLabel} to Collection
              </h2>
              <p className="text-xs text-[#575753] truncate">{target.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#575753] hover:text-[#141413] rounded-lg hover:bg-[#F6F6F4]"
            aria-label="Close save dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="px-3 py-2 text-xs text-[#8F1D1D] bg-[#FBF2F2] border border-[#ECCACA] rounded-lg">
              {error}
            </div>
          )}

          {loading ? (
            <p className="text-sm text-[#575753] py-4 text-center">Loading your collections...</p>
          ) : boards.length === 0 ? (
            <p className="text-sm text-[#575753] py-2">
              You have no collections yet. Create one below to save this resource.
            </p>
          ) : (
            <div className="max-h-60 overflow-y-auto divide-y divide-[#E6E6E2] border border-[#E6E6E2] rounded-xl">
              {boards.map((board) => {
                const isIncluded = isIncludedInBoard(board, target);
                const count = board.totalItemsCount ?? board.pinsCount;
                return (
                  <button
                    key={board.id}
                    type="button"
                    onClick={() => toggleBoard(board)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#F6F6F4] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-[#141413] truncate">
                          {board.name}
                        </span>
                        {!board.isPublic && <Lock className="h-3 w-3 text-[#7A7A74] shrink-0" />}
                      </div>
                      <p className="text-xs text-[#575753] tabular-nums">
                        {count} {count === 1 ? 'item' : 'items'}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                        isIncluded
                          ? 'bg-[#141413] text-white'
                          : 'bg-[#F6F6F4] text-[#141413] border border-[#E6E6E2]'
                      }`}
                    >
                      {isIncluded ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Saved
                        </>
                      ) : (
                        'Save'
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <form onSubmit={handleCreateBoard} className="pt-2 border-t border-[#E6E6E2] space-y-3">
            <label htmlFor="new-board-input" className="block text-xs font-medium text-[#141413]">
              Create a new collection
            </label>
            <div className="flex gap-2">
              <input
                id="new-board-input"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Architecture Research"
                className="flex-1 min-w-0 px-3 py-2 text-sm border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
              />
              <button
                type="submit"
                disabled={creating || newName.trim().length < 2}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-sm font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Create
              </button>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[#575753]">
              <input
                type="checkbox"
                checked={!isPublic}
                onChange={(e) => setIsPublic(!e.target.checked)}
                className="rounded border-[#E6E6E2] accent-[#1B4D3E]"
              />
              Keep this collection private
            </label>
          </form>
        </div>
      </div>
    </div>
  );
}
