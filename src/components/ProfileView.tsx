import { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  Compass,
  Lightbulb,
  Lock,
  LogOut,
  MessageCircle,
  Moon,
  Shield,
  Sparkles,
  Sun,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { api, fileToDataUrl, formatRelativeTime } from '../lib/api';
import type { Achievement, Board, BrainstormSession, Community, Pin, PublicUser, Question, ThemeMode, Thought } from '../types';
import { Avatar } from './Avatar';
import { PinCard } from './PinCard';
import { SafeImage } from './SafeImage';

interface ProfileViewProps {
  username: string;
  currentUser: PublicUser | null;
  theme: ThemeMode;
  onSetTheme: (mode: ThemeMode) => void;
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
  onOpenCommunity?: (slug: string) => void;
  onMessageUser: (userId: string) => void;
  onOpenAdmin: () => void;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
}

type ProfileTab = 'thoughts' | 'uploads' | 'questions' | 'answers' | 'brainstorms' | 'communities' | 'collections' | 'achievements';

export function ProfileView({
  username,
  currentUser,
  theme,
  onSetTheme,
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
  onOpenCommunity,
  onMessageUser,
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
  const [communities, setCommunities] = useState<Community[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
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
        setCommunities(res.communities ?? []);
        setAchievements(res.achievements ?? []);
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
      const { url } = await api.uploadImage(dataUrl);
      setEditAvatarUrl(url);
      onToast('Profile photo ready. Save profile to apply.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not upload photo.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const interests = editInterests
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10);
      const { user: updated } = await api.updateProfile({
        displayName: editDisplay,
        username: editUsername,
        bio: editBio,
        academicInterests: interests,
        avatarUrl: editAvatarUrl,
        themePreference: theme,
      });
      setProfile(updated);
      onUserUpdated(updated);
      setEditing(false);
      onToast('Profile updated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
        <div className="h-44 rounded-3xl skeleton-shimmer" />
        <div className="h-24 w-2/3 rounded-2xl skeleton-shimmer" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <h2 className="font-display text-2xl font-bold text-[#202124]">Profile unavailable</h2>
        <p className="mt-2 text-sm text-[#5C5F66]">{error || 'This account does not exist.'}</p>
      </div>
    );
  }

  const earnedCount = achievements.filter((a) => a.earned).length;
  const tabs: Array<{ id: ProfileTab; label: string; count: number }> = [
    { id: 'thoughts', label: 'Thoughts', count: thoughts.length },
    { id: 'uploads', label: 'Visuals', count: pins.length },
    { id: 'questions', label: 'Questions', count: questions.length },
    { id: 'answers', label: 'Answers', count: answers.length },
    { id: 'brainstorms', label: 'Thinkspace', count: brainstorms.length },
    { id: 'communities', label: 'Communities', count: communities.length },
    { id: 'collections', label: 'Collections', count: boards.length },
    { id: 'achievements', label: 'Achievements', count: earnedCount },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Cover + Avatar Card */}
      <div className="bg-white border border-[#E6E4DB] rounded-3xl overflow-hidden">
        <div className="h-40 sm:h-52 w-full bg-[#B9D8FF]/40 relative overflow-hidden">
          {profile.coverUrl ? (
            <SafeImage
              src={profile.coverUrl}
              alt={`${profile.displayName} banner`}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-r from-[#B9D8FF]/60 via-[#FAFAF7] to-[#C7F36B]/50" />
          )}
        </div>

        <div className="px-5 sm:px-7 pb-6">
          <div className="-mt-12 sm:-mt-14 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <div className="rounded-full p-1 bg-white border border-[#E6E4DB]">
                <Avatar src={profile.avatarUrl} name={profile.displayName} size="xl" />
              </div>
              <div className="pb-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#202124]">
                    {profile.displayName}
                  </h1>
                  {profile.isDemo && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#F2F1EB] text-[#5C5F66]">
                      Sample profile
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#5C5F66]">@{profile.username}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isOwnProfile ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="h-9 px-4 rounded-xl bg-[#202124] hover:bg-[#32343A] text-white text-xs font-semibold transition-colors"
                  >
                    Edit profile
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetTheme(theme === 'dark' ? 'light' : 'dark')}
                    aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="h-9 px-3 rounded-xl border border-[#E6E4DB] hover:bg-[#F2F1EB] text-[#202124] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="w-3.5 h-3.5 text-[#C7F36B]" /> Light
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5" /> Dark
                      </>
                    )}
                  </button>
                  {profile.role === 'admin' && (
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="h-9 px-3 rounded-xl border border-[#E6E4DB] hover:bg-[#F2F1EB] text-[#202124] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Shield className="w-3.5 h-3.5" /> Admin
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="h-9 px-3 rounded-xl border border-[#E6E4DB] hover:bg-[#F2F1EB] text-[#5C5F66] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleFollow()}
                    className={`h-9 px-5 rounded-xl text-xs font-semibold transition-colors ${
                      profile.isFollowing
                        ? 'bg-[#F2F1EB] text-[#202124] hover:bg-[#E6E4DB]'
                        : 'bg-[#7057F5] text-white hover:bg-[#5A40E6]'
                    }`}
                  >
                    {profile.isFollowing ? 'Following' : 'Follow'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) {
                        onRequireAuth();
                        return;
                      }
                      onMessageUser(profile.id);
                    }}
                    className="h-9 px-4 rounded-xl border border-[#E6E4DB] hover:bg-[#F2F1EB] text-[#202124] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Message
                  </button>
                </>
              )}
            </div>
          </div>

          {profile.bio && (
            <p className="mt-4 max-w-2xl text-sm font-body leading-relaxed text-[#202124]">
              {profile.bio}
            </p>
          )}

          {/* Interests & Topics */}
          {((profile.academicInterests?.length ?? 0) > 0 || followedTopics.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {(profile.academicInterests ?? []).map((interest) => (
                <span
                  key={interest}
                  className="text-[11.5px] font-semibold px-2.5 py-0.5 rounded-lg bg-[#C7F36B]/60 text-[#202124]"
                >
                  {interest}
                </span>
              ))}
              {followedTopics.slice(0, 6).map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => onOpenTopic(tp)}
                  className="text-[11.5px] font-medium px-2 py-0.5 rounded-lg bg-[#FAFAF7] border border-[#E6E4DB] text-[#7057F5] hover:border-[#7057F5]"
                >
                  #{tp}
                </button>
              ))}
            </div>
          )}

          {/* Compact Stats Line */}
          <div className="mt-5 pt-4 border-t border-[#F2F1EB] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#5C5F66] tabular-nums">
            <span>
              <strong className="text-[#202124] font-semibold">{profile.followersCount}</strong> followers
            </span>
            <span>
              <strong className="text-[#202124] font-semibold">{profile.followingCount}</strong> following
            </span>
            <span>
              <strong className="text-[#202124] font-semibold">{profile.reputation ?? 0}</strong> reputation
            </span>
            <span>
              <strong className="text-[#202124] font-semibold">{profile.pinsCount}</strong> visuals
            </span>
            <span>
              <strong className="text-[#202124] font-semibold">{thoughts.length}</strong> thoughts
            </span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-5 border-b border-[#E6E4DB] flex items-center gap-1 overflow-x-auto no-scrollbar">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? 'border-[#7057F5] text-[#202124]'
                  : 'border-transparent text-[#5C5F66] hover:text-[#202124]'
              }`}
            >
              {item.label} <span className="text-xs font-normal text-[#5C5F66] tabular-nums">{item.count}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-5">
        {tab === 'thoughts' && (
          <div className="max-w-2xl space-y-3">
            {thoughts.length === 0 ? (
              <p className="text-sm text-[#5C5F66] py-8">No thoughts published yet.</p>
            ) : (
              thoughts.map((th) => (
                <article
                  key={th.id}
                  onClick={() => onOpenThought(th.id)}
                  className="vistara-card rounded-2xl p-4 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs text-[#5C5F66]">
                    <span>{formatRelativeTime(th.createdAt)}</span>
                    <span className="font-medium text-[#202124]">{th.categoryName}</span>
                  </div>
                  <p className="mt-2 text-sm text-[#202124] whitespace-pre-wrap leading-relaxed">
                    {th.body}
                  </p>
                  {th.images.length > 0 && (
                    <div className="mt-2.5 rounded-xl overflow-hidden border border-[#E6E4DB]">
                      <SafeImage src={th.images[0].url} alt={th.images[0].alt} className="w-full max-h-60 object-cover" />
                    </div>
                  )}
                  <p className="mt-2.5 text-xs text-[#5C5F66] tabular-nums">
                    {th.likesCount} likes · {th.repliesCount} replies · {th.repostsCount} reposts
                  </p>
                </article>
              ))
            )}
          </div>
        )}

        {tab === 'uploads' && (
          pins.length === 0 ? (
            <p className="text-sm text-[#5C5F66] py-8">No visual uploads yet.</p>
          ) : (
            <div className="columns-1 sm:columns-2 md:columns-3 gap-4">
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
          )
        )}

        {tab === 'questions' && (
          <div className="max-w-3xl space-y-3">
            {questions.length === 0 ? (
              <p className="text-sm text-[#5C5F66] py-8">No questions asked yet.</p>
            ) : (
              questions.map((q) => (
                <article
                  key={q.id}
                  onClick={() => onOpenQuestion(q.id)}
                  className="vistara-card rounded-2xl p-4 cursor-pointer"
                >
                  <p className="font-display text-base font-bold text-[#202124]">{q.title}</p>
                  <p className="mt-1.5 text-xs text-[#5C5F66] tabular-nums">
                    {q.categoryName} · {q.answersCount} answers · {q.voteScore} votes
                  </p>
                </article>
              ))
            )}
          </div>
        )}

        {tab === 'answers' && (
          <div className="max-w-3xl space-y-3">
            {answers.length === 0 ? (
              <p className="text-sm text-[#5C5F66] py-8">No answers contributed yet.</p>
            ) : (
              answers.map((a) => (
                <article
                  key={a.id}
                  onClick={() => onOpenQuestion(a.questionId)}
                  className="vistara-card rounded-2xl p-4 cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-xs text-[#5C5F66]">
                    {a.isAccepted && (
                      <span className="inline-flex items-center gap-1 text-[#202124] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#7057F5]" /> Accepted
                      </span>
                    )}
                    <span className="tabular-nums">{a.voteScore} votes · {formatRelativeTime(a.createdAt)}</span>
                  </div>
                  <p className="mt-1 font-display text-sm font-bold text-[#202124]">{a.questionTitle}</p>
                  <p className="mt-1 text-xs text-[#5C5F66] line-clamp-3">{a.body}</p>
                </article>
              ))
            )}
          </div>
        )}

        {tab === 'brainstorms' && (
          <div className="max-w-3xl space-y-3">
            {brainstorms.length === 0 ? (
              <p className="text-sm text-[#5C5F66] py-8">No brainstorm sessions started yet.</p>
            ) : (
              brainstorms.map((b) => (
                <article
                  key={b.id}
                  onClick={() => onOpenBrainstorm(b.id)}
                  className="vistara-card rounded-2xl p-4 cursor-pointer"
                >
                  <p className="font-display text-base font-bold text-[#202124]">{b.title}</p>
                  <p className="mt-1 text-xs text-[#5C5F66]">{b.ideasCount} ideas · {b.participantsCount} participants</p>
                </article>
              ))
            )}
          </div>
        )}

        {tab === 'communities' && (
          communities.length === 0 ? (
            <p className="text-sm text-[#5C5F66] py-8">No communities joined yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {communities.map((com) => (
                <button
                  key={com.id}
                  type="button"
                  onClick={() => onOpenCommunity?.(com.slug)}
                  className="vistara-card rounded-2xl p-4 text-left space-y-1.5"
                >
                  <p className="text-[11px] font-medium text-[#7057F5]">{com.categoryName}</p>
                  <p className="font-display text-base font-bold text-[#202124]">{com.name}</p>
                  <p className="text-xs text-[#5C5F66] line-clamp-2">{com.description}</p>
                  <p className="text-[11px] text-[#7A7A74] pt-1">{com.membersCount} members</p>
                </button>
              ))}
            </div>
          )
        )}

        {tab === 'achievements' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {achievements.map((ach) => {
              const Icon =
                ach.icon === 'sparkles' ? Sparkles
                  : ach.icon === 'book' ? BookOpen
                  : ach.icon === 'lightbulb' ? Lightbulb
                  : ach.icon === 'check' ? CheckCircle2
                  : ach.icon === 'compass' ? Compass
                  : ach.icon === 'users' ? Users
                  : ach.icon === 'trophy' ? Trophy
                  : Award;
              return (
                <div
                  key={ach.id}
                  className={`rounded-2xl border p-4 flex items-start gap-3 ${
                    ach.earned
                      ? 'bg-white border-[#7057F5]/50'
                      : 'bg-[#F2F1EB]/60 border-[#E6E4DB] opacity-65'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      ach.earned ? 'bg-[#7057F5] text-white' : 'bg-[#E6E4DB] text-[#7A7A74]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#202124]">{ach.title}</p>
                    <p className="text-xs text-[#5C5F66] mt-0.5">{ach.description}</p>
                    <p className={`text-[10.5px] font-semibold mt-1 ${ach.earned ? 'text-[#7057F5]' : 'text-[#7A7A74]'}`}>
                      {ach.earned ? 'Earned' : 'Locked'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'collections' && (
          boards.length === 0 ? (
            <p className="text-sm text-[#5C5F66] py-8">No collections yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {boards.map((board) => (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => onOpenBoard(board.id)}
                  className="vistara-card rounded-2xl overflow-hidden text-left"
                >
                  <div className="grid grid-cols-2 gap-0.5 aspect-[4/3] bg-[#F2F1EB]">
                    {[0, 1, 2, 3].map((idx) => (
                      <div key={idx} className="bg-[#E6E4DB]/60 overflow-hidden">
                        {board.coverImages[idx] ? (
                          <SafeImage src={board.coverImages[idx]} alt={board.name} className="w-full h-full object-cover" />
                        ) : null}
                      </div>
                    ))}
                  </div>
                  <div className="p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-sm font-bold text-[#202124] truncate">{board.name}</p>
                      {!board.isPublic && <Lock className="w-3.5 h-3.5 text-[#5C5F66] shrink-0" />}
                    </div>
                    <p className="text-xs text-[#5C5F66] mt-0.5 tabular-nums">
                      {board.totalItemsCount ?? board.pinsCount} saved items
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )
        )}
      </div>

      {/* Edit Profile Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-[#202124]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setEditing(false)}
        >
          <form
            onSubmit={handleSaveProfile}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-[#E6E4DB] rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#202124]">Edit profile</h2>
              <button type="button" onClick={() => setEditing(false)} className="p-1 text-[#5C5F66] hover:text-[#202124]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <Avatar src={editAvatarUrl} name={editDisplay || profile.displayName} size="lg" />
              <div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleAvatarUpload(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#F2F1EB] hover:bg-[#E6E4DB] text-xs font-semibold text-[#202124]"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {uploadingAvatar ? 'Uploading...' : 'Change photo'}
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#5C5F66] mb-1">Display name</label>
                <input
                  type="text"
                  value={editDisplay}
                  onChange={(e) => setEditDisplay(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-[#E6E4DB] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5C5F66] mb-1">Username</label>
                <input
                  type="text"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-[#E6E4DB] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5C5F66] mb-1">Bio</label>
                <textarea
                  rows={3}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#E6E4DB] text-sm resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5C5F66] mb-1">Interests (comma-separated)</label>
                <input
                  type="text"
                  value={editInterests}
                  onChange={(e) => setEditInterests(e.target.value)}
                  placeholder="Physics, Optics, Typography..."
                  className="w-full h-9 px-3 rounded-xl border border-[#E6E4DB] text-sm"
                />
              </div>
              <div className="pt-1">
                <label className="block text-xs font-semibold text-[#5C5F66] mb-1.5">Appearance</label>
                <div
                  role="group"
                  aria-label="Theme appearance"
                  className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F2F1EB] border border-[#E6E4DB]"
                >
                  <button
                    type="button"
                    onClick={() => onSetTheme('light')}
                    aria-pressed={theme === 'light'}
                    className={`h-9 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      theme === 'light'
                        ? 'bg-[#7057F5] text-white shadow-sm'
                        : 'text-[#5C5F66] hover:text-[#202124]'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    Light
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetTheme('dark')}
                    aria-pressed={theme === 'dark'}
                    className={`h-9 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      theme === 'dark'
                        ? 'bg-[#7057F5] text-white shadow-sm'
                        : 'text-[#5C5F66] hover:text-[#202124]'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    Dark
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="h-9 px-4 rounded-xl border border-[#E6E4DB] text-xs font-semibold text-[#5C5F66]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-5 rounded-xl bg-[#7057F5] hover:bg-[#5A40E6] text-white text-xs font-semibold"
              >
                {saving ? 'Saving...' : 'Save profile'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
