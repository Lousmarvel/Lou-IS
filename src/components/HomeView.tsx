import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Heart,
  HelpCircle,
  Lightbulb,
  MessageCircle,
  Repeat2,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { api, aspectRatioClass, formatRelativeTime } from '../lib/api';
import type {
  AppView,
  BrainstormSession,
  Category,
  HomeFeedData,
  MindraAiContext,
  Pin,
  PublicUser,
  Question,
  RecommendedUser,
  SaveTarget,
  Thought,
  UnifiedSearchResults,
} from '../types';
import { Avatar } from './Avatar';
import { SafeImage } from './SafeImage';
import { ThoughtCard } from './ThoughtCard';

interface HomeViewProps {
  user: PublicUser | null;
  categories: Category[];
  initialFilter?: 'for_you' | 'following' | 'visuals' | 'thoughts' | 'questions' | 'trending';
  onNavigate: (view: AppView) => void;
  onOpenPin: (pinId: string) => void;
  onOpenSave: (target: SaveTarget) => void;
  onToggleLikePin: (pin: Pin) => void;
  onQuoteThought: (thought: Thought) => void;
  onOpenProfile: (username: string) => void;
  onAskAi?: (ctx: MindraAiContext) => void;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
}

type UnifiedFilter = 'for_you' | 'following' | 'visuals' | 'thoughts' | 'questions' | 'trending';

type MixedFeedItem =
  | { kind: 'pin'; id: string; pin: Pin }
  | { kind: 'thought'; id: string; thought: Thought }
  | { kind: 'question'; id: string; question: Question }
  | { kind: 'brainstorm'; id: string; session: BrainstormSession };

