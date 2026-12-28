import { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, ChevronUp, Flag, Plus } from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api';
import type {
  BrainstormApproach,
  BrainstormIdea,
  BrainstormSession,
  Category,
  Community,
  PublicUser,
  SaveTarget,
} from '../types';
import { Avatar } from './Avatar';
import { RichText } from './RichText';

interface BrainstormViewProps {
  user: PublicUser | null;
  categories: Category[];
  selectedSessionId: string | null;
  onSelectSession: (id: string | null) => void;
  onOpenProfile: (username: string) => void;
  onOpenSave: (target: SaveTarget) => void;
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

const APPROACH_LABELS: Record<BrainstormApproach, string> = {
  proposal: 'Proposal',
  evidence: 'Evidence',
  critique: 'Critique',
  synthesis: 'Synthesis',
};

export function BrainstormView({
  user,
  categories,
  selectedSessionId,
  onSelectSession,
  onOpenProfile,
  onOpenSave,
  onRequireAuth,
  onToast,
}: BrainstormViewProps) {
  const [sessions, setSessions] = useState<BrainstormSession[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newCat, setNewCat] = useState(categories[0]?.slug || 'architecture');
  const [newComId, setNewComId] = useState('');
  const [newTags, setNewTags] = useState('');

  // Session detail
  const [session, setSession] = useState<BrainstormSession | null>(null);
  const [ideas, setIdeas] = useState<BrainstormIdea[]>([]);
  const [filterApproach, setFilterApproach] = useState<BrainstormApproach | 'all'>('all');
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaBody, setIdeaBody] = useState('');
  const [ideaApproach, setIdeaApproach] = useState<BrainstormApproach>('proposal');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [openReplyId, setOpenReplyId] = useState<string | null>(null);

  useEffect(() => {
    api
      .listCommunities()
      .then((res) => setCommunities(res.items))
      .catch(() => {});
  }, []);

