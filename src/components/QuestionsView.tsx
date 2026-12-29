import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BrainCircuit,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  FileText,
  Flag,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { api, formatBytes, formatRelativeTime } from '../lib/api';
import type {
  Answer,
  Attachment,
  Category,
  Community,
  MindraAiContext,
  PublicUser,
  Question,
  SaveTarget,
  ThreadComment,
} from '../types';
import { Avatar } from './Avatar';
import { RichText } from './RichText';
import { RichTextEditor } from './RichTextEditor';
import { SafeImage } from './SafeImage';

interface QuestionsViewProps {
  user: PublicUser | null;
  categories: Category[];
  selectedQuestionId: string | null;
  onSelectQuestion: (id: string | null) => void;
  onOpenProfile: (username: string) => void;
  onOpenCommunity: (slug: string) => void;
  onOpenSave: (target: SaveTarget) => void;
  onAskAi?: (ctx: MindraAiContext) => void;
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

function AttachmentList({ attachments }: { attachments: Attachment[] }) {
  if (!attachments.length) return null;
  return (
    <div className="mt-4 space-y-3">
      {attachments.map((att) =>
        att.kind === 'image' ? (
          <div key={att.id} className="rounded-xl overflow-hidden bg-[#F2F1EB] border border-[#E6E4DB] max-w-xl">
            <SafeImage src={att.url} alt={att.name} className="w-full max-h-[420px] object-contain bg-[#F2F1EB]" />
            <p className="px-3.5 py-2 text-xs text-[#5C5F66] border-t border-[#E6E4DB]">{att.name}</p>
          </div>
        ) : (
          <a
            key={att.id}
            href={att.url}
            download={att.name}
            className="inline-flex items-center gap-2.5 px-3.5 py-2.5 bg-[#F2F1EB] hover:bg-[#ECECE7] border border-[#E6E4DB] rounded-xl text-xs font-medium text-[#202124] transition-colors mr-2"
          >
            <FileText className="h-4 w-4 text-[#7057F5]" />
            <span>{att.name}</span>
            <span className="text-[#7A7A74] tabular-nums">{formatBytes(att.sizeBytes)}</span>
          </a>
        )
      )}
    </div>
  );
}

export function QuestionsView({
  user,
  categories,
  selectedQuestionId,
  onSelectQuestion,
  onOpenProfile,
  onOpenCommunity,
  onOpenSave,
  onAskAi,
  onRequireAuth,
  onToast,
}: QuestionsViewProps) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<'recent' | 'popular' | 'unanswered'>('recent');

