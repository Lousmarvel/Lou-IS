import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import type {
  Board,
  BrainstormSession,
  Pin,
  PublicUser,
  Question,
  SavedAnswerSummary,
  Thought,
} from '../types';
import { PinCard } from './PinCard';
import { SafeImage } from './SafeImage';

interface CollectionsViewProps {
  user: PublicUser | null;
  selectedBoardId: string | null;
  onSelectBoard: (boardId: string | null) => void;
  onOpenPin: (pinId: string) => void;
  onOpenThought: (thoughtId: string) => void;
  onOpenQuestion: (questionId: string) => void;
  onOpenBrainstorm: (sessionId: string) => void;
  onToggleLike: (pin: Pin) => void;
  onOpenSave: (pin: Pin) => void;
  onOpenProfile: (username: string) => void;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
}

function BoardMosaic({ images, alt }: { images: string[]; alt: string }) {
  return (
    <div className="grid grid-cols-2 grid-rows-2 gap-1 aspect-[4/3] rounded-xl overflow-hidden bg-[#F0EFEA]">
      {[0, 1, 2, 3].map((idx) =>
        images[idx] ? (
          <SafeImage
            key={`${alt}-${idx}`}
            src={images[idx]}
            alt={alt}
            className="h-full w-full object-cover"
          />
        ) : (
          <div key={`${alt}-${idx}`} className="bg-[#E8E7E2]" />
        )
      )}
    </div>
  );
}