export function HomeView({
  user,
  categories,
  initialFilter = 'for_you',
  onNavigate,
  onOpenPin,
  onOpenSave,
  onToggleLikePin,
  onQuoteThought,
  onOpenProfile,
  onAskAi,
  onRequireAuth,
  onToast,
}: HomeViewProps) {
  const [filter, setFilter] = useState<UnifiedFilter>(initialFilter);
  const [feed, setFeed] = useState<HomeFeedData | null>(null);
  const [thoughtsStream, setThoughtsStream] = useState<Thought[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<UnifiedSearchResults | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const loadHome = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.homeFeed();
      setFeed(data);
      setThoughtsStream(data.thoughts);
    } catch {
      // handled silently with empty UI
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHome();
  }, [loadHome, user?.id]);

  useEffect(() => {
    if (filter === 'following' && user) {
      api
        .listThoughts({ feed: 'following', limit: 24 })
        .then((res) => setThoughtsStream(res.items))
        .catch(() => {});
    } else if (filter === 'trending') {
      api
        .listThoughts({ feed: 'trending', limit: 24 })
        .then((res) => setThoughtsStream(res.items))
        .catch(() => {});
    } else if (feed) {
      setThoughtsStream(feed.thoughts);
    }
  }, [filter, user, feed]);

  useEffect(() => {
    const q = searchInput.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setSearching(true);
      api
        .unifiedSearch(q)
        .then(setSearchResults)
        .catch(() => {})
        .finally(() => setSearching(false));
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const handleToggleTopic = async (topic: string) => {
    if (!user) return onRequireAuth();
    try {
      const res = await api.toggleTopicFollow(topic);
      setFeed((prev) =>
        prev
          ? {
              ...prev,
              followedTopics: res.followedTopics,
              trendingTopics: prev.trendingTopics.map((tp) =>
                tp.topic === topic ? { ...tp, isFollowing: res.isFollowing } : tp
              ),
            }
          : prev
      );
      onToast(res.isFollowing ? `Following #${topic}` : `Unfollowed #${topic}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update topic.');
    }
  };

  const handleFollowUser = async (target: RecommendedUser) => {
    if (!user) return onRequireAuth();
    try {
      const res = await api.toggleFollow(target.id);
      setFeed((prev) =>
        prev
          ? {
              ...prev,
              recommendedUsers: prev.recommendedUsers.map((u) =>
                u.id === target.id
                  ? { ...u, isFollowing: res.isFollowing, followersCount: res.followersCount }
                  : u
              ),
            }
          : prev
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update follow.');
    }
  };

  const updateThoughtInState = (updated: Thought) => {
    setThoughtsStream((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setFeed((prev) =>
      prev
        ? { ...prev, thoughts: prev.thoughts.map((t) => (t.id === updated.id ? updated : t)) }
        : prev
    );
  };

  const removeThoughtFromState = (thoughtId: string) => {
    setThoughtsStream((prev) => prev.filter((t) => t.id !== thoughtId));
    setFeed((prev) =>
      prev ? { ...prev, thoughts: prev.thoughts.filter((t) => t.id !== thoughtId) } : prev
    );
  };

  const handleQuickThoughtLike = async (thought: Thought) => {
    if (!user) return onRequireAuth();
    try {
      const res = await api.toggleThoughtLike(thought.id);
      updateThoughtInState({ ...thought, isLiked: res.liked, likesCount: res.likesCount });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not like thought.');
    }
  };

  const handleQuickThoughtRepost = async (thought: Thought) => {
    if (!user) return onRequireAuth();
    try {
      const res = await api.toggleThoughtRepost(thought.id);
      updateThoughtInState({
        ...thought,
        isReposted: res.reposted,
        repostsCount: res.repostsCount,
      });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not repost.');
    }
  };

  const filterTabs: Array<{ id: UnifiedFilter; label: string }> = [
    { id: 'for_you', label: 'For You' },
    { id: 'following', label: 'Following' },
    { id: 'visuals', label: 'Visuals' },
    { id: 'thoughts', label: 'Thoughts' },
    { id: 'questions', label: 'Questions' },
    { id: 'trending', label: 'Trending' },
  ];

  // Build lively Pinterest + Are.na + Twitter mixed masonry sequence
  const mixedItems = useMemo<MixedFeedItem[]>(() => {
    if (!feed) return [];
    const matchCat = (slug: string) => selectedCategory === 'all' || slug === selectedCategory;

    const pins = feed.visualHighlights.filter((p) => matchCat(p.categorySlug));
    const thoughts = thoughtsStream.filter((t) => matchCat(t.categorySlug));
    const questions = feed.questions.filter((q) => matchCat(q.categorySlug));
    const brainstorms = feed.brainstorms.filter((b) => matchCat(b.categorySlug));

    const out: MixedFeedItem[] = [];
    let pi = 0;
    let ti = 0;
    let qi = 0;
    let bi = 0;

    while (pi < pins.length || ti < thoughts.length || qi < questions.length || bi < brainstorms.length) {
      if (pi < pins.length) {
        out.push({ kind: 'pin', id: `pin-${pins[pi].id}`, pin: pins[pi] });
        pi++;
      }
      if (ti < thoughts.length) {
        out.push({ kind: 'thought', id: `th-${thoughts[ti].id}`, thought: thoughts[ti] });
        ti++;
      }
      if (pi < pins.length) {
        out.push({ kind: 'pin', id: `pin-${pins[pi].id}`, pin: pins[pi] });
        pi++;
      }
      if (qi < questions.length && (out.length % 4 === 3 || pi >= pins.length)) {
        out.push({ kind: 'question', id: `q-${questions[qi].id}`, question: questions[qi] });
        qi++;
      }
      if (bi < brainstorms.length && out.length % 7 === 0) {
        out.push({ kind: 'brainstorm', id: `bs-${brainstorms[bi].id}`, session: brainstorms[bi] });
        bi++;
      }
      // safety exit if remaining items didn't hit modulo slots
      if (pi >= pins.length && ti >= thoughts.length) {
        while (qi < questions.length) {
          out.push({ kind: 'question', id: `q-${questions[qi].id}`, question: questions[qi] });
          qi++;
        }
        while (bi < brainstorms.length) {
          out.push({ kind: 'brainstorm', id: `bs-${brainstorms[bi].id}`, session: brainstorms[bi] });
          bi++;
        }
      }
    }
    return out;
  }, [feed, thoughtsStream, selectedCategory]);

  const highlightCategories = useMemo(() => {
    const preferred = [
      'physics',
      'mathematics',
      'computer-science',
      'chemistry',
      'engineering',
      'medicine',
      'economics',
      'law',
      'humanities',
      'architecture',
      'photography',
      'business',
    ];
    const bySlug = new Map(categories.map((c) => [c.slug, c]));
    return preferred
      .map((slug) => bySlug.get(slug))
      .filter((c): c is Category => Boolean(c));
  }, [categories]);

  return (
    <div className="max-w-[1460px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-10">
      {/* Sticky Search + Filter Header */}
      <div className="sticky top-14 lg:top-0 z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 pt-2 pb-3 bg-[#FAFAF7]/95 backdrop-blur-md border-b border-[#E6E4DB]/80">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-2xl">
            <Search className="w-4 h-4 text-[#5C5F66] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search diagrams, thoughts, questions, #topics, or people..."
              className="w-full h-10 pl-10 pr-9 rounded-full bg-white border border-[#E6E4DB] text-sm text-[#202124] placeholder:text-[#5C5F66] focus:outline-none focus:ring-2 focus:ring-[#7057F5]/30 focus:border-[#7057F5] transition-shadow"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C5F66] hover:text-[#202124]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Primary Feed Filter Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {filterTabs.map((t) => {
              const active = filter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilter(t.id)}
                  className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#202124] text-[#FAFAF7]'
                      : 'text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Discipline Filter Strip */}
        {(filter === 'for_you' || filter === 'visuals' || filter === 'trending') && !searchResults && (
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 rounded-lg text-[12px] font-medium whitespace-nowrap transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-[#C7F36B] text-[#202124] font-semibold'
                  : 'bg-[#F2F1EB] text-[#5C5F66] hover:text-[#202124]'
              }`}
            >
              All fields
            </button>
            {highlightCategories.map((cat) => {
              const active = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`px-2.5 py-1 rounded-lg text-[12px] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#C7F36B] text-[#202124] font-semibold'
                      : 'bg-[#F2F1EB]/80 text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124]'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Unified Live Search Results Overlay */}
      {searchInput.trim() && (
        <div className="mt-5 space-y-6 animate-fade-in">
          {searching ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="aspect-[4/3] rounded-2xl skeleton-shimmer" />
              ))}
            </div>
          ) : searchResults ? (
            <div className="space-y-7">
              {searchResults.users.length > 0 && (
                <section>
                  <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#5C5F66] mb-3">
                    People
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {searchResults.users.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => onOpenProfile(person.username)}
                        className="vistara-card rounded-2xl p-3 flex items-center gap-3 text-left"
                      >
                        <Avatar src={person.avatarUrl} name={person.displayName} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#202124] truncate">
                            {person.displayName}
                          </p>
                          <p className="text-xs text-[#5C5F66] truncate">
                            @{person.username}
                            {person.isDemo ? ' · Sample' : ''}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {searchResults.pins.length > 0 && (
                <section>
                  <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#5C5F66] mb-3">
                    Visuals &amp; Diagrams
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {searchResults.pins.map((pin) => (
                      <button
                        key={pin.id}
                        type="button"
                        onClick={() => onOpenPin(pin.id)}
                        className="text-left group"
                      >
                        <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#F2F1EB] border border-[#E6E4DB]">
                          <SafeImage
                            src={pin.imageUrl}
                            alt={pin.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <p className="mt-1.5 text-xs font-semibold text-[#202124] line-clamp-1">
                          {pin.title}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {searchResults.thoughts.length > 0 && (
                <section>
                  <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#5C5F66] mb-3">
                    Thoughts
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {searchResults.thoughts.map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => onNavigate({ kind: 'thought', id: th.id })}
                        className="vistara-card rounded-2xl p-4 text-left space-y-2"
                      >
                        <div className="flex items-center gap-2 text-xs text-[#5C5F66]">
                          <Avatar src={th.author.avatarUrl} name={th.author.displayName} size="xs" />
                          <span className="font-semibold text-[#202124]">
                            {th.author.displayName}
                          </span>
                          <span>· {formatRelativeTime(th.createdAt)}</span>
                        </div>
                        <p className="text-sm text-[#202124] line-clamp-3">{th.body}</p>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {searchResults.questions.length > 0 && (
                <section>
                  <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#5C5F66] mb-3">
                    Questions
                  </h2>
                  <div className="space-y-2.5">
                    {searchResults.questions.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => onNavigate({ kind: 'question', id: q.id })}
                        className="w-full vistara-card rounded-2xl p-4 text-left"
                      >
                        <p className="text-sm font-semibold text-[#202124]">{q.title}</p>
                        <p className="text-xs text-[#5C5F66] mt-1">
                          {q.categoryName} · {q.answersCount} answers · {q.voteScore} votes
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {searchResults.pins.length === 0 &&
                searchResults.thoughts.length === 0 &&
                searchResults.questions.length === 0 &&
                searchResults.users.length === 0 && (
                  <div className="bg-white border border-[#E6E4DB] rounded-2xl p-10 text-center text-sm text-[#5C5F66]">
                    No matches for “{searchInput.trim()}”. Try a discipline, #topic, or author name.
                  </div>
                )}
            </div>
          ) : null}
        </div>
      )}

      {/* Main Content Layout: Mixed Masonry + Right Discovery Rail */}
      {!searchInput.trim() && (
        <div className="mt-5 grid grid-cols-1 2xl:grid-cols-[1fr_300px] xl:grid-cols-[1fr_280px] gap-7 items-start">
          <div>
            {loading ? (
              <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
                {[300, 220, 340, 240, 280, 210, 310, 260, 290].map((h, idx) => (
                  <div
                    key={idx}
                    style={{ height: `${h}px` }}
                    className="break-inside-avoid rounded-2xl skeleton-shimmer"
                  />
                ))}
              </div>
            ) : filter === 'for_you' || filter === 'trending' ? (
              mixedItems.length === 0 ? (
                <div className="bg-white border border-[#E6E4DB] rounded-2xl p-12 text-center text-sm text-[#5C5F66]">
                  No posts match this field yet.
                </div>
              ) : (
                <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
                  {mixedItems.map((item) => {
                    if (item.kind === 'pin') {
                      const p = item.pin;
                      const saved = p.savedBoardIds.length > 0;
                      return (
                        <article
                          key={item.id}
                          className="break-inside-avoid mb-4 group vistara-card rounded-2xl overflow-hidden"
                        >
                          <div
                            onClick={() => onOpenPin(p.id)}
                            className={`relative w-full ${aspectRatioClass(p.aspectRatio)} bg-[#F2F1EB] cursor-pointer overflow-hidden`}
                          >
                            <SafeImage
                              src={p.imageUrl}
                              alt={p.title}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute inset-0 bg-gradient-to-b from-[#202124]/45 via-transparent to-[#202124]/45 flex flex-col justify-between p-2.5 pointer-events-none">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-md bg-[#C7F36B] text-[#202124]">
                                  {p.categoryName || p.categorySlug}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenSave({
                                      type: 'pin',
                                      id: p.id,
                                      title: p.title,
                                      thumbnailUrl: p.imageUrl,
                                    });
                                  }}
                                  className={`pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold ${
                                    saved
                                      ? 'bg-[#202124] text-white'
                                      : 'bg-[#7057F5] text-white hover:bg-[#5A40E6]'
                                  }`}
                                >
                                  <Bookmark className="w-3 h-3" fill={saved ? 'currentColor' : 'none'} />
                                  {saved ? 'Saved' : 'Save'}
                                </button>
                              </div>
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleLikePin(p);
                                  }}
                                  className="pointer-events-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/95 text-[#202124] text-[11px] font-semibold tabular-nums"
                                >
                                  <Heart
                                    className={`w-3 h-3 ${p.isLiked ? 'text-[#7057F5]' : ''}`}
                                    fill={p.isLiked ? 'currentColor' : 'none'}
                                  />
                                  {p.likesCount}
                                </button>
                              </div>
                            </div>
                          </div>
                          <div className="p-3">
                            <button
                              type="button"
                              onClick={() => onOpenPin(p.id)}
                              className="text-left text-[13.5px] font-semibold text-[#202124] leading-snug line-clamp-2 hover:text-[#7057F5] transition-colors"
                            >
                              {p.title}
                            </button>
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onOpenProfile(p.uploader.username)}
                                className="flex items-center gap-1.5 min-w-0"
                              >
                                <Avatar
                                  src={p.uploader.avatarUrl}
                                  name={p.uploader.displayName}
                                  size="xs"
                                />
                                <span className="text-[11.5px] text-[#5C5F66] truncate hover:text-[#202124]">
                                  {p.uploader.displayName}
                                </span>
                              </button>
                              <span className="text-[11px] text-[#5C5F66] tabular-nums shrink-0">
                                {p.likesCount}
                                {p.isDemo ? ' · Sample' : ''}
                              </span>
                            </div>
                          </div>
                        </article>
                      );
                    }

                    if (item.kind === 'thought') {
                      const t = item.thought;
                      return (
                        <article
                          key={item.id}
                          onClick={() => onNavigate({ kind: 'thought', id: t.id })}
                          className="break-inside-avoid mb-4 vistara-card rounded-2xl p-4 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenProfile(t.author.username);
                              }}
                              className="flex items-center gap-2 min-w-0 text-left"
                            >
                              <Avatar
                                src={t.author.avatarUrl}
                                name={t.author.displayName}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold text-[#202124] truncate hover:text-[#7057F5]">
                                  {t.author.displayName}
                                </p>
                                <p className="text-[11px] text-[#5C5F66] truncate">
                                  @{t.author.username} · {formatRelativeTime(t.createdAt)}
                                </p>
                              </div>
                            </button>
                            {t.isDemo && (
                              <span className="text-[10px] font-medium text-[#5C5F66] shrink-0">
                                Sample
                              </span>
                            )}
                          </div>

                          <p className="mt-2.5 text-[13.5px] font-body leading-relaxed text-[#202124] whitespace-pre-wrap">
                            {t.body}
                          </p>

                          {t.mathExpression && (
                            <div className="mt-2.5 px-3 py-2 rounded-xl bg-[#B9D8FF]/25 border border-[#B9D8FF]/60 font-mono text-[11.5px] text-[#202124] overflow-x-auto">
                              {t.mathExpression}
                            </div>
                          )}

                          {t.codeSnippet && (
                            <pre className="mt-2.5 px-3 py-2 rounded-xl bg-[#202124] text-[#FAFAF7] font-mono text-[11px] overflow-x-auto leading-relaxed">
                              <code>{t.codeSnippet.code}</code>
                            </pre>
                          )}

                          {t.images.length > 0 && (
                            <div className="mt-2.5 rounded-xl overflow-hidden border border-[#E6E4DB] bg-[#F2F1EB]">
                              <SafeImage
                                src={t.images[0].url}
                                alt={t.images[0].alt}
                                className="w-full max-h-52 object-cover"
                              />
                            </div>
                          )}

                          {t.poll && (
                            <div className="mt-2.5 p-2.5 rounded-xl bg-[#FAFAF7] border border-[#E6E4DB] space-y-1.5">
                              <p className="text-[11.5px] font-semibold text-[#202124]">
                                {t.poll.question}
                              </p>
                              {t.poll.options.slice(0, 3).map((opt) => (
                                <div key={opt.id} className="text-[11px] text-[#5C5F66] flex items-center justify-between gap-2">
                                  <span className="truncate">{opt.text}</span>
                                  <span className="font-mono tabular-nums text-[#202124]">
                                    {opt.percentage}%
                                  </span>
                                </div>
                              ))}
                              <p className="text-[10.5px] text-[#5C5F66] tabular-nums">
                                {t.poll.totalVotes} votes · Open to vote
                              </p>
                            </div>
                          )}

                          {t.topics.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {t.topics.slice(0, 3).map((tp) => (
                                <button
                                  key={tp}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onNavigate({ kind: 'thoughts', topic: tp });
                                  }}
                                  className="text-[11px] font-medium text-[#7057F5] hover:underline"
                                >
                                  #{tp}
                                </button>
                              ))}
                            </div>
                          )}

                          <div className="mt-3 pt-2.5 border-t border-[#F2F1EB] flex items-center justify-between text-[#5C5F66] text-xs">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onNavigate({ kind: 'thought', id: t.id });
                              }}
                              className="inline-flex items-center gap-1 hover:text-[#202124] tabular-nums"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              {t.repliesCount}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleQuickThoughtRepost(t);
                              }}
                              className={`inline-flex items-center gap-1 tabular-nums ${
                                t.isReposted ? 'text-[#202124] font-semibold' : 'hover:text-[#202124]'
                              }`}
                            >
                              <Repeat2 className="w-3.5 h-3.5" />
                              {t.repostsCount}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleQuickThoughtLike(t);
                              }}
                              className={`inline-flex items-center gap-1 tabular-nums ${
                                t.isLiked ? 'text-[#7057F5] font-semibold' : 'hover:text-[#7057F5]'
                              }`}
                            >
                              <Heart
                                className="w-3.5 h-3.5"
                                fill={t.isLiked ? 'currentColor' : 'none'}
                              />
                              {t.likesCount}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenSave({
                                  type: 'thought',
                                  id: t.id,
                                  title: t.body.slice(0, 72),
                                  thumbnailUrl: t.images[0]?.url ?? null,
                                });
                              }}
                              aria-label="Save thought"
                              className="hover:text-[#202124]"
                            >
                              <Bookmark className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </article>
                      );
                    }

                    if (item.kind === 'question') {
                      const q = item.question;
                      return (
                        <article
                          key={item.id}
                          onClick={() => onNavigate({ kind: 'question', id: q.id })}
                          className="break-inside-avoid mb-4 rounded-2xl bg-[#B9D8FF]/22 border border-[#B9D8FF]/70 hover:border-[#7057F5]/60 p-4 cursor-pointer transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#202124]">
                            <span className="inline-flex items-center gap-1">
                              <HelpCircle className="w-3.5 h-3.5 text-[#7057F5]" />
                              Question
                            </span>
                            <span className="text-[#5C5F66] font-medium">
                              {q.categoryName}
                            </span>
                          </div>
                          <h3 className="mt-2 font-display text-[15px] font-bold leading-snug text-[#202124]">
                            {q.title}
                          </h3>
                          <div className="mt-3 flex items-center justify-between text-[11.5px] text-[#5C5F66] tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              {q.acceptedAnswerId && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#202124]" />
                              )}
                              {q.answersCount} answers · {q.voteScore} votes
                            </span>
                            <span>{q.isDemo ? 'Sample' : formatRelativeTime(q.createdAt)}</span>
                          </div>
                        </article>
                      );
                    }

                    const b = item.session;
                    return (
                      <article
                        key={item.id}
                        onClick={() => onNavigate({ kind: 'brainstorm-session', id: b.id })}
                        className="break-inside-avoid mb-4 rounded-2xl bg-[#C7F36B]/30 border border-[#C7F36B]/90 hover:border-[#202124]/40 p-4 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#202124]">
                          <span className="inline-flex items-center gap-1">
                            <Lightbulb className="w-3.5 h-3.5" />
                            Brainstorm
                          </span>
                          <span className="text-[#202124]/70">{b.ideasCount} ideas</span>
                        </div>
                        <h3 className="mt-2 font-display text-[15px] font-bold leading-snug text-[#202124]">
                          {b.title}
                        </h3>
                        <p className="mt-1.5 text-xs text-[#202124]/80 line-clamp-2">
                          {b.prompt}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )
            ) : filter === 'visuals' ? (
              <div className="columns-2 md:columns-3 gap-4">
                {(feed?.visualHighlights ?? [])
                  .filter((p) => selectedCategory === 'all' || p.categorySlug === selectedCategory)
                  .map((p) => (
                    <article
                      key={p.id}
                      onClick={() => onOpenPin(p.id)}
                      className="break-inside-avoid mb-4 vistara-card rounded-2xl overflow-hidden cursor-pointer"
                    >
                      <div className={`w-full ${aspectRatioClass(p.aspectRatio)} bg-[#F2F1EB]`}>
                        <SafeImage
                          src={p.imageUrl}
                          alt={p.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-2.5">
                        <p className="text-xs font-semibold text-[#202124] line-clamp-2">
                          {p.title}
                        </p>
                        <p className="text-[11px] text-[#5C5F66] mt-0.5 truncate">
                          {p.uploader.displayName}
                          {p.isDemo ? ' · Sample' : ''}
                        </p>
                      </div>
                    </article>
                  ))}
              </div>
            ) : filter === 'thoughts' || filter === 'following' ? (
              <div className="max-w-2xl space-y-3">
                {filter === 'following' && !user ? (
                  <div className="bg-white border border-[#E6E4DB] rounded-2xl p-10 text-center space-y-3">
                    <Sparkles className="w-6 h-6 mx-auto text-[#7057F5]" />
                    <p className="font-display text-lg font-bold text-[#202124]">
                      Follow minds &amp; topics you care about
                    </p>
                    <p className="text-sm text-[#5C5F66]">
                      Sign in to personalize your Following stream with thinkers, photographers, and #hashtags.
                    </p>
                    <button
                      type="button"
                      onClick={onRequireAuth}
                      className="h-9 px-5 rounded-xl bg-[#7057F5] text-white text-sm font-semibold"
                    >
                      Sign in
                    </button>
                  </div>
                ) : thoughtsStream.length === 0 ? (
                  <div className="bg-white border border-[#E6E4DB] rounded-2xl p-10 text-center text-sm text-[#5C5F66]">
                    {filter === 'following'
                      ? 'Follow people or topics from the sidebar to populate your Following stream.'
                      : 'No thoughts yet.'}
                  </div>
                ) : (
                  thoughtsStream.map((th) => (
                    <div key={th.id} className="vistara-card rounded-2xl overflow-hidden">
                      <ThoughtCard
                        thought={th}
                        currentUser={user}
                        onOpenThread={(id) => onNavigate({ kind: 'thought', id })}
                        onOpenProfile={onOpenProfile}
                        onOpenTopic={(tp) => onNavigate({ kind: 'thoughts', topic: tp })}
                        onQuote={onQuoteThought}
                        onOpenSave={onOpenSave}
                        onUpdated={updateThoughtInState}
                        onDeleted={removeThoughtFromState}
                        onAskAi={onAskAi}
                        onRequireAuth={onRequireAuth}
                        onToast={onToast}
                      />
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="max-w-3xl space-y-3">
                {(feed?.questions ?? []).map((q) => (
                  <article
                    key={q.id}
                    onClick={() => onNavigate({ kind: 'question', id: q.id })}
                    className="vistara-card rounded-2xl p-5 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs text-[#5C5F66]">
                      <span className="px-2 py-0.5 rounded-md bg-[#B9D8FF]/45 text-[#202124] font-semibold">
                        {q.categoryName}
                      </span>
                      <span>· {q.author.displayName}</span>
                      <span>· {formatRelativeTime(q.createdAt)}</span>
                      {q.isDemo && <span>· Sample</span>}
                    </div>
                    <h3 className="mt-2 font-display text-lg font-bold text-[#202124]">
                      {q.title}
                    </h3>
                    <p className="mt-1 text-sm text-[#5C5F66] line-clamp-2">{q.body}</p>
                    <div className="mt-3 flex items-center gap-4 text-xs font-medium text-[#5C5F66] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        {q.acceptedAnswerId && <CheckCircle2 className="w-3.5 h-3.5 text-[#7057F5]" />}
                        {q.answersCount} answers
                      </span>
                      <span>{q.voteScore} votes</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Right Discovery Rail */}
          <aside className="hidden xl:flex flex-col gap-5 sticky top-24">
            {/* Trending Topics */}
            <section className="bg-white border border-[#E6E4DB] rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-sm font-bold text-[#202124] flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[#7057F5]" />
                  Trending topics
                </h2>
              </div>
              <div className="space-y-2.5">
                {(feed?.trendingTopics ?? []).slice(0, 7).map((tp) => (
                  <div key={tp.topic} className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate({ kind: 'thoughts', topic: tp.topic })}
                      className="text-left min-w-0"
                    >
                      <p className="text-[13px] font-semibold text-[#202124] hover:text-[#7057F5] truncate">
                        #{tp.topic}
                      </p>
                      <p className="text-[11px] text-[#5C5F66] tabular-nums">
                        {tp.postsCount} {tp.postsCount === 1 ? 'note' : 'notes'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleTopic(tp.topic)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-colors ${
                        tp.isFollowing
                          ? 'bg-[#202124] text-[#FAFAF7]'
                          : 'bg-[#F2F1EB] text-[#202124] hover:bg-[#E6E4DB]'
                      }`}
                    >
                      {tp.isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Who to Follow */}
            <section className="bg-white border border-[#E6E4DB] rounded-2xl p-4">
              <h2 className="font-display text-sm font-bold text-[#202124] mb-3">
                People to follow
              </h2>
              <div className="space-y-3">
                {(feed?.recommendedUsers ?? []).slice(0, 5).map((person) => (
                  <div key={person.id} className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(person.username)}
                      className="flex items-center gap-2.5 min-w-0 text-left"
                    >
                      <Avatar src={person.avatarUrl} name={person.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-semibold text-[#202124] truncate hover:text-[#7057F5]">
                          {person.displayName}
                        </p>
                        <p className="text-[11px] text-[#5C5F66] truncate">
                          @{person.username}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleFollowUser(person)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-colors ${
                        person.isFollowing
                          ? 'bg-[#F2F1EB] text-[#202124]'
                          : 'bg-[#7057F5] text-white hover:bg-[#5A40E6]'
                      }`}
                    >
                      {person.isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ kind: 'explore' })}
                className="mt-3 pt-3 border-t border-[#F2F1EB] w-full flex items-center justify-between text-xs font-semibold text-[#7057F5] hover:text-[#5A40E6]"
              >
                Explore all visual plates
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </section>

            {/* Sample Data Transparency Note */}
            <p className="px-2 text-[11px] leading-relaxed text-[#5C5F66]">
              Profiles and posts marked <span className="font-semibold text-[#202124]">Sample</span> are fictional demo entries seeded to preview cross-disciplinary discussions.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
