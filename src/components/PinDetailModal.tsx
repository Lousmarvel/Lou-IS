import { useEffect, useState } from 'react';
import { Bookmark, Flag, Heart, Lock, Send, Share2, Trash2, X } from 'lucide-react';
import { api, aspectRatioClass, formatRelativeTime } from '../lib/api';
import type { Category, CommentItem, Pin, PinVisibility, PublicUser } from '../types';
import { Avatar } from './Avatar';
import { SafeImage } from './SafeImage';

interface PinDetailModalProps {
  pinId: string | null;
  currentUser: PublicUser | null;
  categories: Category[];
  onClose: () => void;
  onSelectPin: (pinId: string) => void;
  onOpenProfile: (username: string) => void;
  onOpenSave: (pin: Pin) => void;
  onRequireAuth: () => void;
  onPinUpdated: (pin: Pin) => void;
  onPinDeleted: (pinId: string) => void;
  onToast: (message: string) => void;
}

export function PinDetailModal({
  pinId,
  currentUser,
  categories,
  onClose,
  onSelectPin,
  onOpenProfile,
  onOpenSave,
  onRequireAuth,
  onPinUpdated,
  onPinDeleted,
  onToast,
}: PinDetailModalProps) {
  const [pin, setPin] = useState<Pin | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [related, setRelated] = useState<Pin[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCat, setEditCat] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editVisibility, setEditVisibility] = useState<PinVisibility>('public');

  useEffect(() => {
    if (!pinId) {
      setPin(null);
      return;
    }
    setLoading(true);
    setError(null);
    setReporting(false);
    setEditing(false);
    api
      .getPinDetail(pinId)
      .then((res) => {
        setPin(res.pin);
        setComments(res.comments);
        setRelated(res.related);
        setEditTitle(res.pin.title);
        setEditDesc(res.pin.description);
        setEditCat(res.pin.categorySlug);
        setEditTags(res.pin.tags.join(', '));
        setEditVisibility(res.pin.visibility);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load photograph.'))
      .finally(() => setLoading(false));
  }, [pinId]);

  useEffect(() => {
    if (!pinId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pinId, onClose]);

  if (!pinId) return null;

  const canModify =
    pin && currentUser && (currentUser.id === pin.uploaderId || currentUser.role === 'admin');

  const handleLike = async () => {
    if (!pin) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.toggleLike(pin.id);
      const next = { ...pin, isLiked: res.liked, likesCount: res.likesCount };
      setPin(next);
      onPinUpdated(next);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update like.');
    }
  };

  const handleShare = async () => {
    if (!pin) return;
    const url = `${window.location.origin}/#pin/${pin.id}`;
    try {
      await navigator.clipboard.writeText(url);
      onToast('Share link copied to clipboard.');
    } catch {
      onToast('Link ready in the browser address bar.');
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!commentBody.trim()) return;
    setSubmittingComment(true);
    try {
      const res = await api.addComment(pin.id, commentBody.trim());
      setComments((prev) => [...prev, res.comment]);
      const next = { ...pin, commentsCount: pin.commentsCount + 1 };
      setPin(next);
      onPinUpdated(next);
      setCommentBody('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!pin) return;
    try {
      await api.deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      const next = { ...pin, commentsCount: Math.max(0, pin.commentsCount - 1) };
      setPin(next);
      onPinUpdated(next);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete comment.');
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      await api.reportPin(pin.id, reportReason);
      setReporting(false);
      setReportReason('');
      onToast('Thank you. This photograph has been flagged for review.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not submit report.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin) return;
    try {
      const tags = editTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await api.updatePin(pin.id, {
        title: editTitle,
        description: editDesc,
        categorySlug: editCat,
        tags,
        visibility: editVisibility,
      });
      setPin(res.pin);
      onPinUpdated(res.pin);
      setEditing(false);
      onToast('Photograph details updated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update photograph.');
    }
  };

  const handleDeletePin = async () => {
    if (!pin) return;
    try {
      await api.deletePin(pin.id);
      onPinDeleted(pin.id);
      onToast('Photograph removed.');
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete photograph.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/55 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Photograph details"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-w-5xl mx-auto bg-white rounded-2xl border border-[#E6E6E2] overflow-hidden shadow-2xl animate-fade-in">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#E6E6E2]">
          <div className="flex items-center gap-2 text-xs text-[#575753] min-w-0">
            <span className="truncate">{pin?.categoryName || 'Gallery'}</span>
            {pin?.visibility === 'private' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#141413]">
                  <Lock className="h-3 w-3" /> Private
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 text-[#575753] hover:text-[#141413] rounded-lg hover:bg-[#F6F6F4]"
            aria-label="Close photograph detail"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading ? (
          <div className="p-16 text-center text-sm text-[#575753]">Loading photograph...</div>
        ) : error || !pin ? (
          <div className="p-16 text-center text-sm text-[#8F1D1D]">{error || 'Photograph unavailable.'}</div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Media pane */}
              <div className="lg:col-span-7 bg-[#F6F6F4] flex items-center justify-center p-4 sm:p-6">
                <SafeImage
                  src={pin.imageUrl}
                  alt={pin.title}
                  loading="eager"
                  className="max-h-[72vh] w-auto max-w-full rounded-xl object-contain"
                />
              </div>

              {/* Metadata & interaction pane */}
              <div className="lg:col-span-5 flex flex-col max-h-[76vh] overflow-y-auto p-6 space-y-6">
                {/* Action row */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLike}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors tabular-nums ${
                        pin.isLiked
                          ? 'border-[#ECCACA] bg-[#FBF2F2] text-[#8F1D1D]'
                          : 'border-[#E6E6E2] bg-white text-[#141413] hover:bg-[#F6F6F4]'
                      }`}
                    >
                      <Heart className="h-4 w-4" fill={pin.isLiked ? 'currentColor' : 'none'} />
                      {pin.likesCount}
                    </button>
                    <button
                      type="button"
                      onClick={handleShare}
                      aria-label="Share photograph"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E6E6E2] text-[#141413] hover:bg-[#F6F6F4] transition-colors"
                    >
                      <Share2 className="h-4 w-4" />
                      Share
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!currentUser) {
                          onRequireAuth();
                          return;
                        }
                        setReporting((v) => !v);
                      }}
                      aria-label="Report photograph"
                      className="p-2 text-[#575753] hover:text-[#8F1D1D] rounded-lg hover:bg-[#F6F6F4] transition-colors"
                    >
                      <Flag className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenSave(pin)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      pin.savedBoardIds.length > 0
                        ? 'bg-[#141413] text-white'
                        : 'bg-[#1B4D3E] text-white hover:bg-[#143B2F]'
                    }`}
                  >
                    <Bookmark
                      className="h-4 w-4"
                      fill={pin.savedBoardIds.length > 0 ? 'currentColor' : 'none'}
                    />
                    {pin.savedBoardIds.length > 0 ? 'Saved' : 'Save'}
                  </button>
                </div>

                {/* Report form */}
                {reporting && (
                  <form
                    onSubmit={handleReport}
                    className="p-4 bg-[#F6F6F4] rounded-xl space-y-2.5 border border-[#E6E6E2]"
                  >
                    <p className="text-xs font-medium text-[#141413]">Report this photograph</p>
                    <textarea
                      required
                      rows={2}
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder="Briefly describe the issue (e.g. copyright, inappropriate content)..."
                      className="w-full px-3 py-2 text-xs bg-white border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReporting(false)}
                        className="px-3 py-1.5 text-xs text-[#575753] hover:text-[#141413]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1.5 text-xs font-medium text-white bg-[#8F1D1D] rounded-lg hover:bg-[#721717]"
                      >
                        Submit Report
                      </button>
                    </div>
                  </form>
                )}

                {/* Title, description or inline editor */}
                {editing ? (
                  <form onSubmit={handleSaveEdit} className="space-y-3 border-t border-[#E6E6E2] pt-4">
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#E6E6E2] rounded-lg"
                      placeholder="Title"
                    />
                    <textarea
                      rows={3}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#E6E6E2] rounded-lg"
                      placeholder="Description"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={editCat}
                        onChange={(e) => setEditCat(e.target.value)}
                        className="px-3 py-2 text-xs border border-[#E6E6E2] rounded-lg bg-white"
                      >
                        {categories.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editVisibility}
                        onChange={(e) => setEditVisibility(e.target.value as PinVisibility)}
                        className="px-3 py-2 text-xs border border-[#E6E6E2] rounded-lg bg-white"
                      >
                        <option value="public">Public</option>
                        <option value="private">Private</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={editTags}
                      onChange={(e) => setEditTags(e.target.value)}
                      placeholder="Comma-separated tags"
                      className="w-full px-3 py-2 text-xs border border-[#E6E6E2] rounded-lg"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="px-3 py-1.5 text-xs text-[#575753]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg"
                      >
                        Save Changes
                      </button>
                    </div>
                  </form>
                ) : (
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-[#141413] leading-tight">
                      {pin.title}
                    </h2>
                    {pin.description && (
                      <p className="mt-2.5 text-sm text-[#575753] leading-relaxed">
                        {pin.description}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#7A7A74]">
                      <span>{pin.categoryName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(pin.createdAt)}</span>
                      {pin.tags.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{pin.tags.join(', ')}</span>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Uploader row */}
                <div className="flex items-center justify-between gap-3 py-4 border-y border-[#E6E6E2]">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProfile(pin.uploader.username);
                    }}
                    className="flex items-center gap-3 min-w-0 text-left group"
                  >
                    <Avatar src={pin.uploader.avatarUrl} name={pin.uploader.displayName} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#141413] group-hover:text-[#1B4D3E] truncate">
                        {pin.uploader.displayName}
                      </p>
                      <p className="text-xs text-[#575753] truncate">@{pin.uploader.username}</p>
                    </div>
                  </button>

                  {canModify && !editing && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditing(true)}
                        className="px-2.5 py-1.5 text-xs font-medium text-[#141413] border border-[#E6E6E2] rounded-lg hover:bg-[#F6F6F4]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={handleDeletePin}
                        aria-label="Delete photograph"
                        className="p-1.5 text-[#8F1D1D] border border-[#ECCACA] rounded-lg hover:bg-[#FBF2F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Comments section */}
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-[#141413] tabular-nums">
                    Comments ({comments.length})
                  </h3>

                  {comments.length === 0 ? (
                    <p className="text-xs text-[#7A7A74]">No comments yet. Share your thoughts below.</p>
                  ) : (
                    <div className="space-y-3.5">
                      {comments.map((comment) => {
                        const canDelete =
                          currentUser &&
                          (currentUser.id === comment.userId || currentUser.role === 'admin');
                        return (
                          <div key={comment.id} className="flex gap-2.5">
                            <Avatar
                              src={comment.author.avatarUrl}
                              name={comment.author.displayName}
                              size="sm"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onOpenProfile(comment.author.username);
                                  }}
                                  className="text-xs font-medium text-[#141413] hover:text-[#1B4D3E]"
                                >
                                  {comment.author.displayName}
                                </button>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="text-[11px] text-[#7A7A74]">
                                    {formatRelativeTime(comment.createdAt)}
                                  </span>
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteComment(comment.id)}
                                      className="text-[#7A7A74] hover:text-[#8F1D1D]"
                                      aria-label="Delete comment"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="mt-0.5 text-sm text-[#3E3E3A] leading-snug break-words">
                                {comment.body}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <form onSubmit={handleComment} className="flex items-center gap-2 pt-2">
                    <input
                      type="text"
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder={currentUser ? 'Add a comment...' : 'Sign in to add a comment'}
                      className="flex-1 min-w-0 px-3.5 py-2 text-sm bg-[#F6F6F4] border border-transparent focus:border-[#1B4D3E] focus:bg-white rounded-lg focus:outline-none transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={submittingComment || !commentBody.trim()}
                      aria-label="Post comment"
                      className="p-2.5 text-white bg-[#1B4D3E] hover:bg-[#143B2F] disabled:opacity-45 rounded-lg transition-colors shrink-0"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              </div>
            </div>

            {/* Related images strip */}
            {related.length > 0 && (
              <div className="border-t border-[#E6E6E2] p-6 bg-white">
                <h3 className="text-sm font-semibold text-[#141413] mb-4">Related inspiration</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  {related.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectPin(item.id)}
                      className="text-left group"
                    >
                      <div
                        className={`w-full ${aspectRatioClass(item.aspectRatio)} max-h-40 rounded-lg overflow-hidden bg-[#F6F6F4]`}
                      >
                        <SafeImage
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-[#141413] truncate">{item.title}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