  // Ask question composer
  const [asking, setAsking] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newCat, setNewCat] = useState(categories[0]?.slug || 'architecture');
  const [newComId, setNewComId] = useState('');
  const [newTags, setNewTags] = useState('');
  const [newAttachments, setNewAttachments] = useState<Attachment[]>([]);
  const [submittingQ, setSubmittingQ] = useState(false);

  // Detail state
  const [detailQ, setDetailQ] = useState<Question | null>(null);
  const [qComments, setQComments] = useState<ThreadComment[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [answerSort, setAnswerSort] = useState<'relevance' | 'votes' | 'date'>('relevance');
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Answer composer & comments
  const [answerBody, setAnswerBody] = useState('');
  const [answerAttachments, setAnswerAttachments] = useState<Attachment[]>([]);
  const [postingAnswer, setPostingAnswer] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [openCommentKey, setOpenCommentKey] = useState<string | null>(null);
  const [reportingTarget, setReportingTarget] = useState<{ type: 'question' | 'answer'; id: string } | null>(null);
  const [reportReason, setReportReason] = useState('');

  useEffect(() => {
    api
      .listCommunities()
      .then((res) => setCommunities(res.items))
      .catch(() => {});
  }, []);

  const loadList = async () => {
    setLoading(true);
    try {
      const res = await api.listQuestions({ q: search.trim() || undefined, category, sort });
      setQuestions(res.items);
    } catch {
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedQuestionId) {
      const timer = window.setTimeout(() => void loadList(), 180);
      return () => window.clearTimeout(timer);
    }
  }, [selectedQuestionId, search, category, sort, user?.id]);

  const loadDetail = async (id: string, nextSort: 'relevance' | 'votes' | 'date' = answerSort) => {
    setLoadingDetail(true);
    try {
      const res = await api.getQuestionDetail(id, nextSort);
      setDetailQ(res.question);
      setQComments(res.comments);
      setAnswers(res.answers);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Question not found.');
      setDetailQ(null);
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (selectedQuestionId) {
      void loadDetail(selectedQuestionId, answerSort);
    }
  }, [selectedQuestionId, answerSort, user?.id]);

  const handleAskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setSubmittingQ(true);
    try {
      const tags = newTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await api.createQuestion({
        title: newTitle,
        body: newBody,
        categorySlug: newCat,
        tags,
        communityId: newComId || null,
        attachments: newAttachments,
      });
      setAsking(false);
      setNewTitle('');
      setNewBody('');
      setNewTags('');
      setNewComId('');
      setNewAttachments([]);
      onToast('Question published.');
      onSelectQuestion(res.question.id);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not publish question.');
    } finally {
      setSubmittingQ(false);
    }
  };

  const handleVote = async (targetType: 'question' | 'answer', targetId: string, value: 1 | -1) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.castVote(targetType, targetId, value);
      if (targetType === 'question' && detailQ && detailQ.id === targetId) {
        setDetailQ({ ...detailQ, voteScore: res.score, userVote: res.userVote });
      }
      if (targetType === 'answer') {
        setAnswers((prev) =>
          prev.map((a) =>
            a.id === targetId
              ? { ...a, voteScore: res.score, upvotes: res.upvotes, downvotes: res.downvotes, userVote: res.userVote }
              : a
          )
        );
      }
      setQuestions((prev) =>
        prev.map((q) => (q.id === targetId ? { ...q, voteScore: res.score, userVote: res.userVote } : q))
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not record vote.');
    }
  };

  const handlePostAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailQ) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    setPostingAnswer(true);
    try {
      const res = await api.createAnswer(detailQ.id, {
        body: answerBody,
        attachments: answerAttachments,
      });
      setAnswers((prev) => [...prev, res.answer]);
      setDetailQ({ ...detailQ, answersCount: detailQ.answersCount + 1 });
      setAnswerBody('');
      setAnswerAttachments([]);
      onToast('Answer posted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post answer.');
    } finally {
      setPostingAnswer(false);
    }
  };

  const handleAccept = async (answerId: string) => {
    if (!detailQ) return;
    try {
      const res = await api.acceptAnswer(detailQ.id, answerId);
      setDetailQ({ ...detailQ, acceptedAnswerId: res.acceptedAnswerId });
      setAnswers((prev) =>
        prev.map((a) => ({ ...a, isAccepted: res.acceptedAnswerId === a.id }))
      );
      onToast(res.acceptedAnswerId ? 'Marked as accepted answer (+15 rep).' : 'Accepted status removed.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update accepted status.');
    }
  };

  const handleAddComment = async (parentType: 'question' | 'answer', parentId: string) => {
    if (!detailQ) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    const key = `${parentType}:${parentId}`;
    const body = (commentDrafts[key] || '').trim();
    if (!body) return;
    try {
      const res = await api.addThreadComment(detailQ.id, { parentType, parentId, body });
      if (parentType === 'question') {
        setQComments((prev) => [...prev, res.comment]);
      } else {
        setAnswers((prev) =>
          prev.map((a) =>
            a.id === parentId ? { ...a, comments: [...a.comments, res.comment] } : a
          )
        );
      }
      setCommentDrafts((prev) => ({ ...prev, [key]: '' }));
      setOpenCommentKey(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post comment.');
    }
  };

  const handleDeleteQuestion = async () => {
    if (!detailQ) return;
    try {
      await api.deleteQuestion(detailQ.id);
      onToast('Question removed.');
      onSelectQuestion(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete question.');
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingTarget) return;
    try {
      await api.reportContent(reportingTarget.type, reportingTarget.id, reportReason);
      setReportingTarget(null);
      setReportReason('');
      onToast('Content flagged for moderation review.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not submit report.');
    }
  };

  /* ---------- Question Detail View ---------- */
  if (selectedQuestionId) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <button
          type="button"
          onClick={() => onSelectQuestion(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C5F66] hover:text-[#202124]"
        >
          <ArrowLeft className="h-4 w-4" />
          All Questions
        </button>

        {loadingDetail || !detailQ ? (
          <p className="text-sm text-[#5C5F66] py-12">
            {loadingDetail ? 'Loading discussion...' : 'Question unavailable.'}
          </p>
        ) : (
          <>
            {/* Question header & body */}
            <article className="pb-8 border-b border-[#E6E4DB]">
              <div className="flex items-start gap-5">
                {/* Vertical vote rail */}
                <div className="flex flex-col items-center gap-1 shrink-0 pt-1">
                  <button
                    type="button"
                    aria-label="Upvote question"
                    onClick={() => handleVote('question', detailQ.id, 1)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      detailQ.userVote === 1
                        ? 'bg-[#EEF5F2] text-[#7057F5]'
                        : 'text-[#5C5F66] hover:bg-[#F2F1EB]'
                    }`}
                  >
                    <ChevronUp className="h-5 w-5" />
                  </button>
                  <span className="text-base font-semibold text-[#202124] tabular-nums">
                    {detailQ.voteScore}
                  </span>
                  <button
                    type="button"
                    aria-label="Downvote question"
                    onClick={() => handleVote('question', detailQ.id, -1)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      detailQ.userVote === -1
                        ? 'bg-[#FBF2F2] text-[#8F1D1D]'
                        : 'text-[#5C5F66] hover:bg-[#F2F1EB]'
                    }`}
                  >
                    <ChevronDown className="h-5 w-5" />
                  </button>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5C5F66] mb-2">
                    <span>{detailQ.categoryName}</span>
                    {detailQ.communityName && detailQ.communitySlug && (
                      <>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => onOpenCommunity(detailQ.communitySlug!)}
                          className="text-[#7057F5] hover:underline"
                        >
                          {detailQ.communityName}
                        </button>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{detailQ.viewsCount} views</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(detailQ.createdAt)}</span>
                  </div>

                  <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#202124] leading-tight">
                    {detailQ.title}
                  </h1>

                  <div className="mt-4">
                    <RichText content={detailQ.body} />
                  </div>

                  <AttachmentList attachments={detailQ.attachments} />

                  {detailQ.tags.length > 0 && (
                    <p className="mt-4 text-xs text-[#7A7A74]">
                      Topics: {detailQ.tags.join(', ')}
                    </p>
                  )}

                  {/* Footer row: Author + Actions */}
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#F0EFEA]">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(detailQ.author.username)}
                      className="flex items-center gap-2.5 text-left group"
                    >
                      <Avatar src={detailQ.author.avatarUrl} name={detailQ.author.displayName} size="sm" />
                      <div>
                        <p className="text-xs font-medium text-[#202124] group-hover:text-[#7057F5]">
                          {detailQ.author.displayName}
                        </p>
                        <p className="text-[11px] text-[#5C5F66] tabular-nums">
                          {detailQ.author.reputation ?? 0} reputation
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2">
                      {onAskAi && (
                        <button
                          type="button"
                          onClick={() =>
                            onAskAi({
                              title: detailQ.title,
                              content: detailQ.body,
                              defaultMode: 'explain',
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#7057F5]/30 text-[#7057F5] rounded-lg hover:bg-[#7057F5]/10 transition-colors"
                        >
                          <BrainCircuit className="h-3.5 w-3.5" />
                          Ask Mindra AI
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!user) {
                            onRequireAuth();
                            return;
                          }
                          onOpenSave({
                            type: 'question',
                            id: detailQ.id,
                            title: detailQ.title,
                            thumbnailUrl: detailQ.attachments.find((a) => a.kind === 'image')?.url ?? null,
                          });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E6E4DB] rounded-lg hover:bg-[#F2F1EB]"
                      >
                        <Bookmark
                          className="h-3.5 w-3.5"
                          fill={detailQ.savedBoardIds.length > 0 ? 'currentColor' : 'none'}
                        />
                        {detailQ.savedBoardIds.length > 0 ? 'Saved' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          user
                            ? setReportingTarget({ type: 'question', id: detailQ.id })
                            : onRequireAuth()
                        }
                        aria-label="Report question"
                        className="p-1.5 text-[#5C5F66] hover:text-[#8F1D1D] rounded-lg hover:bg-[#F2F1EB]"
                      >
                        <Flag className="h-4 w-4" />
                      </button>
                      {user && (user.id === detailQ.authorId || user.role === 'admin') && (
                        <button
                          type="button"
                          onClick={handleDeleteQuestion}
                          aria-label="Delete question"
                          className="p-1.5 text-[#8F1D1D] rounded-lg hover:bg-[#FBF2F2]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Follow-up comments on question */}
                  <div className="mt-5 pl-3 border-l border-[#E6E4DB] space-y-2.5">
                    {qComments.map((c) => (
                      <div key={c.id} className="text-xs text-[#3E3E3A] leading-relaxed">
                        <span>{c.body}</span>{' '}
                        <span className="text-[#7A7A74]">
                          —{' '}
                          <button
                            type="button"
                            onClick={() => onOpenProfile(c.author.username)}
                            className="font-medium text-[#202124] hover:text-[#7057F5]"
                          >
                            {c.author.displayName}
                          </button>{' '}
                          · {formatRelativeTime(c.createdAt)}
                        </span>
                      </div>
                    ))}
                    {openCommentKey === `question:${detailQ.id}` ? (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={commentDrafts[`question:${detailQ.id}`] || ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({
                              ...prev,
                              [`question:${detailQ.id}`]: e.target.value,
                            }))
                          }
                          placeholder="Add a clarification or follow-up comment..."
                          className="flex-1 px-3 py-1.5 text-xs border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5]"
                        />
                        <button
                          type="button"
                          onClick={() => void handleAddComment('question', detailQ.id)}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-[#7057F5] rounded-lg"
                        >
                          Post
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          user ? setOpenCommentKey(`question:${detailQ.id}`) : onRequireAuth()
                        }
                        className="text-xs text-[#5C5F66] hover:text-[#7057F5]"
                      >
                        Add comment
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>

            {/* Report inline box */}
            {reportingTarget && (
              <form
                onSubmit={handleSubmitReport}
                className="p-4 bg-[#F2F1EB] border border-[#E6E4DB] rounded-xl space-y-2.5"
              >
                <p className="text-xs font-medium text-[#202124]">
                  Report this {reportingTarget.type}
                </p>
                <textarea
                  required
                  rows={2}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Describe why this content should be reviewed..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E6E4DB] rounded-lg"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReportingTarget(null)}
                    className="px-3 py-1.5 text-xs text-[#5C5F66]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#8F1D1D] rounded-lg"
                  >
                    Submit Report
                  </button>
                </div>
              </form>
            )}

            {/* Answers Header + Sort */}
            <section className="space-y-6">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <h2 className="font-display text-2xl font-semibold text-[#202124] tabular-nums">
                  {answers.length} {answers.length === 1 ? 'Answer' : 'Answers'}
                </h2>
                <div className="flex items-center gap-1 p-1 bg-[#F2F1EB] rounded-lg text-xs">
                  {(['relevance', 'votes', 'date'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setAnswerSort(mode)}
                      className={`px-3 py-1.5 rounded-md font-medium capitalize transition-colors ${
                        answerSort === mode ? 'bg-white text-[#202124] shadow-xs' : 'text-[#5C5F66]'
                      }`}
                    >
                      {mode === 'votes' ? 'Popular' : mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[#E6E4DB]">
                {answers.map((ans) => (
                  <article
                    key={ans.id}
                    className={`py-7 flex items-start gap-5 ${ans.isAccepted ? 'bg-[#F4F8F6] -mx-4 px-4 rounded-2xl' : ''}`}
                  >
                    <div className="flex flex-col items-center gap-1 shrink-0 pt-1">
                      <button
                        type="button"
                        aria-label="Upvote answer"
                        onClick={() => handleVote('answer', ans.id, 1)}
                        className={`p-1.5 rounded-lg transition-colors ${
                          ans.userVote === 1
                            ? 'bg-[#EEF5F2] text-[#7057F5]'
                            : 'text-[#5C5F66] hover:bg-[#F2F1EB]'
                        }`}
                      >
                        <ChevronUp className="h-5 w-5" />
                      </button>
                      <span className="text-sm font-semibold text-[#202124] tabular-nums">
                        {ans.voteScore}
                      </span>
                      <button
                        type="button"
                        aria-label="Downvote answer"
                        onClick={() => handleVote('answer', ans.id, -1)}
                        className={`p-1.5 rounded-lg transition-colors ${
                          ans.userVote === -1
                            ? 'bg-[#FBF2F2] text-[#8F1D1D]'
                            : 'text-[#5C5F66] hover:bg-[#F2F1EB]'
                        }`}
                      >
                        <ChevronDown className="h-5 w-5" />
                      </button>

                      {ans.isAccepted && (
                        <CheckCircle2
                          aria-label="Accepted answer"
                          className="h-5 w-5 text-[#7057F5] mt-1"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      {ans.isAccepted && (
                        <p className="text-xs font-medium text-[#7057F5] mb-2">Accepted Answer</p>
                      )}
                      <RichText content={ans.body} />
                      <AttachmentList attachments={ans.attachments} />

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(ans.author.username)}
                          className="flex items-center gap-2 text-left group"
                        >
                          <Avatar src={ans.author.avatarUrl} name={ans.author.displayName} size="sm" />
                          <span className="text-xs font-medium text-[#202124] group-hover:text-[#7057F5]">
                            {ans.author.displayName}
                          </span>
                          <span className="text-xs text-[#7A7A74] tabular-nums">
                            · {ans.author.reputation ?? 0} rep · {formatRelativeTime(ans.createdAt)}
                          </span>
                        </button>

                        <div className="flex items-center gap-2">
                          {user && user.id === detailQ.authorId && (
                            <button
                              type="button"
                              onClick={() => handleAccept(ans.id)}
                              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                                ans.isAccepted
                                  ? 'bg-[#7057F5] text-white border-[#7057F5]'
                                  : 'bg-white text-[#202124] border-[#E6E4DB] hover:bg-[#EEF5F2]'
                              }`}
                            >
                              {ans.isAccepted ? 'Accepted' : 'Mark Accepted'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (!user) {
                                onRequireAuth();
                                return;
                              }
                              onOpenSave({
                                type: 'answer',
                                id: ans.id,
                                title: `Answer to: ${detailQ.title}`,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#5C5F66] hover:text-[#202124] border border-[#E6E4DB] rounded-lg bg-white"
                          >
                            <Bookmark
                              className="h-3.5 w-3.5"
                              fill={ans.savedBoardIds.length > 0 ? 'currentColor' : 'none'}
                            />
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              user
                                ? setReportingTarget({ type: 'answer', id: ans.id })
                                : onRequireAuth()
                            }
                            aria-label="Report answer"
                            className="p-1.5 text-[#5C5F66] hover:text-[#8F1D1D]"
                          >
                            <Flag className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Nested comments on answer */}
                      <div className="mt-4 pl-3 border-l border-[#E6E4DB] space-y-2">
                        {ans.comments.map((c) => (
                          <div key={c.id} className="text-xs text-[#3E3E3A] leading-relaxed">
                            <span>{c.body}</span>{' '}
                            <span className="text-[#7A7A74]">
                              —{' '}
                              <button
                                type="button"
                                onClick={() => onOpenProfile(c.author.username)}
                                className="font-medium text-[#202124] hover:text-[#7057F5]"
                              >
                                {c.author.displayName}
                              </button>{' '}
                              · {formatRelativeTime(c.createdAt)}
                            </span>
                          </div>
                        ))}
                        {openCommentKey === `answer:${ans.id}` ? (
                          <div className="flex gap-2 pt-1">
                            <input
                              type="text"
                              value={commentDrafts[`answer:${ans.id}`] || ''}
                              onChange={(e) =>
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [`answer:${ans.id}`]: e.target.value,
                                }))
                              }
                              placeholder="Write a follow-up comment..."
                              className="flex-1 px-3 py-1.5 text-xs bg-white border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5]"
                            />
                            <button
                              type="button"
                              onClick={() => void handleAddComment('answer', ans.id)}
                              className="px-3 py-1.5 text-xs font-medium text-white bg-[#7057F5] rounded-lg"
                            >
                              Post
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              user ? setOpenCommentKey(`answer:${ans.id}`) : onRequireAuth()
                            }
                            className="text-xs text-[#5C5F66] hover:text-[#7057F5]"
                          >
                            Reply / comment
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {/* Write an answer */}
              <form onSubmit={handlePostAnswer} className="pt-6 border-t border-[#E6E4DB] space-y-4">
                <h3 className="font-display text-xl font-semibold text-[#202124]">Your Answer</h3>
                <RichTextEditor
                  value={answerBody}
                  onChange={setAnswerBody}
                  placeholder="Share a clear explanation, evidence, diagrams, or study notes..."
                  attachments={answerAttachments}
                  onAttachmentsChange={setAnswerAttachments}
                  isAuthenticated={Boolean(user)}
                  onRequireAuth={onRequireAuth}
                  onError={onToast}
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={postingAnswer || answerBody.trim().length < 5}
                    className="px-6 py-2.5 text-sm font-medium text-white bg-[#7057F5] hover:bg-[#5A40E6] disabled:opacity-50 rounded-lg"
                  >
                    {postingAnswer ? 'Posting...' : 'Post Answer'}
                  </button>
                </div>
              </form>
            </section>
          </>
        )}
      </div>
    );
  }

  /* ---------- Questions List View ---------- */
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6E4DB]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#202124]">
            Questions
          </h1>
          <p className="mt-1.5 text-sm text-[#5C5F66]">
            Structured academic Q&amp;A with rich formatting, image or PDF attachments, voting, and accepted solutions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!user) {
              onRequireAuth();
              return;
            }
            setAsking((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-[#7057F5] hover:bg-[#5A40E6] rounded-lg whitespace-nowrap shrink-0 self-start"
        >
          <Plus className="h-4 w-4" />
          Ask Question
        </button>
      </div>

      {/* Ask composer */}
      {asking && (
        <form
          onSubmit={handleAskSubmit}
          className="p-6 bg-[#FAFAF8] border border-[#E6E4DB] rounded-2xl space-y-4 animate-fade-in"
        >
          <h2 className="font-display text-xl font-semibold text-[#202124]">Ask the Community</h2>
          <div>
            <label className="block text-xs font-medium text-[#202124] mb-1">Question title</label>
            <input
              type="text"
              required
              minLength={5}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Be specific and concise (e.g. How does thermal mass reduce glare?)"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E4DB] rounded-xl focus:outline-none focus:border-[#7057F5]"
            />
          </div>
          <RichTextEditor
            value={newBody}
            onChange={setNewBody}
            placeholder="Describe context, references, or what you have already tried..."
            attachments={newAttachments}
            onAttachmentsChange={setNewAttachments}
            isAuthenticated={Boolean(user)}
            onRequireAuth={onRequireAuth}
            onError={onToast}
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-[#E6E4DB] rounded-lg"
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
              className="px-3 py-2 text-sm bg-white border border-[#E6E4DB] rounded-lg"
            >
              <option value="">No specific community</option>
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
              className="px-3 py-2 text-sm bg-white border border-[#E6E4DB] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAsking(false)}
              className="px-4 py-2 text-sm text-[#5C5F66]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingQ}
              className="px-5 py-2 text-sm font-medium text-white bg-[#7057F5] hover:bg-[#5A40E6] disabled:opacity-60 rounded-lg"
            >
              {submittingQ ? 'Publishing...' : 'Publish Question'}
            </button>
          </div>
        </form>
      )}

      {/* Search & filter bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#7A7A74] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions or tags..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-[#F2F1EB] border border-transparent focus:border-[#7057F5] focus:bg-white rounded-xl focus:outline-none"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 text-sm bg-[#F2F1EB] border border-[#E6E4DB] rounded-xl"
        >
          <option value="all">All Subjects</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1 p-1 bg-[#F2F1EB] rounded-xl shrink-0">
          {(['recent', 'popular', 'unanswered'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setSort(mode)}
              className={`flex-1 md:flex-none px-3 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors ${
                sort === mode ? 'bg-white text-[#202124] shadow-xs' : 'text-[#5C5F66]'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Question list */}
      {loading ? (
        <p className="text-sm text-[#5C5F66] py-12 text-center">Loading questions...</p>
      ) : questions.length === 0 ? (
        <p className="text-sm text-[#5C5F66] py-16 text-center">
          No questions match your filters yet.
        </p>
      ) : (
        <div className="divide-y divide-[#E6E4DB] border-t border-[#E6E4DB]">
          {questions.map((q) => (
            <article key={q.id} className="py-6 flex gap-5 items-start">
              <div className="hidden sm:flex flex-col items-end w-20 shrink-0 text-right tabular-nums text-xs text-[#5C5F66] pt-0.5 space-y-1">
                <span className="font-semibold text-[#202124]">{q.voteScore} votes</span>
                <span className={q.acceptedAnswerId ? 'text-[#7057F5] font-medium' : ''}>
                  {q.answersCount} {q.answersCount === 1 ? 'answer' : 'answers'}
                </span>
                <span className="text-[#7A7A74]">{q.viewsCount} views</span>
              </div>

              <div className="flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectQuestion(q.id)}
                  className="text-left block w-full font-display text-xl font-semibold text-[#202124] hover:text-[#7057F5] leading-snug transition-colors"
                >
                  {q.title}
                </button>
                <p className="mt-1.5 text-sm text-[#5C5F66] line-clamp-2">
                  {q.body.replace(/[#>*`]/g, '')}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#7A7A74]">
                  <span className="text-[#5C5F66]">{q.categoryName}</span>
                  {q.tags.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{q.tags.slice(0, 4).join(', ')}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenProfile(q.author.username)}
                    className="hover:text-[#202124]"
                  >
                    {q.author.displayName}
                  </button>
                  <span aria-hidden="true">·</span>
                  <span>{formatRelativeTime(q.createdAt)}</span>
                  {q.acceptedAnswerId && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-[#7057F5] font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Accepted answer
                      </span>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
