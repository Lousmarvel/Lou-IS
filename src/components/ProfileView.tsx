import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Lock, LogOut, Shield, X } from 'lucide-react';
import { api, fileToDataUrl, formatRelativeTime } from '../lib/api';
import type { Board, BrainstormSession, Pin, PublicUser, Question, Thought } from '../types';
import { Avatar } from './Avatar';
import { PinCard } from './PinCard';
import { SafeImage } from './SafeImage';

interface ProfileViewProps {
  username: string;
  currentUser: PublicUser | null;
  onUserUpdated: (user: PublicUser) => void;
  onSignOut: () => void;
  onOpenPin: (pinId: string) => void;
  onOpenThought: (thoughtId: string) => void;
  onOpenTopic: (topic: string) => void;
  onOpenQuestion: (questionId: string) => void;
  onOpenBrainstorm: (sessionId: string) => void;
  onToggleLike: (pin: Pin) => void;
  onOpenSave: (pin: Pin) => void;
  onOpenProfile: (username: string) => void;
  onOpenBoard: (boardId: string) => void;
  onOpenAdmin: () => void;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
}

type ProfileTab = 'thoughts' | 'uploads' | 'questions' | 'answers' | 'brainstorms' | 'collections';

export function ProfileView({
  username,
  currentUser,
  onUserUpdated,
  onSignOut,
  onOpenPin,
  onOpenThought,
  onOpenTopic,
  onOpenQuestion,
  onOpenBrainstorm,
  onToggleLike,
  onOpenSave,
  onOpenProfile,
  onOpenBoard,
  onOpenAdmin,
  onRequireAuth,
  onToast,
}: ProfileViewProps) {
  const [profile, setProfile] = useState<PublicUser | null>(null);
  const [pins, setPins] = useState<Pin[]>([]);
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [followedTopics, setFollowedTopics] = useState<string[]>([]);
  const [boards, setBoards] = useState<Board[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<
    Array<{
      id: string;
      questionId: string;
      questionTitle: string;
      body: string;
      isAccepted: boolean;
      voteScore: number;
      createdAt: string;
    }>
  >([]);
  const [brainstorms, setBrainstorms] = useState<BrainstormSession[]>([]);
  const [tab, setTab] = useState<ProfileTab>('thoughts');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editDisplay, setEditDisplay] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editInterests, setEditInterests] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .getProfile(username)
      .then((res) => {
        setProfile(res.user);
        setPins(res.pins);
        setThoughts(res.thoughts ?? []);
        setFollowedTopics(res.followedTopics ?? []);
        setBoards(res.boards);
        setQuestions(res.questions);
        setAnswers(res.answers);
        setBrainstorms(res.brainstorms);
        setEditDisplay(res.user.displayName);
        setEditUsername(res.user.username);
        setEditBio(res.user.bio);
        setEditInterests((res.user.academicInterests ?? []).join(', '));
        setEditAvatarUrl(res.user.avatarUrl);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Profile not found.'))
      .finally(() => setLoading(false));
  }, [username, currentUser?.id]);

  const isOwnProfile = Boolean(currentUser && profile && currentUser.id === profile.id);

  const handleFollow = async () => {
    if (!profile) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.toggleFollow(profile.id);
      setProfile({ ...profile, isFollowing: res.isFollowing, followersCount: res.followersCount });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update follow status.');
    }
  };

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const uploaded = await api.uploadImage(dataUrl);
      setEditAvatarUrl(uploaded.url);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not upload avatar.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const academicInterests = editInterests
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await api.updateProfile({
        displayName: editDisplay,
        username: editUsername,
        bio: editBio,
        academicInterests,
        avatarUrl: editAvatarUrl,
      });
      setProfile(res.user);
      onUserUpdated(res.user);
      setEditing(false);
      onToast('Profile updated.');
      if (res.user.username !== username) {
        onOpenProfile(res.user.username);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center text-sm text-[#575753]">
        Loading profile...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center text-sm text-[#8F1D1D]">
        {error || 'Profile not found.'}
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <section className="max-w-2xl mx-auto text-center space-y-4">
        <div className="flex justify-center">
          <Avatar src={profile.avatarUrl} name={profile.displayName} size="xl" />
        </div>

        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#141413]">
            {profile.displayName}
          </h1>
          <p className="mt-1 text-sm text-[#575753]">@{profile.username}</p>
        </div>

        {profile.bio && (
          <p className="text-sm text-[#3E3E3A] leading-relaxed max-w-lg mx-auto">{profile.bio}</p>
        )}

        {(profile.academicInterests ?? []).length > 0 && (
          <p className="text-xs text-[#575753]">
            Interests: {(profile.academicInterests ?? []).join(' · ')}
          </p>
        )}

        {followedTopics.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-[#575753]">
            <span>Following topics:</span>
            {followedTopics.map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => onOpenTopic(tp)}
                className="text-[#1B4D3E] hover:underline font-medium"
              >
                #{tp}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-sm text-[#575753] tabular-nums">
          <span>
            <strong className="font-semibold text-[#1B4D3E]">{profile.reputation ?? 0}</strong>{' '}
            reputation
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-semibold text-[#141413]">{profile.followersCount}</strong>{' '}
            followers
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-semibold text-[#141413]">{profile.followingCount}</strong>{' '}
            following
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-semibold text-[#141413]">{profile.acceptedAnswersCount ?? 0}</strong>{' '}
            accepted
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {isOwnProfile ? (
            <>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="px-4 py-2 text-sm font-medium text-[#141413] border border-[#E6E6E2] rounded-lg hover:bg-[#F6F6F4] transition-colors"
              >
                Edit Profile
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#141413] border border-[#E6E6E2] rounded-lg hover:bg-[#F6F6F4] transition-colors"
              >
                <Shield className="h-4 w-4" />
                Admin
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#575753] hover:text-[#141413] rounded-lg hover:bg-[#F6F6F4] transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleFollow}
              className={`px-6 py-2 text-sm font-medium rounded-lg transition-colors ${
                profile.isFollowing
                  ? 'bg-[#F6F6F4] text-[#141413] border border-[#E6E6E2] hover:bg-[#ECECE7]'
                  : 'bg-[#1B4D3E] text-white hover:bg-[#143B2F]'
              }`}
            >
              {profile.isFollowing ? 'Following' : 'Follow'}
            </button>
          )}
        </div>
      </section>

      {/* Tabs */}
      <div className="flex items-center justify-center border-b border-[#E6E6E2] overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-7">
          {[
            { id: 'thoughts' as const, label: `Thoughts (${thoughts.length})` },
            { id: 'uploads' as const, label: `Visuals (${pins.length})` },
            { id: 'questions' as const, label: `Questions (${questions.length})` },
            { id: 'answers' as const, label: `Answers (${answers.length})` },
            { id: 'brainstorms' as const, label: `Brainstorms (${brainstorms.length})` },
            { id: 'collections' as const, label: `Collections (${boards.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap tabular-nums ${
                tab === t.id
                  ? 'border-[#1B4D3E] text-[#141413]'
                  : 'border-transparent text-[#575753] hover:text-[#141413]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'thoughts' &&
        (thoughts.length === 0 ? (
          <p className="text-center text-sm text-[#575753] py-12">No thoughts published yet.</p>
        ) : (
          <div className="max-w-3xl mx-auto divide-y divide-[#E6E6E2]">
            {thoughts.map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => onOpenThought(th.id)}
                className="w-full text-left py-4 px-3 hover:bg-[#FAFAF8] rounded-lg space-y-1.5"
              >
                <p className="text-xs text-[#575753]">
                  {th.categoryName} · {formatRelativeTime(th.createdAt)}
                </p>
                <p className="text-[15px] text-[#141413] leading-relaxed">{th.body}</p>
                <p className="text-xs text-[#7A7A74] tabular-nums">
                  {th.likesCount} likes · {th.repostsCount} reposts · {th.repliesCount} replies
                </p>
              </button>
            ))}
          </div>
        ))}

      {tab === 'uploads' &&
        (pins.length === 0 ? (
          <p className="text-center text-sm text-[#575753] py-12">No visual uploads yet.</p>
        ) : (
          <div className="columns-1 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-5">
            {pins.map((pin) => (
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
        ))}

      {tab === 'questions' &&
        (questions.length === 0 ? (
          <p className="text-center text-sm text-[#575753] py-12">No questions asked yet.</p>
        ) : (
          <div className="max-w-3xl mx-auto divide-y divide-[#E6E6E2]">
            {questions.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => onOpenQuestion(q.id)}
                className="w-full text-left py-4 hover:bg-[#FAFAF8] px-3 rounded-lg"
              >
                <p className="font-display text-lg font-semibold text-[#141413]">{q.title}</p>
                <p className="mt-1 text-xs text-[#575753] tabular-nums">
                  {q.categoryName} · {q.voteScore} votes · {q.answersCount} answers ·{' '}
                  {formatRelativeTime(q.createdAt)}
                </p>
              </button>
            ))}
          </div>
        ))}

      {tab === 'answers' &&
        (answers.length === 0 ? (
          <p className="text-center text-sm text-[#575753] py-12">No answers contributed yet.</p>
        ) : (
          <div className="max-w-3xl mx-auto divide-y divide-[#E6E6E2]">
            {answers.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => onOpenQuestion(a.questionId)}
                className="w-full text-left py-4 hover:bg-[#FAFAF8] px-3 rounded-lg"
              >
                <div className="flex items-center gap-2 text-xs text-[#575753] mb-1">
                  {a.isAccepted && (
                    <span className="inline-flex items-center gap-1 text-[#1B4D3E] font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Accepted
                    </span>
                  )}
                  <span className="tabular-nums">{a.voteScore} votes</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatRelativeTime(a.createdAt)}</span>
                </div>
                <p className="text-sm font-semibold text-[#141413]">{a.questionTitle}</p>
                <p className="mt-1 text-xs text-[#575753] line-clamp-2">
                  {a.body.replace(/[#>*`]/g, '')}
                </p>
              </button>
            ))}
          </div>
        ))}

      {tab === 'brainstorms' &&
        (brainstorms.length === 0 ? (
          <p className="text-center text-sm text-[#575753] py-12">
            No brainstorming sessions started yet.
          </p>
        ) : (
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
            {brainstorms.map((bs) => (
              <button
                key={bs.id}
                type="button"
                onClick={() => onOpenBrainstorm(bs.id)}
                className="text-left p-5 bg-white border border-[#E6E6E2] hover:border-[#1B4D3E]/50 rounded-2xl"
              >
                <p className="text-xs text-[#575753]">{bs.categoryName}</p>
                <p className="mt-1 font-display text-lg font-semibold text-[#141413]">{bs.title}</p>
                <p className="mt-1 text-xs text-[#575753] tabular-nums">
                  {bs.ideasCount} ideas · {bs.participantsCount} collaborators
                </p>
              </button>
            ))}
          </div>
        ))}

      {tab === 'collections' &&
        (boards.length === 0 ? (
          <p className="text-center text-sm text-[#575753] py-12">No public collections yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-7">
            {boards.map((board) => (
              <button
                key={board.id}
                type="button"
                onClick={() => onOpenBoard(board.id)}
                className="text-left group"
              >
                <div className="grid grid-cols-2 grid-rows-2 gap-1 aspect-[4/3] rounded-xl overflow-hidden bg-[#F0EFEA] transition-transform duration-200 group-hover:scale-[1.015]">
                  {[0, 1, 2, 3].map((idx) =>
                    board.coverImages[idx] ? (
                      <SafeImage
                        key={`${board.id}-${idx}`}
                        src={board.coverImages[idx]}
                        alt={board.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div key={`${board.id}-${idx}`} className="bg-[#E8E7E2]" />
                    )
                  )}
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#141413] group-hover:text-[#1B4D3E] truncate">
                    {board.name}
                  </h3>
                  {!board.isPublic && <Lock className="h-3.5 w-3.5 text-[#7A7A74]" />}
                </div>
                <p className="text-xs text-[#575753] tabular-nums">
                  {board.totalItemsCount ?? board.pinsCount}{' '}
                  {(board.totalItemsCount ?? board.pinsCount) === 1 ? 'item' : 'items'}
                </p>
              </button>
            ))}
          </div>
        ))}

      {/* Edit Profile Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditing(false);
          }}
        >
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-md bg-white rounded-2xl border border-[#E6E6E2] p-6 space-y-5 shadow-xl animate-fade-in"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#141413]">Edit Profile</h2>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="p-1.5 text-[#575753] hover:text-[#141413] rounded-lg hover:bg-[#F6F6F4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <Avatar src={editAvatarUrl} name={editDisplay || profile.displayName} size="lg" />
              <div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => void handleAvatarUpload(e.target.files?.[0])}
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141413] border border-[#E6E6E2] rounded-lg hover:bg-[#F6F6F4]"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {uploadingAvatar ? 'Uploading...' : 'Change photo'}
                </button>
                {editAvatarUrl && (
                  <button
                    type="button"
                    onClick={() => setEditAvatarUrl(null)}
                    className="ml-2 text-xs text-[#575753] hover:text-[#8F1D1D]"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">Display name</label>
                <input
                  type="text"
                  required
                  value={editDisplay}
                  onChange={(e) => setEditDisplay(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#E6E6E2] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#E6E6E2] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">Biography</label>
                <textarea
                  rows={2}
                  maxLength={320}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#E6E6E2] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  Academic interests (comma-separated)
                </label>
                <input
                  type="text"
                  value={editInterests}
                  onChange={(e) => setEditInterests(e.target.value)}
                  placeholder="Architecture, Optics, Sustainability"
                  className="w-full px-3.5 py-2 text-sm border border-[#E6E6E2] rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(false)} className="px-4 py-2 text-sm text-[#575753]">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] disabled:opacity-60 rounded-lg"
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
