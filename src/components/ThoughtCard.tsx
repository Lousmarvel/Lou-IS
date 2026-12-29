import { useState } from 'react';
import {
  Bookmark,
  BrainCircuit,
  Check,
  Copy,
  ExternalLink,
  Flag,
  FolderPlus,
  Heart,
  MessageCircle,
  Quote,
  Repeat2,
  Share2,
  Trash2,
} from 'lucide-react';
import { api, formatRelativeTime, isSafeHttpUrl } from '../lib/api';
import type { MindraAiContext, PublicUser, SaveTarget, Thought } from '../types';
import { Avatar } from './Avatar';
import { MathBlock } from './MathBlock';
import { SafeImage } from './SafeImage';

interface ThoughtCardProps {
  thought: Thought;
  currentUser: PublicUser | null;
  onOpenThread: (id: string) => void;
  onOpenProfile: (username: string) => void;
  onOpenTopic: (topic: string) => void;
  onQuote: (thought: Thought) => void;
  onOpenSave: (target: SaveTarget) => void;
  onUpdated: (thought: Thought) => void;
  onDeleted?: (thoughtId: string) => void;
  onAskAi?: (ctx: MindraAiContext) => void;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
  showThreadLine?: boolean;
  isDetailMain?: boolean;
}

function renderThoughtBody(text: string, onOpenTopic: (topic: string) => void) {
  const parts = text.split(/(#[a-zA-Z0-9-]{2,28})/g);
  return parts.map((part, idx) => {
    if (/^#[a-zA-Z0-9-]{2,28}$/.test(part)) {
      const clean = part.slice(1).toLowerCase();
      return (
        <button
          key={idx}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenTopic(clean);
          }}
          className="text-[#7057F5] hover:underline font-medium"
        >
          {part}
        </button>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function ThoughtCard({
  thought,
  currentUser,
  onOpenThread,
  onOpenProfile,
  onOpenTopic,
  onQuote,
  onOpenSave,
  onUpdated,
  onDeleted,
  onAskAi,
  onRequireAuth,
  onToast,
  showThreadLine = false,
  isDetailMain = false,
}: ThoughtCardProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [votingOption, setVotingOption] = useState<string | null>(null);

  const canDelete = Boolean(
    currentUser && (currentUser.id === thought.authorId || currentUser.role === 'admin')
  );

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser) return onRequireAuth();
    try {
      const res = await api.toggleThoughtLike(thought.id);
      onUpdated({ ...thought, isLiked: res.liked, likesCount: res.likesCount });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update like.');
    }
  };

  const handleRepost = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser) return onRequireAuth();
    try {
      const res = await api.toggleThoughtRepost(thought.id);
      onUpdated({ ...thought, isReposted: res.reposted, repostsCount: res.repostsCount });
      onToast(res.reposted ? 'Reposted to your followers.' : 'Repost removed.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update repost.');
    }
  };

  const handleBookmark = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser) return onRequireAuth();
    try {
      const res = await api.toggleThoughtBookmark(thought.id);
      onUpdated({
        ...thought,
        isBookmarked: res.bookmarked,
        bookmarksCount: res.bookmarksCount,
      });
      onToast(res.bookmarked ? 'Bookmarked.' : 'Removed bookmark.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update bookmark.');
    }
  };

  const handleFollowToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser) return onRequireAuth();
    try {
      const res = await api.toggleFollow(thought.authorId);
      onUpdated({ ...thought, isFollowingAuthor: res.isFollowing });
      onToast(res.isFollowing ? `Following @${thought.author.username}` : `Unfollowed @${thought.author.username}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update follow status.');
    }
  };

  const handlePollVote = async (optionId: string) => {
    if (!currentUser) return onRequireAuth();
    setVotingOption(optionId);
    try {
      const res = await api.voteOnPoll(thought.id, optionId);
      onUpdated(res.thought);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not record vote.');
    } finally {
      setVotingOption(null);
    }
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const shareText = `"${thought.body.slice(0, 120)}" — @${thought.author.username} on MINDRA`;
    try {
      await navigator.clipboard.writeText(shareText);
      onToast('Thought snippet copied to clipboard.');
    } catch {
      onToast('Unable to copy automatically.');
    }
  };

  const handleCopyCode = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!thought.codeSnippet) return;
    try {
      await navigator.clipboard.writeText(thought.codeSnippet.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onToast('Unable to copy code.');
    }
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteThought(thought.id);
      onDeleted?.(thought.id);
      onToast('Thought deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete thought.');
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return onRequireAuth();
    try {
      await api.reportContent('thought', thought.id, reportReason);
      setReporting(false);
      setReportReason('');
      onToast('Report submitted for moderation.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not submit report.');
    }
  };

  const safeLink =
    thought.resourceLink && isSafeHttpUrl(thought.resourceLink.url)
      ? thought.resourceLink
      : null;

  return (
    <article
      className={`group bg-white transition-colors ${
        isDetailMain
          ? 'p-6 border border-[#E6E4DB] rounded-2xl'
          : 'px-5 py-5 border border-[#E6E4DB] rounded-2xl hover:border-[#CFCFC8]'
      }`}
    >
      <div className="flex gap-3.5">
        <div className="flex flex-col items-center shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenProfile(thought.author.username);
            }}
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7057F5]/40"
          >
            <Avatar src={thought.author.avatarUrl} name={thought.author.displayName} size="md" />
          </button>
          {showThreadLine && <div className="w-px flex-1 bg-[#E6E4DB] mt-2" />}
        </div>

        <div className="flex-1 min-w-0 space-y-3">
          {/* Author header */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenProfile(thought.author.username);
                }}
                className="font-semibold text-[#202124] hover:text-[#7057F5] truncate"
              >
                {thought.author.displayName}
              </button>
              <span className="text-xs text-[#7A7A74]">@{thought.author.username}</span>
              <span aria-hidden="true" className="text-xs text-[#C2C2BA]">·</span>
              <span className="text-xs text-[#7A7A74]">{formatRelativeTime(thought.createdAt)}</span>
              <span aria-hidden="true" className="text-xs text-[#C2C2BA]">·</span>
              <span className="text-xs text-[#5C5F66]">{thought.categoryName}</span>
            </div>

            {currentUser && currentUser.id !== thought.authorId && !isDetailMain && (
              <button
                type="button"
                onClick={handleFollowToggle}
                className={`text-xs font-medium whitespace-nowrap shrink-0 px-2.5 py-1 rounded-lg transition-colors ${
                  thought.isFollowingAuthor
                    ? 'text-[#5C5F66] hover:text-[#202124]'
                    : 'text-[#7057F5] hover:bg-[#EEF5F2]'
                }`}
              >
                {thought.isFollowingAuthor ? 'Following' : 'Follow'}
              </button>
            )}
          </div>

          {/* Main Thought Copy */}
          <div
            onClick={() => !isDetailMain && onOpenThread(thought.id)}
            className={`${isDetailMain ? 'text-[17px] leading-[1.65]' : 'text-[15px] leading-[1.62] cursor-pointer'} text-[#1F1F1D] whitespace-pre-wrap break-words`}
          >
            {renderThoughtBody(thought.body, onOpenTopic)}
          </div>

          {/* Multi-image grid */}
          {thought.images.length > 0 && (
            <div
              className={`grid gap-2 ${
                thought.images.length === 1
                  ? 'grid-cols-1'
                  : thought.images.length === 2
                    ? 'grid-cols-2'
                    : 'grid-cols-2'
              }`}
            >
              {thought.images.map((img, idx) => (
                <div
                  key={`${img.url}-${idx}`}
                  onClick={() => !isDetailMain && onOpenThread(thought.id)}
                  className={`overflow-hidden rounded-xl bg-[#F2F1EB] border border-[#E6E4DB] cursor-pointer ${
                    thought.images.length === 3 && idx === 0
                      ? 'row-span-2 aspect-[4/5]'
                      : thought.images.length === 1
                        ? 'aspect-[16/10] max-h-96'
                        : 'aspect-[4/3]'
                  }`}
                >
                  <SafeImage
                    src={img.url}
                    alt={img.alt}
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Mathematical expression */}
          {thought.mathExpression && <MathBlock expression={thought.mathExpression} />}

          {/* Code snippet */}
          {thought.codeSnippet && (
            <div className="rounded-xl overflow-hidden border border-[#2B2E2C] bg-[#191B1A]">
              <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/10 text-[11px] text-[#C8C8C0]">
                <span className="font-mono">{thought.codeSnippet.language}</span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1 hover:text-white transition-colors"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3.5 text-xs font-mono text-[#F2F1ED] leading-relaxed overflow-x-auto">
                <code>{thought.codeSnippet.code}</code>
              </pre>
            </div>
          )}

          {/* Poll */}
          {thought.poll && (
            <div className="p-4 rounded-xl bg-[#FAFAF8] border border-[#E6E4DB] space-y-2.5">
              <p className="text-sm font-medium text-[#202124]">{thought.poll.question}</p>
              <div className="space-y-2">
                {thought.poll.options.map((opt) => {
                  const showResults = Boolean(thought.poll?.userOptionId || thought.poll?.isExpired);
                  const isSelected = thought.poll?.userOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(thought.poll?.isExpired) || votingOption !== null}
                      onClick={() => void handlePollVote(opt.id)}
                      className={`relative w-full text-left px-3.5 py-2.5 rounded-lg border text-xs overflow-hidden transition-colors ${
                        isSelected
                          ? 'border-[#7057F5] bg-white font-semibold text-[#202124]'
                          : 'border-[#E6E4DB] bg-white hover:border-[#7057F5]/50 text-[#2F2F2C]'
                      }`}
                    >
                      {showResults && (
                        <div
                          className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                            isSelected ? 'bg-[#7057F5]/15' : 'bg-[#ECECE7]'
                          }`}
                          style={{ width: `${opt.percentage}%` }}
                          aria-hidden="true"
                        />
                      )}
                      <div className="relative flex items-center justify-between gap-3">
                        <span>{opt.text}</span>
                        {showResults && (
                          <span className="tabular-nums font-medium text-[#202124]">
                            {opt.percentage}%
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#7A7A74] tabular-nums">
                {thought.poll.totalVotes} {thought.poll.totalVotes === 1 ? 'vote' : 'votes'}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {thought.poll.isExpired ? 'Closed' : 'Open poll'}
              </p>
            </div>
          )}

          {/* Safe Educational Resource Link */}
          {safeLink && (
            <a
              href={safeLink.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="block p-3.5 rounded-xl bg-[#FAFAF8] border border-[#E6E4DB] hover:border-[#7057F5]/50 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#5C5F66]">
                <span>{safeLink.domain}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </div>
              <p className="mt-1 text-sm font-medium text-[#202124] line-clamp-1">
                {safeLink.title}
              </p>
              {safeLink.summary && (
                <p className="mt-0.5 text-xs text-[#5C5F66] line-clamp-2">{safeLink.summary}</p>
              )}
            </a>
          )}

          {/* Quoted Thought Card */}
          {thought.quotedThought && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenThread(thought.quotedThought!.id);
              }}
              className="w-full text-left p-3.5 rounded-xl bg-[#FAFAF8] border border-[#E6E4DB] hover:border-[#7057F5]/40 transition-colors space-y-1.5"
            >
              <div className="flex items-center gap-2 text-xs text-[#5C5F66]">
                <Avatar
                  src={thought.quotedThought.author.avatarUrl}
                  name={thought.quotedThought.author.displayName}
                  size="sm"
                />
                <span className="font-medium text-[#202124]">
                  {thought.quotedThought.author.displayName}
                </span>
                <span>@{thought.quotedThought.author.username}</span>
                <span aria-hidden="true">·</span>
                <span>{thought.quotedThought.categoryName}</span>
              </div>
              <p className="text-xs text-[#3E3E3A] leading-relaxed line-clamp-3">
                {thought.quotedThought.body}
              </p>
            </button>
          )}

          {/* Quiet inline topic list (zero pill clutter) */}
          {thought.topics.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C5F66]">
              {thought.topics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenTopic(topic);
                  }}
                  className="hover:text-[#7057F5] hover:underline"
                >
                  #{topic}
                </button>
              ))}
            </div>
          )}

          {/* Engagement Statistics on detail view */}
          {isDetailMain && (
            <div className="pt-3 border-t border-[#E6E4DB] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C5F66] tabular-nums">
              <span>
                <strong className="font-semibold text-[#202124]">{thought.viewsCount}</strong> views
              </span>
              <span>
                <strong className="font-semibold text-[#202124]">{thought.repliesCount}</strong> replies
              </span>
              <span>
                <strong className="font-semibold text-[#202124]">{thought.repostsCount}</strong> reposts
              </span>
              <span>
                <strong className="font-semibold text-[#202124]">{thought.quotesCount}</strong> quotes
              </span>
              <span>
                <strong className="font-semibold text-[#202124]">{thought.likesCount}</strong> likes
              </span>
              <span>
                <strong className="font-semibold text-[#202124]">{thought.bookmarksCount}</strong> bookmarks
              </span>
            </div>
          )}

          {/* Action Bar */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5F66]">
            <div className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenThread(thought.id);
                }}
                aria-label="Reply and view thread"
                className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[#F2F1EB] hover:text-[#202124] transition-colors tabular-nums"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{thought.repliesCount}</span>
              </button>

              <button
                type="button"
                onClick={handleRepost}
                aria-label="Repost"
                className={`inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[#EEF5F2] transition-colors tabular-nums ${
                  thought.isReposted ? 'text-[#7057F5] font-medium' : 'hover:text-[#7057F5]'
                }`}
              >
                <Repeat2 className="h-4 w-4" />
                <span>{thought.repostsCount}</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!currentUser) return onRequireAuth();
                  onQuote(thought);
                }}
                aria-label="Quote with commentary"
                className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[#F2F1EB] hover:text-[#202124] transition-colors tabular-nums"
              >
                <Quote className="h-3.5 w-3.5" />
                <span>{thought.quotesCount}</span>
              </button>

              <button
                type="button"
                onClick={handleLike}
                aria-label="Like"
                className={`inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[#FBF2F2] transition-colors tabular-nums ${
                  thought.isLiked ? 'text-[#8F1D1D] font-medium' : 'hover:text-[#8F1D1D]'
                }`}
              >
                <Heart className={`h-4 w-4 ${thought.isLiked ? 'fill-current' : ''}`} />
                <span>{thought.likesCount}</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleBookmark}
                aria-label="Bookmark thought"
                title="Bookmark"
                className={`p-1.5 rounded-lg hover:bg-[#EEF5F2] transition-colors ${
                  thought.isBookmarked ? 'text-[#7057F5]' : 'hover:text-[#7057F5]'
                }`}
              >
                <Bookmark className={`h-4 w-4 ${thought.isBookmarked ? 'fill-current' : ''}`} />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!currentUser) return onRequireAuth();
                  onOpenSave({
                    type: 'thought',
                    id: thought.id,
                    title: thought.body.slice(0, 72),
                    thumbnailUrl: thought.images[0]?.url ?? null,
                  });
                }}
                aria-label="Save to collection"
                title="Save to collection"
                className="p-1.5 rounded-lg hover:bg-[#F2F1EB] hover:text-[#202124] transition-colors"
              >
                <FolderPlus className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={handleShare}
                aria-label="Share thought"
                title="Copy share snippet"
                className="p-1.5 rounded-lg hover:bg-[#F2F1EB] hover:text-[#202124] transition-colors"
              >
                <Share2 className="h-4 w-4" />
              </button>

              {onAskAi && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAskAi({
                      title: `Thought by @${thought.author.username}`,
                      content: thought.body,
                      defaultMode: 'breakdown',
                    });
                  }}
                  aria-label="Explore with Mindra AI"
                  title="Explore with Mindra AI"
                  className="p-1.5 rounded-lg hover:bg-[#7057F5]/10 hover:text-[#7057F5] transition-colors"
                >
                  <BrainCircuit className="h-4 w-4" />
                </button>
              )}

              {canDelete ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  aria-label="Delete thought"
                  title="Delete"
                  className="p-1.5 rounded-lg hover:bg-[#FBF2F2] hover:text-[#8F1D1D] transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!currentUser) return onRequireAuth();
                    setReporting((prev) => !prev);
                  }}
                  aria-label="Report thought"
                  title="Report"
                  className="p-1.5 rounded-lg hover:bg-[#F2F1EB] hover:text-[#202124] transition-colors"
                >
                  <Flag className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {reporting && (
            <form onSubmit={handleReport} className="pt-2 flex gap-2">
              <input
                type="text"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Reason for reporting..."
                className="flex-1 px-3 py-1.5 text-xs border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium text-white bg-[#202124] rounded-lg"
              >
                Submit
              </button>
            </form>
          )}
        </div>
      </div>
    </article>
  );
}