  const loadSessions = async () => {
    setLoading(true);
    try {
      const res = await api.listBrainstorms();
      setSessions(res.items);
    } catch {
      setSessions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedSessionId) {
      void loadSessions();
    } else {
      setLoadingDetail(true);
      api
        .getBrainstormDetail(selectedSessionId)
        .then((res) => {
          setSession(res.session);
          setIdeas(res.ideas);
        })
        .catch(() => setSession(null))
        .finally(() => setLoadingDetail(false));
    }
  }, [selectedSessionId, user?.id]);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const tags = newTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await api.createBrainstorm({
        title: newTitle,
        prompt: newPrompt,
        categorySlug: newCat,
        tags,
        communityId: newComId || null,
      });
      setCreating(false);
      setNewTitle('');
      setNewPrompt('');
      setNewTags('');
      onToast('Brainstorm session launched.');
      onSelectSession(res.session.id);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create session.');
    }
  };

  const handleAddIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.addBrainstormIdea(session.id, {
        title: ideaTitle,
        body: ideaBody,
        approach: ideaApproach,
      });
      setIdeas((prev) => [res.idea, ...prev]);
      setSession({ ...session, ideasCount: session.ideasCount + 1 });
      setIdeaTitle('');
      setIdeaBody('');
      onToast('Idea added to session.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add idea.');
    }
  };

  const handleVoteIdea = async (ideaId: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.castVote('brainstorm_idea', ideaId, 1);
      setIdeas((prev) =>
        prev.map((i) =>
          i.id === ideaId ? { ...i, voteScore: res.score, userVote: res.userVote } : i
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not upvote idea.');
    }
  };

  const handleReply = async (ideaId: string) => {
    if (!session) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    const body = (replyDrafts[ideaId] || '').trim();
    if (!body) return;
    try {
      const res = await api.addBrainstormReply(session.id, ideaId, body);
      setIdeas((prev) =>
        prev.map((i) => (i.id === ideaId ? { ...i, replies: [...i.replies, res.reply] } : i))
      );
      setReplyDrafts((prev) => ({ ...prev, [ideaId]: '' }));
      setOpenReplyId(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post reply.');
    }
  };

  const handleToggleStatus = async () => {
    if (!session) return;
    const next = session.status === 'open' ? 'synthesized' : 'open';
    try {
      const res = await api.updateBrainstormStatus(session.id, next);
      setSession(res.session);
      onToast(next === 'synthesized' ? 'Session marked synthesized.' : 'Session reopened.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update session.');
    }
  };

  if (selectedSessionId) {
    const visibleIdeas =
      filterApproach === 'all' ? ideas : ideas.filter((i) => i.approach === filterApproach);

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <button
          type="button"
          onClick={() => onSelectSession(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#575753] hover:text-[#141413]"
        >
          <ArrowLeft className="h-4 w-4" />
          All Brainstorm Sessions
        </button>

        {loadingDetail || !session ? (
          <p className="text-sm text-[#575753] py-12">
            {loadingDetail ? 'Loading session...' : 'Session unavailable.'}
          </p>
        ) : (
          <>
            <section className="p-7 bg-[#F6F6F4] border border-[#E6E6E2] rounded-2xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#575753]">
                  {session.categoryName} ·{' '}
                  {session.status === 'synthesized' ? 'Synthesized' : 'Open for ideas'} ·{' '}
                  <span className="tabular-nums">{session.participantsCount} collaborators</span>
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      user
                        ? onOpenSave({ type: 'brainstorm', id: session.id, title: session.title })
                        : onRequireAuth()
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-[#E6E6E2] rounded-lg hover:bg-[#FAFAF8]"
                  >
                    <Bookmark
                      className="h-3.5 w-3.5"
                      fill={session.savedBoardIds.length > 0 ? 'currentColor' : 'none'}
                    />
                    {session.savedBoardIds.length > 0 ? 'Saved' : 'Save'}
                  </button>
                  {user && (user.id === session.authorId || user.role === 'admin') && (
                    <button
                      type="button"
                      onClick={handleToggleStatus}
                      className="px-3 py-1.5 text-xs font-medium bg-[#141413] text-white rounded-lg"
                    >
                      {session.status === 'open' ? 'Mark Synthesized' : 'Reopen'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      if (!user) {
                        onRequireAuth();
                        return;
                      }
                      await api.reportContent('brainstorm', session.id, 'Flagged from brainstorm session');
                      onToast('Session flagged for review.');
                    }}
                    aria-label="Report session"
                    className="p-1.5 text-[#575753] hover:text-[#8F1D1D]"
                  >
                    <Flag className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] leading-tight">
                {session.title}
              </h1>
              <p className="text-sm sm:text-base text-[#3E3E3A] leading-relaxed max-w-3xl">
                {session.prompt}
              </p>
              <div className="flex items-center gap-2 text-xs text-[#575753]">
                <Avatar src={session.author.avatarUrl} name={session.author.displayName} size="xs" />
                <button
                  type="button"
                  onClick={() => onOpenProfile(session.author.username)}
                  className="font-medium text-[#141413] hover:text-[#1B4D3E]"
                >
                  {session.author.displayName}
                </button>
                <span aria-hidden="true">·</span>
                <span>{formatRelativeTime(session.createdAt)}</span>
              </div>
            </section>

            {/* Add new contribution */}
            <form
              onSubmit={handleAddIdea}
              className="p-6 bg-white border border-[#E6E6E2] rounded-2xl space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-[#141413]">Contribute an Idea</h2>
                <div className="flex items-center gap-1 p-1 bg-[#F6F6F4] rounded-lg">
                  {(['proposal', 'evidence', 'critique', 'synthesis'] as const).map((ap) => (
                    <button
                      key={ap}
                      type="button"
                      onClick={() => setIdeaApproach(ap)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        ideaApproach === ap
                          ? 'bg-white text-[#141413] shadow-xs'
                          : 'text-[#575753]'
                      }`}
                    >
                      {APPROACH_LABELS[ap]}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                required
                value={ideaTitle}
                onChange={(e) => setIdeaTitle(e.target.value)}
                placeholder="Headline for your proposal, observation, or critique..."
                className="w-full px-3.5 py-2 text-sm border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
              />
              <textarea
                rows={3}
                required
                value={ideaBody}
                onChange={(e) => setIdeaBody(e.target.value)}
                placeholder="Explain the approach, evidence, trade-offs, or suggested synthesis..."
                className="w-full px-3.5 py-2 text-sm border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] rounded-lg"
                >
                  Add Contribution
                </button>
              </div>
            </form>

            {/* Filter contributions by approach */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-[#E6E6E2] pb-2">
              {(['all', 'proposal', 'evidence', 'critique', 'synthesis'] as const).map((ap) => (
                <button
                  key={ap}
                  type="button"
                  onClick={() => setFilterApproach(ap)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                    filterApproach === ap
                      ? 'bg-[#141413] text-white'
                      : 'text-[#575753] hover:text-[#141413]'
                  }`}
                >
                  {ap === 'all' ? `All (${ideas.length})` : APPROACH_LABELS[ap]}
                </button>
              ))}
            </div>

            {/* Collaborative idea board grid */}
            {visibleIdeas.length === 0 ? (
              <p className="text-sm text-[#575753] py-8 text-center">
                No contributions in this view yet. Add the first idea above.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {visibleIdeas.map((idea) => (
                  <article
                    key={idea.id}
                    className="p-6 bg-white border border-[#E6E6E2] rounded-2xl flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-medium text-[#1B4D3E]">
                          {APPROACH_LABELS[idea.approach]}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleVoteIdea(idea.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border tabular-nums transition-colors ${
                            idea.userVote === 1
                              ? 'border-[#C7DDD4] bg-[#EEF5F2] text-[#1B4D3E]'
                              : 'border-[#E6E6E2] text-[#575753] hover:bg-[#F6F6F4]'
                          }`}
                        >
                          <ChevronUp className="h-3.5 w-3.5" />
                          {idea.voteScore}
                        </button>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#141413] leading-snug">
                        {idea.title}
                      </h3>
                      <div className="mt-2">
                        <RichText content={idea.body} />
                      </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-[#F0EFEA]">
                      <div className="flex items-center justify-between text-xs text-[#575753]">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(idea.author.username)}
                          className="font-medium text-[#141413] hover:text-[#1B4D3E]"
                        >
                          {idea.author.displayName}
                        </button>
                        <span>{formatRelativeTime(idea.createdAt)}</span>
                      </div>

                      {idea.replies.length > 0 && (
                        <div className="space-y-2 pl-3 border-l border-[#E6E6E2]">
                          {idea.replies.map((r) => (
                            <p key={r.id} className="text-xs text-[#3E3E3A]">
                              {r.body}{' '}
                              <span className="text-[#7A7A74]">— {r.author.displayName}</span>
                            </p>
                          ))}
                        </div>
                      )}

                      {openReplyId === idea.id ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={replyDrafts[idea.id] || ''}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [idea.id]: e.target.value }))
                            }
                            placeholder="Build on this idea..."
                            className="flex-1 px-3 py-1.5 text-xs border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
                          />
                          <button
                            type="button"
                            onClick={() => void handleReply(idea.id)}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg"
                          >
                            Reply
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => (user ? setOpenReplyId(idea.id) : onRequireAuth())}
                          className="text-xs font-medium text-[#575753] hover:text-[#1B4D3E]"
                        >
                          Respond ({idea.replies.length})
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  /* ---------- Brainstorm Sessions List ---------- */
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6E6E2]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413]">
            Brainstorm
          </h1>
          <p className="mt-1.5 text-sm text-[#575753]">
            Collaborative problem-solving spaces where proposals, evidence, critiques, and syntheses evolve together.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (user ? setCreating((p) => !p) : onRequireAuth())}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] rounded-lg whitespace-nowrap shrink-0 self-start"
        >
          <Plus className="h-4 w-4" />
          New Session
        </button>
      </div>

      {creating && (
        <form
          onSubmit={handleCreateSession}
          className="p-6 bg-[#FAFAF8] border border-[#E6E6E2] rounded-2xl space-y-4 animate-fade-in"
        >
          <h2 className="font-display text-xl font-semibold text-[#141413]">
            Start a Brainstorming Session
          </h2>
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Session title or challenge statement"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E6E2] rounded-xl focus:outline-none focus:border-[#1B4D3E]"
          />
          <textarea
            rows={3}
            required
            value={newPrompt}
            onChange={(e) => setNewPrompt(e.target.value)}
            placeholder="Frame the problem, constraints, and what kind of ideas would be most helpful..."
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E6E2] rounded-xl focus:outline-none focus:border-[#1B4D3E]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-[#E6E6E2] rounded-lg"
            >
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={newComId}
              onChange={(e) => setNewComId(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-[#E6E6E2] rounded-lg"
            >
              <option value="">All communities</option>
              {communities.map((com) => (
                <option key={com.id} value={com.id}>
                  {com.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newTags}
              onChange={(e) => setNewTags(e.target.value)}
              placeholder="Tags (comma-separated)"
              className="px-3 py-2 text-sm bg-white border border-[#E6E6E2] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="px-4 py-2 text-sm text-[#575753]">
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] rounded-lg"
            >
              Launch Session
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-[#575753] py-12 text-center">Loading sessions...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {sessions.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectSession(s.id)}
              className="text-left p-6 bg-white border border-[#E6E6E2] hover:border-[#1B4D3E]/55 rounded-2xl transition-colors flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-xs text-[#575753]">
                  {s.categoryName} · {s.status === 'synthesized' ? 'Synthesized' : 'Open session'}
                </p>
                <h2 className="mt-2 font-display text-xl font-semibold text-[#141413] leading-snug">
                  {s.title}
                </h2>
                <p className="mt-2 text-sm text-[#575753] line-clamp-3 leading-relaxed">
                  {s.prompt}
                </p>
              </div>
              <div className="pt-4 border-t border-[#F0EFEA] flex items-center justify-between text-xs text-[#575753] tabular-nums">
                <span>
                  {s.ideasCount} ideas · {s.participantsCount} collaborators
                </span>
                <span>{s.author.displayName}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
