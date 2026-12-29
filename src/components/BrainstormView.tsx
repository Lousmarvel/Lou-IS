import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart2,
  Bookmark,
  ChevronUp,
  Copy,
  FileText,
  Flag,
  Paperclip,
  Pin,
  Plus,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { api, fileToDataUrl, formatBytes, formatRelativeTime } from '../lib/api';
import { realtime } from '../lib/realtime';
import type {
  Attachment,
  BrainstormApproach,
  BrainstormIdea,
  BrainstormSession,
  Category,
  Community,
  MindraAiContext,
  PollItem,
  PublicUser,
  SaveTarget,
} from '../types';
import { Avatar } from './Avatar';
import { RichText } from './RichText';
import { SafeImage } from './SafeImage';

interface BrainstormViewProps {
  user: PublicUser | null;
  categories: Category[];
  selectedSessionId: string | null;
  onSelectSession: (id: string | null) => void;
  onOpenProfile: (username: string) => void;
  onOpenSave: (target: SaveTarget) => void;
  onAskAi?: (ctx: MindraAiContext) => void;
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
  onAskAi,
  onRequireAuth,
  onToast,
}: BrainstormViewProps) {
  const [sessions, setSessions] = useState<BrainstormSession[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [directory, setDirectory] = useState<PublicUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newCat, setNewCat] = useState(categories[0]?.slug || 'architecture');
  const [newComId, setNewComId] = useState('');
  const [newTags, setNewTags] = useState('');
  const [newAttachments, setNewAttachments] = useState<Attachment[]>([]);

  // Session detail
  const [session, setSession] = useState<BrainstormSession | null>(null);
  const [ideas, setIdeas] = useState<BrainstormIdea[]>([]);
  const [polls, setPolls] = useState<PollItem[]>([]);
  const [filterApproach, setFilterApproach] = useState<BrainstormApproach | 'all' | 'findings'>('all');
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaBody, setIdeaBody] = useState('');
  const [ideaApproach, setIdeaApproach] = useState<BrainstormApproach>('proposal');
  const [ideaAttachments, setIdeaAttachments] = useState<Attachment[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [openReplyId, setOpenReplyId] = useState<string | null>(null);
  const [showInviteBox, setShowInviteBox] = useState(false);
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const sessionFileRef = useRef<HTMLInputElement | null>(null);
  const ideaFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    api.listCommunities().then((res) => setCommunities(res.items)).catch(() => {});
    api.listUsers().then((res) => setDirectory(res.items)).catch(() => {});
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

  const loadDetail = useCallback(async (id: string) => {
    try {
      const res = await api.getBrainstormDetail(id);
      setSession(res.session);
      setIdeas(res.ideas);
      setPolls(res.polls ?? []);
    } catch {
      setSession(null);
    }
  }, []);

  useEffect(() => {
    if (!selectedSessionId) {
      void loadSessions();
    } else {
      setLoadingDetail(true);
      void loadDetail(selectedSessionId).finally(() => setLoadingDetail(false));
    }
  }, [selectedSessionId, user?.id, loadDetail]);

  // Real-time Thinkspace room sync
  useEffect(() => {
    if (!selectedSessionId) return;
    const key = `thinkspace:${selectedSessionId}`;
    realtime.joinRoom(key);
    const off = realtime.on('thinkspace:update', (data) => {
      if (data.sessionId === selectedSessionId) {
        void loadDetail(selectedSessionId);
      }
    });
    return () => {
      off();
      realtime.leaveRoom(key);
    };
  }, [selectedSessionId, loadDetail]);

  const handleUpload = async (file: File | undefined, target: 'session' | 'idea') => {
    if (!file) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await api.uploadAttachment(dataUrl, file.name);
      if (target === 'session') setNewAttachments((p) => [...p, res.attachment].slice(0, 6));
      else setIdeaAttachments((p) => [...p, res.attachment].slice(0, 5));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const tags = newTags.split(',').map((t) => t.trim()).filter(Boolean);
      const res = await api.createBrainstorm({
        title: newTitle,
        prompt: newPrompt,
        categorySlug: newCat,
        tags,
        communityId: newComId || null,
        attachments: newAttachments,
      });
      setCreating(false);
      setNewTitle('');
      setNewPrompt('');
      setNewTags('');
      setNewAttachments([]);
      onToast('Thinkspace session launched.');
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
        attachments: ideaAttachments,
      });
      setIdeas((prev) => [res.idea, ...prev]);
      setSession({ ...session, ideasCount: session.ideasCount + 1 });
      setIdeaTitle('');
      setIdeaBody('');
      setIdeaAttachments([]);
      onToast('Contribution added to Thinkspace.');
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
        prev.map((i) => (i.id === ideaId ? { ...i, voteScore: res.score, userVote: res.userVote } : i))
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not upvote idea.');
    }
  };

  const handleTogglePin = async (ideaId: string) => {
    if (!session || !user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.togglePinThinkspaceFinding(session.id, ideaId);
      setIdeas((prev) =>
        prev.map((i) => (i.id === ideaId ? { ...i, isPinned: res.isPinned } : i))
      );
      setSession({ ...session, pinnedIdeaIds: res.pinnedIdeaIds, pinnedCount: res.pinnedIdeaIds.length });
      onToast(res.isPinned ? 'Pinned to Findings Collection.' : 'Removed from Findings Collection.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not pin finding.');
    }
  };

  const handleInviteMember = async (targetUserId: string) => {
    if (!session || !user) return;
    try {
      const res = await api.inviteToThinkspace(session.id, targetUserId);
      setSession(res.session);
      onToast('Member invited to Thinkspace.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not invite member.');
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.createThinkspacePoll(session.id, {
        question: pollQuestion,
        options: pollOptions.filter((o) => o.trim()),
      });
      setPolls((prev) => [res.poll, ...prev]);
      setPollQuestion('');
      setPollOptions(['', '']);
      setShowPollForm(false);
      onToast('Poll added to session.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create poll.');
    }
  };

  const handleVotePoll = async (pollId: string, optionId: string) => {
    if (!session || !user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.voteThinkspacePoll(session.id, pollId, optionId);
      setPolls((prev) => prev.map((p) => (p.id === pollId ? res.poll : p)));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not vote.');
    }
  };

  const handleExportFindings = async () => {
    if (!session) return;
    const pinned = ideas.filter((i) => i.isPinned);
    const lines = [
      `# ${session.title} — Findings Collection`,
      '',
      session.prompt,
      '',
      ...pinned.map((p) => `## [${APPROACH_LABELS[p.approach]}] ${p.title}\n${p.body}\n— ${p.author.displayName}\n`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(lines);
      onToast('Findings Collection copied as Markdown!');
    } catch {
      onToast('Could not copy findings.');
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
    const pinnedIdeas = ideas.filter((i) => i.isPinned);
    const visibleIdeas =
      filterApproach === 'findings'
        ? pinnedIdeas
        : filterApproach === 'all'
          ? ideas
          : ideas.filter((i) => i.approach === filterApproach);
    const canPin = Boolean(
      user &&
        session &&
        (user.id === session.authorId ||
          user.role === 'admin' ||
          (session.invitedUserIds ?? []).includes(user.id))
    );

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-7">
        <button
          type="button"
          onClick={() => onSelectSession(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C5F66] hover:text-[#202124]"
        >
          <ArrowLeft className="h-4 w-4" />
          All Thinkspace Sessions
        </button>

        {loadingDetail || !session ? (
          <p className="text-sm text-[#5C5F66] py-12">
            {loadingDetail ? 'Loading Thinkspace...' : 'Session unavailable.'}
          </p>
        ) : (
          <>
            <section className="p-6 sm:p-7 bg-[#F2F1EB] border border-[#E6E4DB] rounded-2xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#5C5F66]">
                  Thinkspace · {session.categoryName} ·{' '}
                  {session.status === 'synthesized' ? 'Synthesized' : 'Live session'} ·{' '}
                  <span className="tabular-nums">{session.participantsCount} collaborators</span>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {onAskAi && (
                    <button
                      type="button"
                      onClick={() =>
                        onAskAi({
                          title: session.title,
                          defaultMode: 'summarize',
                          content: `${session.title}\n\n${session.prompt}\n\nContributions:\n${ideas
                            .slice(0, 10)
                            .map((i) => `- [${i.approach}] ${i.title}: ${i.body}`)
                            .join('\n')}`,
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#7057F5]/12 text-[#7057F5] rounded-lg hover:bg-[#7057F5]/20"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Ask Mindra AI
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => (user ? setShowInviteBox((v) => !v) : onRequireAuth())}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-[#E6E4DB] rounded-lg hover:border-[#7057F5]"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Invite
                  </button>
                  <button
                    type="button"
                    onClick={() => (user ? setShowPollForm((v) => !v) : onRequireAuth())}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-[#E6E4DB] rounded-lg hover:border-[#7057F5]"
                  >
                    <BarChart2 className="h-3.5 w-3.5" />
                    Poll
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      user
                        ? onOpenSave({ type: 'brainstorm', id: session.id, title: session.title })
                        : onRequireAuth()
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-[#E6E4DB] rounded-lg"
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
                      className="px-3 py-1.5 text-xs font-medium bg-[#202124] text-white rounded-lg"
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
                      await api.reportContent('brainstorm', session.id, 'Flagged from Thinkspace session');
                      onToast('Session flagged for review.');
                    }}
                    aria-label="Report session"
                    className="p-1.5 text-[#5C5F66] hover:text-[#8F1D1D]"
                  >
                    <Flag className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#202124] leading-tight">
                {session.title}
              </h1>
              <p className="text-sm sm:text-base text-[#3E3E3A] leading-relaxed max-w-3xl">{session.prompt}</p>

              {(session.attachments ?? []).length > 0 && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {session.attachments!.map((att) =>
                    att.kind === 'image' ? (
                      <SafeImage
                        key={att.id}
                        src={att.url}
                        alt={att.name}
                        className="max-h-48 rounded-xl border border-[#E6E4DB] object-contain bg-white"
                      />
                    ) : (
                      <a
                        key={att.id}
                        href={att.url}
                        download={att.name}
                        className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium bg-white border border-[#E6E4DB] rounded-lg"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#7057F5]" />
                        {att.name} ({formatBytes(att.sizeBytes)})
                      </a>
                    )
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 text-xs text-[#5C5F66]">
                  <Avatar src={session.author.avatarUrl} name={session.author.displayName} size="xs" />
                  <button
                    type="button"
                    onClick={() => onOpenProfile(session.author.username)}
                    className="font-medium text-[#202124] hover:text-[#7057F5]"
                  >
                    {session.author.displayName}
                  </button>
                  <span>·</span>
                  <span>{formatRelativeTime(session.createdAt)}</span>
                </div>
                {(session.invitedUsers ?? []).length > 0 && (
                  <div className="flex items-center gap-1.5 text-xs text-[#5C5F66]">
                    <span>Invited:</span>
                    {session.invitedUsers!.slice(0, 5).map((u) => (
                      <span key={u.id} className="px-2 py-0.5 rounded-lg bg-white border border-[#E6E4DB] text-[#202124]">
                        {u.displayName}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {showInviteBox && (
                <div className="p-3 bg-white border border-[#E6E4DB] rounded-xl space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#202124]">
                    <span>Invite members to collaborate</span>
                    <button type="button" onClick={() => setShowInviteBox(false)}><X className="w-3.5 h-3.5" /></button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                    {directory
                      .filter((u) => u.id !== session.authorId && !(session.invitedUserIds ?? []).includes(u.id))
                      .slice(0, 20)
                      .map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => void handleInviteMember(u.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#FAFAF7] border border-[#E6E4DB] hover:border-[#7057F5] text-xs text-[#202124]"
                        >
                          + {u.displayName}
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {showPollForm && (
                <form onSubmit={handleCreatePoll} className="p-3.5 bg-white border border-[#E6E4DB] rounded-xl space-y-2.5">
                  <input
                    required
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    placeholder="Ask the Thinkspace a quick poll question..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#E6E4DB]"
                  />
                  {pollOptions.map((opt, idx) => (
                    <input
                      key={idx}
                      value={opt}
                      onChange={(e) => setPollOptions((p) => p.map((x, i) => (i === idx ? e.target.value : x)))}
                      placeholder={`Option ${idx + 1}`}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#E6E4DB]"
                    />
                  ))}
                  <div className="flex items-center justify-between">
                    {pollOptions.length < 5 ? (
                      <button
                        type="button"
                        onClick={() => setPollOptions((p) => [...p, ''])}
                        className="text-xs font-medium text-[#7057F5]"
                      >
                        + Add option
                      </button>
                    ) : <span />}
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setShowPollForm(false)} className="text-xs text-[#5C5F66]">Cancel</button>
                      <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#7057F5] text-white text-xs font-semibold">Launch Poll</button>
                    </div>
                  </div>
                </form>
              )}
            </section>

            {/* In-session Polls */}
            {polls.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {polls.map((poll) => (
                  <div key={poll.id} className="p-5 bg-white border border-[#E6E4DB] rounded-2xl space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#7A7A74]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#7057F5]">
                        <BarChart2 className="w-3.5 h-3.5" />
                        Live Poll
                      </span>
                      <span>{poll.totalVotes} votes</span>
                    </div>
                    <h3 className="text-sm font-bold text-[#202124]">{poll.question}</h3>
                    <div className="space-y-2">
                      {poll.options.map((opt) => {
                        const chosen = poll.userOptionId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => void handleVotePoll(poll.id, opt.id)}
                            className={`w-full text-left px-3 py-2 rounded-xl border text-xs relative overflow-hidden ${
                              chosen ? 'border-[#7057F5]' : 'border-[#E6E4DB] hover:border-[#7057F5]/50'
                            }`}
                          >
                            <div
                              className="absolute inset-y-0 left-0 bg-[#7057F5]/12 transition-all"
                              style={{ width: `${opt.percentage}%` }}
                            />
                            <div className="relative flex items-center justify-between">
                              <span className="font-medium text-[#202124]">{opt.text}</span>
                              <span className="tabular-nums text-[#5C5F66]">{opt.percentage}%</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add new contribution */}
            <form onSubmit={handleAddIdea} className="p-6 bg-white border border-[#E6E4DB] rounded-2xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-[#202124]">Contribute an Idea</h2>
                <div className="flex items-center gap-1 p-1 bg-[#F2F1EB] rounded-lg">
                  {(['proposal', 'evidence', 'critique', 'synthesis'] as const).map((ap) => (
                    <button
                      key={ap}
                      type="button"
                      onClick={() => setIdeaApproach(ap)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        ideaApproach === ap ? 'bg-white text-[#202124] shadow-xs' : 'text-[#5C5F66]'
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
                placeholder="Headline for your proposal, evidence, or critique..."
                className="w-full px-3.5 py-2 text-sm border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5]"
              />
              <textarea
                rows={3}
                required
                value={ideaBody}
                onChange={(e) => setIdeaBody(e.target.value)}
                placeholder="Explain the approach, evidence, trade-offs, or suggested synthesis..."
                className="w-full px-3.5 py-2 text-sm border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5]"
              />
              {ideaAttachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {ideaAttachments.map((att) => (
                    <span key={att.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F2F1EB] text-xs">
                      {att.name}
                      <button type="button" onClick={() => setIdeaAttachments((p) => p.filter((x) => x.id !== att.id))}>
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <div>
                  <input
                    ref={ideaFileRef}
                    type="file"
                    accept="image/*,.pdf,.txt,.md,.csv"
                    className="hidden"
                    onChange={(e) => {
                      void handleUpload(e.target.files?.[0], 'idea');
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => ideaFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F2F1EB] text-xs font-medium text-[#5C5F66] hover:text-[#202124]"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    Attach file
                  </button>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium text-white bg-[#7057F5] hover:bg-[#5A40E6] rounded-lg"
                >
                  Add Contribution
                </button>
              </div>
            </form>

            {/* Filter tabs including Findings Collection */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E4DB] pb-2">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {(['all', 'findings', 'proposal', 'evidence', 'critique', 'synthesis'] as const).map((ap) => (
                  <button
                    key={ap}
                    type="button"
                    onClick={() => setFilterApproach(ap)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap inline-flex items-center gap-1 ${
                      filterApproach === ap
                        ? 'bg-[#202124] text-white'
                        : 'text-[#5C5F66] hover:text-[#202124]'
                    }`}
                  >
                    {ap === 'findings' && <Pin className="w-3 h-3" />}
                    {ap === 'all'
                      ? `All (${ideas.length})`
                      : ap === 'findings'
                        ? `Findings (${pinnedIdeas.length})`
                        : APPROACH_LABELS[ap]}
                  </button>
                ))}
              </div>
              {filterApproach === 'findings' && pinnedIdeas.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportFindings}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7057F5]/12 text-[#7057F5] text-xs font-semibold"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Export Markdown
                </button>
              )}
            </div>

            {visibleIdeas.length === 0 ? (
              <p className="text-sm text-[#5C5F66] py-8 text-center">
                {filterApproach === 'findings'
                  ? 'No pinned findings yet. Pin standout contributions to build a curated Findings Collection.'
                  : 'No contributions in this view yet. Add the first idea above.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {visibleIdeas.map((idea) => (
                  <article
                    key={idea.id}
                    className={`p-6 bg-white border rounded-2xl flex flex-col justify-between gap-4 ${
                      idea.isPinned ? 'border-[#7057F5]/60 ring-1 ring-[#7057F5]/20' : 'border-[#E6E4DB]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[#7057F5]">{APPROACH_LABELS[idea.approach]}</span>
                          {idea.isPinned && (
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded bg-[#C7F36B]/55 text-[#202124]">
                              <Pin className="w-2.5 h-2.5" />
                              Finding
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {canPin && (
                            <button
                              type="button"
                              onClick={() => void handleTogglePin(idea.id)}
                              className={`p-1.5 rounded-lg border text-xs transition-colors ${
                                idea.isPinned
                                  ? 'bg-[#7057F5] text-white border-[#7057F5]'
                                  : 'border-[#E6E4DB] text-[#5C5F66] hover:text-[#202124]'
                              }`}
                              title={idea.isPinned ? 'Unpin finding' : 'Pin to Findings Collection'}
                            >
                              <Pin className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleVoteIdea(idea.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border tabular-nums ${
                              idea.userVote === 1
                                ? 'border-[#7057F5]/40 bg-[#7057F5]/10 text-[#7057F5]'
                                : 'border-[#E6E4DB] text-[#5C5F66] hover:bg-[#F2F1EB]'
                            }`}
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                            {idea.voteScore}
                          </button>
                        </div>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#202124] leading-snug">{idea.title}</h3>
                      <div className="mt-2">
                        <RichText content={idea.body} />
                      </div>
                      {(idea.attachments ?? []).length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {idea.attachments!.map((att) =>
                            att.kind === 'image' ? (
                              <SafeImage key={att.id} src={att.url} alt={att.name} className="max-h-40 rounded-xl border border-[#E6E4DB]" />
                            ) : (
                              <a
                                key={att.id}
                                href={att.url}
                                download={att.name}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#F2F1EB] rounded-lg"
                              >
                                <FileText className="h-3.5 w-3.5 text-[#7057F5]" />
                                {att.name}
                              </a>
                            )
                          )}
                        </div>
                      )}
                    </div>

                    <div className="space-y-3 pt-4 border-t border-[#F0EFEA]">
                      <div className="flex items-center justify-between text-xs text-[#5C5F66]">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(idea.author.username)}
                          className="font-medium text-[#202124] hover:text-[#7057F5]"
                        >
                          {idea.author.displayName}
                        </button>
                        <span>{formatRelativeTime(idea.createdAt)}</span>
                      </div>

                      {idea.replies.length > 0 && (
                        <div className="space-y-2 pl-3 border-l border-[#E6E4DB]">
                          {idea.replies.map((r) => (
                            <p key={r.id} className="text-xs text-[#3E3E3A]">
                              {r.body} <span className="text-[#7A7A74]">— {r.author.displayName}</span>
                            </p>
                          ))}
                        </div>
                      )}

                      {openReplyId === idea.id ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={replyDrafts[idea.id] || ''}
                            onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [idea.id]: e.target.value }))}
                            placeholder="Build on this idea..."
                            className="flex-1 px-3 py-1.5 text-xs border border-[#E6E4DB] rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => void handleReply(idea.id)}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-[#7057F5] rounded-lg"
                          >
                            Reply
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => (user ? setOpenReplyId(idea.id) : onRequireAuth())}
                          className="text-xs font-medium text-[#5C5F66] hover:text-[#7057F5]"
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

  /* ---------- Thinkspace Sessions List ---------- */
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6E4DB]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#202124]">
            Thinkspace
          </h1>
          <p className="mt-1.5 text-sm text-[#5C5F66]">
            Live collaborative workspaces where proposals, polls, evidence, and curated findings evolve together.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (user ? setCreating((p) => !p) : onRequireAuth())}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-[#7057F5] hover:bg-[#5A40E6] rounded-lg whitespace-nowrap shrink-0 self-start"
        >
          <Plus className="h-4 w-4" />
          New Thinkspace
        </button>
      </div>

      {creating && (
        <form onSubmit={handleCreateSession} className="p-6 bg-[#FAFAF8] border border-[#E6E4DB] rounded-2xl space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#202124]">Start a Thinkspace Session</h2>
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Session title or challenge statement"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E4DB] rounded-xl"
          />
          <textarea
            rows={3}
            required
            value={newPrompt}
            onChange={(e) => setNewPrompt(e.target.value)}
            placeholder="Frame the problem, constraints, and what kind of ideas would be most helpful..."
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E4DB] rounded-xl"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select value={newCat} onChange={(e) => setNewCat(e.target.value)} className="px-3 py-2 text-sm bg-white border border-[#E6E4DB] rounded-lg">
              {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
            <select value={newComId} onChange={(e) => setNewComId(e.target.value)} className="px-3 py-2 text-sm bg-white border border-[#E6E4DB] rounded-lg">
              <option value="">All communities</option>
              {communities.map((com) => <option key={com.id} value={com.id}>{com.name}</option>)}
            </select>
            <input
              type="text"
              value={newTags}
              onChange={(e) => setNewTags(e.target.value)}
              placeholder="Tags (comma-separated)"
              className="px-3 py-2 text-sm bg-white border border-[#E6E4DB] rounded-lg"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={sessionFileRef}
                type="file"
                accept="image/*,.pdf,.txt,.md,.csv"
                className="hidden"
                onChange={(e) => {
                  void handleUpload(e.target.files?.[0], 'session');
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => sessionFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E6E4DB] text-xs font-medium text-[#5C5F66]"
              >
                <Paperclip className="w-3.5 h-3.5" />
                Attach brief / diagram
              </button>
              {newAttachments.map((a) => (
                <span key={a.id} className="text-xs px-2 py-1 rounded bg-white border border-[#E6E4DB]">{a.name}</span>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setCreating(false)} className="px-4 py-2 text-sm text-[#5C5F66]">Cancel</button>
              <button type="submit" className="px-5 py-2 text-sm font-medium text-white bg-[#7057F5] rounded-lg">Launch Thinkspace</button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-[#5C5F66] py-12 text-center">Loading Thinkspace sessions...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {sessions.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectSession(s.id)}
              className="text-left p-6 bg-white border border-[#E6E4DB] hover:border-[#7057F5]/55 rounded-2xl transition-colors flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-xs text-[#5C5F66]">
                  {s.categoryName} · {s.status === 'synthesized' ? 'Synthesized' : 'Live session'}
                  {(s.pinnedCount ?? 0) > 0 ? ` · ${s.pinnedCount} findings` : ''}
                  {(s.pollsCount ?? 0) > 0 ? ` · ${s.pollsCount} polls` : ''}
                </p>
                <h2 className="mt-2 font-display text-xl font-semibold text-[#202124] leading-snug">{s.title}</h2>
                <p className="mt-2 text-sm text-[#5C5F66] line-clamp-3 leading-relaxed">{s.prompt}</p>
              </div>
              <div className="pt-4 border-t border-[#F0EFEA] flex items-center justify-between text-xs text-[#5C5F66] tabular-nums">
                <span>{s.ideasCount} ideas · {s.participantsCount} collaborators</span>
                <span>{s.author.displayName}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