export function CollectionsView({
  user,
  selectedBoardId,
  onSelectBoard,
  onOpenPin,
  onOpenThought,
  onOpenQuestion,
  onOpenBrainstorm,
  onToggleLike,
  onOpenSave,
  onOpenProfile,
  onRequireAuth,
  onToast,
}: CollectionsViewProps) {
  const [tab, setTab] = useState<'community' | 'mine'>(user ? 'mine' : 'community');
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [detail, setDetail] = useState<{
    board: Board;
    pins: Pin[];
    savedQuestions: Question[];
    savedAnswers: SavedAnswerSummary[];
    savedBrainstorms: BrainstormSession[];
    savedThoughts: Thought[];
  } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadBoards = async (activeTab: 'community' | 'mine') => {
    setLoading(true);
    try {
      const res = await api.listBoards(activeTab === 'mine' && Boolean(user));
      setBoards(res.items);
    } catch {
      setBoards([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user && tab === 'mine') setTab('community');
  }, [user, tab]);

  useEffect(() => {
    if (selectedBoardId) {
      setLoadingDetail(true);
      api
        .getBoardDetail(selectedBoardId)
        .then((res) => setDetail(res))
        .catch(() => setDetail(null))
        .finally(() => setLoadingDetail(false));
    } else {
      setDetail(null);
      void loadBoards(tab);
    }
  }, [selectedBoardId, tab, user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.createBoard({ name, description, isPublic });
      setName('');
      setDescription('');
      setIsPublic(true);
      setCreating(false);
      setTab('mine');
      setBoards((prev) => [res.board, ...prev]);
      onToast(`Collection "${res.board.name}" created.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create collection.');
    }
  };

  const handleDeleteBoard = async (boardId: string) => {
    try {
      await api.deleteBoard(boardId);
      onSelectBoard(null);
      setBoards((prev) => prev.filter((b) => b.id !== boardId));
      onToast('Collection deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete collection.');
    }
  };

  if (selectedBoardId) {
    const totalCount = detail
      ? detail.pins.length +
        detail.savedQuestions.length +
        detail.savedAnswers.length +
        detail.savedBrainstorms.length +
        detail.savedThoughts.length
      : 0;

    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        <button
          type="button"
          onClick={() => onSelectBoard(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C5F66] hover:text-[#202124]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Collections
        </button>

        {loadingDetail ? (
          <p className="text-sm text-[#5C5F66]">Loading collection...</p>
        ) : !detail ? (
          <p className="text-sm text-[#5C5F66]">Collection not found or is private.</p>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6E4DB]">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#5C5F66] mb-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(detail.board.ownerUsername || 'creator')}
                    className="hover:text-[#202124]"
                  >
                    @{detail.board.ownerUsername}
                  </button>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {totalCount} saved {totalCount === 1 ? 'item' : 'items'}
                  </span>
                  {!detail.board.isPublic && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-[#202124]">
                        <Lock className="h-3 w-3" /> Private
                      </span>
                    </>
                  )}
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#202124]">
                  {detail.board.name}
                </h1>
                {detail.board.description && (
                  <p className="mt-2 text-sm text-[#5C5F66] max-w-2xl">{detail.board.description}</p>
                )}
              </div>

              {user && user.id === detail.board.ownerId && (
                <button
                  type="button"
                  onClick={() => handleDeleteBoard(detail.board.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#8F1D1D] border border-[#ECCACA] rounded-lg hover:bg-[#FBF2F2] self-start"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Collection
                </button>
              )}
            </div>

            {totalCount === 0 && (
              <p className="text-sm text-[#5C5F66] py-12 text-center">
                No items saved in this collection yet. Save visual plates, questions, answers, or brainstorm sessions here.
              </p>
            )}

            {/* Saved Visuals */}
            {detail.pins.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-display text-xl font-semibold text-[#202124]">
                  Visual References ({detail.pins.length})
                </h2>
                <div className="columns-1 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-5">
                  {detail.pins.map((pin) => (
                    <PinCard
                      key={pin.id}
                      pin={pin}
                      onOpen={onOpenPin}
                      onToggleLike={onToggleLike}
                      onOpenSave={onOpenSave}
                      onOpenProfile={onOpenProfile}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Saved Questions & Answers */}
            {(detail.savedQuestions.length > 0 || detail.savedAnswers.length > 0) && (
              <section className="space-y-4 pt-6 border-t border-[#E6E4DB]">
                <h2 className="font-display text-xl font-semibold text-[#202124]">
                  Saved Questions &amp; Answers
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {detail.savedQuestions.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onOpenQuestion(q.id)}
                      className="text-left p-5 bg-white border border-[#E6E4DB] hover:border-[#7057F5]/50 rounded-2xl"
                    >
                      <p className="text-xs text-[#5C5F66]">Question · {q.categoryName}</p>
                      <h3 className="mt-1 font-display text-lg font-semibold text-[#202124]">
                        {q.title}
                      </h3>
                      <p className="mt-2 text-xs text-[#7A7A74] tabular-nums">
                        {q.voteScore} votes · {q.answersCount} answers
                      </p>
                    </button>
                  ))}
                  {detail.savedAnswers.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onOpenQuestion(a.questionId)}
                      className="text-left p-5 bg-[#FAFAF8] border border-[#E6E4DB] hover:border-[#7057F5]/50 rounded-2xl"
                    >
                      <p className="text-xs text-[#7057F5] inline-flex items-center gap-1">
                        {a.isAccepted && <CheckCircle2 className="h-3.5 w-3.5" />}
                        Saved Answer
                      </p>
                      <h3 className="mt-1 text-sm font-semibold text-[#202124] line-clamp-1">
                        {a.questionTitle}
                      </h3>
                      <p className="mt-1.5 text-xs text-[#5C5F66] line-clamp-3">
                        {a.body.replace(/[#>*`]/g, '')}
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Saved Brainstorms */}
            {detail.savedBrainstorms.length > 0 && (
              <section className="space-y-4 pt-6 border-t border-[#E6E4DB]">
                <h2 className="font-display text-xl font-semibold text-[#202124]">
                  Saved Brainstorm Sessions
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {detail.savedBrainstorms.map((bs) => (
                    <button
                      key={bs.id}
                      type="button"
                      onClick={() => onOpenBrainstorm(bs.id)}
                      className="text-left p-5 bg-[#F2F1EB] border border-[#E6E4DB] hover:border-[#7057F5]/50 rounded-2xl"
                    >
                      <p className="text-xs text-[#5C5F66]">Brainstorm · {bs.categoryName}</p>
                      <h3 className="mt-1 font-display text-lg font-semibold text-[#202124]">
                        {bs.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-[#5C5F66] tabular-nums">
                        {bs.ideasCount} ideas · {bs.participantsCount} collaborators
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Saved Thoughts */}
            {detail.savedThoughts.length > 0 && (
              <section className="space-y-4 pt-6 border-t border-[#E6E4DB]">
                <h2 className="font-display text-xl font-semibold text-[#202124]">
                  Saved Thoughts ({detail.savedThoughts.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {detail.savedThoughts.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => onOpenThought(th.id)}
                      className="text-left p-5 bg-white border border-[#E6E4DB] hover:border-[#7057F5]/50 rounded-2xl"
                    >
                      <p className="text-xs text-[#5C5F66]">
                        @{th.author.username} · {th.categoryName}
                      </p>
                      <p className="mt-2 text-sm text-[#202124] line-clamp-3 leading-relaxed">
                        {th.body}
                      </p>
                      <p className="mt-2 text-xs text-[#7A7A74] tabular-nums">
                        {th.likesCount} likes · {th.repliesCount} replies
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6E4DB]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#202124]">
            Collections
          </h1>
          <p className="mt-1.5 text-sm text-[#5C5F66]">
            Organize visual references, questions, answers, and brainstorming sessions into study boards.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F2F1EB] rounded-lg">
            <button
              type="button"
              onClick={() => setTab('community')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'community' ? 'bg-white text-[#202124] shadow-sm' : 'text-[#5C5F66]'
              }`}
            >
              Community
            </button>
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  onRequireAuth();
                  return;
                }
                setTab('mine');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'mine' ? 'bg-white text-[#202124] shadow-sm' : 'text-[#5C5F66]'
              }`}
            >
              My Collections
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!user) {
                onRequireAuth();
                return;
              }
              setCreating((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#7057F5] hover:bg-[#5A40E6] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            New Collection
          </button>
        </div>
      </div>

      {creating && (
        <form
          onSubmit={handleCreate}
          className="max-w-xl p-6 bg-[#F2F1EB] border border-[#E6E4DB] rounded-2xl space-y-4 animate-fade-in"
        >
          <h2 className="text-sm font-semibold text-[#202124]">Create Collection</h2>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Collection name (e.g. Daylight Research)"
            className="w-full px-3.5 py-2 text-sm bg-white border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5]"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description..."
            className="w-full px-3.5 py-2 text-sm bg-white border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5]"
          />
          <label className="inline-flex items-center gap-2 text-xs text-[#5C5F66]">
            <input
              type="checkbox"
              checked={!isPublic}
              onChange={(e) => setIsPublic(!e.target.checked)}
              className="accent-[#7057F5]"
            />
            Keep this collection private
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="px-3.5 py-2 text-xs text-[#5C5F66]">
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-[#7057F5] rounded-lg hover:bg-[#5A40E6]"
            >
              Create Collection
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-[#5C5F66]">Loading collections...</p>
      ) : boards.length === 0 ? (
        <p className="text-sm text-[#5C5F66] py-12 text-center">
          {tab === 'mine'
            ? 'You have no collections yet. Click New Collection to start organizing.'
            : 'No public collections available yet.'}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-7">
          {boards.map((board) => {
            const count = board.totalItemsCount ?? board.pinsCount;
            return (
              <button
                key={board.id}
                type="button"
                onClick={() => onSelectBoard(board.id)}
                className="text-left group"
              >
                <div className="transition-transform duration-200 group-hover:scale-[1.015]">
                  <BoardMosaic images={board.coverImages} alt={board.name} />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#202124] group-hover:text-[#7057F5] truncate">
                    {board.name}
                  </h2>
                  {!board.isPublic && <Lock className="h-3.5 w-3.5 text-[#7A7A74] shrink-0" />}
                </div>
                <p className="mt-0.5 text-xs text-[#5C5F66] tabular-nums">
                  @{board.ownerUsername} <span aria-hidden="true">·</span> {count}{' '}
                  {count === 1 ? 'item' : 'items'}
                </p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
