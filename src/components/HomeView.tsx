import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Search, X } from 'lucide-react';
import { api, aspectRatioClass, formatRelativeTime } from '../lib/api';
import type {
  AppView,
  Category,
  HomeFeedData,
  Pin,
  PublicUser,
  RecommendedUser,
  SaveTarget,
  Thought,
  UnifiedSearchResults,
} from '../types';
import { Avatar } from './Avatar';
import { SafeImage } from './SafeImage';
import { ThoughtCard } from './ThoughtCard';
import { ThoughtComposer } from './ThoughtComposer';

interface HomeViewProps {
  user: PublicUser | null;
  categories: Category[];
  onNavigate: (view: AppView) => void;
  onOpenPin: (pinId: string) => void;
  onOpenSave: (target: SaveTarget) => void;
  onToggleLikePin: (pin: Pin) => void;
  onQuoteThought: (thought: Thought) => void;
  onOpenProfile: (username: string) => void;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
}

type UnifiedFilter = 'for_you' | 'following' | 'visuals' | 'thoughts' | 'questions' | 'trending';

export function HomeView({
  user,
  categories,
  onNavigate,
  onOpenPin,
  onOpenSave,
  onQuoteThought,
  onOpenProfile,
  onRequireAuth,
  onToast,
}: HomeViewProps) {
  const [filter, setFilter] = useState<UnifiedFilter>('for_you');
  const [feed, setFeed] = useState<HomeFeedData | null>(null);
  const [thoughtsStream, setThoughtsStream] = useState<Thought[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<UnifiedSearchResults | null>(null);
  const [searching, setSearching] = useState(false);

  const loadHome = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.homeFeed();
      setFeed(data);
      setThoughtsStream(data.thoughts);
    } catch {
      // ignore error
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
        .listThoughts({ feed: 'following', limit: 12 })
        .then((res) => setThoughtsStream(res.items))
        .catch(() => {});
    } else if (filter === 'trending') {
      api
        .listThoughts({ feed: 'trending', limit: 12 })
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
              trendingTopics: prev.trendingTopics.map((item) =>
                item.topic === res.topic ? { ...item, isFollowing: res.isFollowing } : item
              ),
            }
          : prev
      );
      onToast(res.isFollowing ? `Following #${res.topic}` : `Unfollowed #${res.topic}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update topic follow.');
    }
  };

  const handleFollowUser = async (person: RecommendedUser) => {
    if (!user) return onRequireAuth();
    try {
      const res = await api.toggleFollow(person.id);
      setFeed((prev) =>
        prev
          ? {
              ...prev,
              recommendedUsers: prev.recommendedUsers.map((u) =>
                u.id === person.id
                  ? { ...u, isFollowing: res.isFollowing, followersCount: res.followersCount }
                  : u
              ),
            }
          : prev
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update follow status.');
    }
  };

  const totalSearchHits = searchResults
    ? searchResults.pins.length +
      searchResults.thoughts.length +
      searchResults.questions.length +
      searchResults.brainstorms.length +
      searchResults.communities.length +
      searchResults.users.length
    : 0;

  const filterTabs: Array<{ key: UnifiedFilter; label: string }> = [
    { key: 'for_you', label: 'For You' },
    { key: 'following', label: 'Following' },
    { key: 'visuals', label: 'Visuals' },
    { key: 'thoughts', label: 'Thoughts' },
    { key: 'questions', label: 'Questions' },
    { key: 'trending', label: 'Trending' },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16 space-y-8">
      {/* Calm editorial header & unified search */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#E6E6E2]">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-medium text-[#575753]">
            {feed?.personalized
              ? `Personalized for ${user?.displayName || 'you'}`
              : 'Visual discovery · Intellectual thoughts · Academic inquiry'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413] leading-[1.1] [text-wrap:balance]">
            One feed for seeing, thinking, and questioning.
          </h1>
        </div>

        <div className="relative w-full lg:w-96 shrink-0">
          <Search className="h-4 w-4 text-[#7A7A74] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search visuals, thoughts, questions, people..."
            aria-label="Search across VISTARA"
            className="w-full pl-11 pr-10 py-2.5 text-sm bg-[#F6F6F4] border border-transparent focus:border-[#1B4D3E] focus:bg-white rounded-xl focus:outline-none transition-colors"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#7A7A74] hover:text-[#141413]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      {/* Unified Search Results Panel */}
      {searchInput.trim() && (
        <section className="p-6 bg-[#FAFAF8] border border-[#E6E6E2] rounded-2xl space-y-6 animate-fade-in">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#141413] tabular-nums">
              {searching
                ? 'Searching across VISTARA...'
                : `${totalSearchHits} ${totalSearchHits === 1 ? 'result' : 'results'} for "${searchInput.trim()}"`}
            </h2>
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="text-xs font-medium text-[#1B4D3E] hover:underline"
            >
              Clear
            </button>
          </div>

          {!searching && searchResults && totalSearchHits === 0 && (
            <p className="text-sm text-[#575753]">
              No matches across visuals, thoughts, questions, brainstorms, communities, or people.
            </p>
          )}

          {searchResults && (
            <div className="space-y-6">
              {searchResults.thoughts.length > 0 && (
                <div>
                  <h3 className="text-xs font-medium text-[#575753] mb-2.5">Thoughts</h3>
                  <div className="divide-y divide-[#E6E6E2] bg-white border border-[#E6E6E2] rounded-xl overflow-hidden">
                    {searchResults.thoughts.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onNavigate({ kind: 'thought', id: t.id })}
                        className="w-full text-left px-4 py-3 hover:bg-[#F6F6F4] flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#141413] line-clamp-1">{t.body}</p>
                          <p className="text-xs text-[#575753]">
                            @{t.author.username} · {t.likesCount} likes · {t.repliesCount} replies
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-[#7A7A74] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.questions.length > 0 && (
                <div>
                  <h3 className="text-xs font-medium text-[#575753] mb-2.5">Questions</h3>
                  <div className="divide-y divide-[#E6E6E2] bg-white border border-[#E6E6E2] rounded-xl overflow-hidden">
                    {searchResults.questions.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => onNavigate({ kind: 'question', id: q.id })}
                        className="w-full text-left px-4 py-3 hover:bg-[#F6F6F4] flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#141413] truncate">{q.title}</p>
                          <p className="text-xs text-[#575753]">
                            {q.categoryName} · {q.answersCount} answers · {q.voteScore} votes
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-[#7A7A74] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.pins.length > 0 && (
                <div>
                  <h3 className="text-xs font-medium text-[#575753] mb-2.5">Visual Content</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                    {searchResults.pins.map((pin) => (
                      <button
                        key={pin.id}
                        type="button"
                        onClick={() => onOpenPin(pin.id)}
                        className="text-left group"
                      >
                        <div className="aspect-square rounded-lg overflow-hidden bg-[#F0EFEA]">
                          <SafeImage
                            src={pin.imageUrl}
                            alt={pin.title}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                          />
                        </div>
                        <p className="mt-1 text-xs text-[#141413] truncate">{pin.title}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.users.length > 0 && (
                <div>
                  <h3 className="text-xs font-medium text-[#575753] mb-2.5">People</h3>
                  <div className="flex flex-wrap gap-3">
                    {searchResults.users.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => onOpenProfile(person.username)}
                        className="inline-flex items-center gap-2.5 px-3 py-2 bg-white border border-[#E6E6E2] rounded-xl hover:border-[#1B4D3E]/50"
                      >
                        <Avatar src={person.avatarUrl} name={person.displayName} size="sm" />
                        <div className="text-left">
                          <p className="text-xs font-medium text-[#141413]">{person.displayName}</p>
                          <p className="text-[11px] text-[#575753] tabular-nums">
                            {person.reputation ?? 0} rep
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* The 6 Unified Feed Filters */}
      <div
        role="tablist"
        aria-label="Filter unified feed"
        className="flex items-center gap-1 p-1 bg-[#F6F6F4] rounded-xl overflow-x-auto no-scrollbar max-w-fit"
      >
        {filterTabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={filter === tab.key}
            onClick={() => {
              if (tab.key === 'following' && !user) return onRequireAuth();
              setFilter(tab.key);
            }}
            className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              filter === tab.key
                ? 'bg-white text-[#141413] shadow-sm'
                : 'text-[#575753] hover:text-[#141413]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading || !feed ? (
        <div className="py-12 text-sm text-[#575753]">Loading your discovery feed...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Primary Feed Stream (8 columns) */}
          <div className="lg:col-span-8 space-y-8">
            {/* Quick Composer when browsing For You / Following / Thoughts */}
            {(filter === 'for_you' || filter === 'thoughts') && (
              <ThoughtComposer
                user={user}
                categories={categories}
                compact
                placeholder="Share a quick thought, observation, equation, or link with the community..."
                submitLabel="Post Thought"
                onPublished={(created) => {
                  setThoughtsStream((prev) => [created, ...prev]);
                  setFeed((prev) =>
                    prev ? { ...prev, thoughts: [created, ...prev.thoughts] } : prev
                  );
                  onToast('Thought published.');
                }}
                onRequireAuth={onRequireAuth}
                onToast={onToast}
              />
            )}

            {/* VISUALS */}
            {(filter === 'visuals' || filter === 'for_you' || filter === 'trending') && (
              <section className="space-y-4">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="font-display text-2xl font-semibold text-[#141413]">
                    {filter === 'trending' ? 'Trending Visuals' : 'Visual Inspiration'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate({ kind: 'explore' })}
                    className="text-xs font-medium text-[#1B4D3E] hover:underline whitespace-nowrap"
                  >
                    Full gallery
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {feed.visualHighlights
                    .slice(0, filter === 'visuals' ? 8 : 4)
                    .map((pin) => (
                      <button
                        key={pin.id}
                        type="button"
                        onClick={() => onOpenPin(pin.id)}
                        className="text-left group"
                      >
                        <div
                          className={`w-full ${aspectRatioClass(pin.aspectRatio)} max-h-56 rounded-xl overflow-hidden bg-[#F6F6F4]`}
                        >
                          <SafeImage
                            src={pin.imageUrl}
                            alt={pin.title}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>
                        <p className="mt-1.5 text-xs font-medium text-[#141413] group-hover:text-[#1B4D3E] line-clamp-1">
                          {pin.title}
                        </p>
                        <p className="text-[11px] text-[#7A7A74] truncate">{pin.categoryName}</p>
                      </button>
                    ))}
                </div>
              </section>
            )}

            {/* THOUGHTS */}
            {(filter === 'thoughts' ||
              filter === 'for_you' ||
              filter === 'following' ||
              filter === 'trending') && (
              <section className="space-y-4">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="font-display text-2xl font-semibold text-[#141413]">
                    {filter === 'following'
                      ? 'From People & Topics You Follow'
                      : filter === 'trending'
                        ? 'Popular Conversations'
                        : 'Intellectual Thoughts'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate({ kind: 'thoughts' })}
                    className="text-xs font-medium text-[#1B4D3E] hover:underline whitespace-nowrap"
                  >
                    Open Thoughts stream
                  </button>
                </div>

                {thoughtsStream.length === 0 ? (
                  <p className="py-10 text-center text-sm text-[#575753] bg-[#FAFAF8] border border-[#E6E6E2] rounded-2xl">
                    Follow accounts or topics in the discovery rail to populate your personal feed.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {thoughtsStream
                      .slice(0, filter === 'for_you' ? 4 : 10)
                      .map((thought) => (
                        <ThoughtCard
                          key={thought.id}
                          thought={thought}
                          currentUser={user}
                          onOpenThread={(id) => onNavigate({ kind: 'thought', id })}
                          onOpenProfile={onOpenProfile}
                          onOpenTopic={(topic) => onNavigate({ kind: 'thoughts', topic })}
                          onQuote={onQuoteThought}
                          onOpenSave={onOpenSave}
                          onUpdated={(updated) =>
                            setThoughtsStream((prev) =>
                              prev.map((item) => (item.id === updated.id ? updated : item))
                            )
                          }
                          onDeleted={(id) =>
                            setThoughtsStream((prev) => prev.filter((item) => item.id !== id))
                          }
                          onRequireAuth={onRequireAuth}
                          onToast={onToast}
                        />
                      ))}
                  </div>
                )}
              </section>
            )}

            {/* QUESTIONS */}
            {(filter === 'questions' || filter === 'for_you' || filter === 'trending') && (
              <section className="space-y-4">
                <div className="flex items-baseline justify-between gap-4 border-b border-[#E6E6E2] pb-3">
                  <h2 className="font-display text-2xl font-semibold text-[#141413]">
                    Academic Questions
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate({ kind: 'questions' })}
                    className="text-xs font-medium text-[#1B4D3E] hover:underline whitespace-nowrap"
                  >
                    Ask or browse all
                  </button>
                </div>

                <div className="divide-y divide-[#E6E6E2]">
                  {feed.questions
                    .slice(0, filter === 'questions' ? 6 : 4)
                    .map((q) => (
                      <article key={q.id} className="py-4 first:pt-1">
                        <div className="flex items-center gap-2 text-xs text-[#575753] mb-1">
                          <span>{q.categoryName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{q.voteScore} votes</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {q.answersCount} {q.answersCount === 1 ? 'answer' : 'answers'}
                          </span>
                          {q.acceptedAnswerId && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#1B4D3E] font-medium">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Answered
                              </span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate({ kind: 'question', id: q.id })}
                          className="text-left block w-full text-base sm:text-lg font-medium text-[#141413] leading-snug hover:text-[#1B4D3E] transition-colors"
                        >
                          {q.title}
                        </button>
                        <p className="mt-1.5 text-xs text-[#7A7A74]">
                          {q.author.displayName} · {formatRelativeTime(q.createdAt)}
                        </p>
                      </article>
                    ))}
                </div>
              </section>
            )}
          </div>

          {/* Right Discovery Rail (4 columns) */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {/* Trending Topics */}
            <section className="p-5 bg-[#FAFAF8] border border-[#E6E6E2] rounded-2xl space-y-3.5">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-lg font-semibold text-[#141413]">
                  Trending Topics
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate({ kind: 'thoughts' })}
                  className="text-xs font-medium text-[#1B4D3E] hover:underline"
                >
                  Explore
                </button>
              </div>
              <div className="divide-y divide-[#E6E6E2]">
                {feed.trendingTopics.slice(0, 6).map((item) => (
                  <div key={item.topic} className="py-2.5 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate({ kind: 'thoughts', topic: item.topic })}
                      className="text-left min-w-0 group"
                    >
                      <p className="text-sm font-medium text-[#141413] group-hover:text-[#1B4D3E] truncate">
                        #{item.topic}
                      </p>
                      <p className="text-[11px] text-[#7A7A74] tabular-nums">
                        {item.postsCount} {item.postsCount === 1 ? 'post' : 'posts'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleTopic(item.topic)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                        item.isFollowing
                          ? 'bg-white text-[#1B4D3E] border border-[#C7DDD4]'
                          : 'text-[#1B4D3E] hover:bg-[#EEF5F2]'
                      }`}
                    >
                      {item.isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Recommended Users */}
            <section className="p-5 bg-white border border-[#E6E6E2] rounded-2xl space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#141413]">
                Recommended Scholars
              </h2>
              <div className="space-y-3.5">
                {feed.recommendedUsers.slice(0, 4).map((person) => (
                  <div key={person.id} className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(person.username)}
                      className="flex items-center gap-2.5 min-w-0 text-left group"
                    >
                      <Avatar src={person.avatarUrl} name={person.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#141413] group-hover:text-[#1B4D3E] truncate">
                          {person.displayName}
                        </p>
                        <p className="text-[11px] text-[#7A7A74] truncate tabular-nums">
                          @{person.username} · {person.reputation ?? 0} rep
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleFollowUser(person)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                        person.isFollowing
                          ? 'bg-[#F6F6F4] text-[#141413] border border-[#E6E6E2]'
                          : 'bg-[#1B4D3E] text-white hover:bg-[#143B2F]'
                      }`}
                    >
                      {person.isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Active Brainstorms & Communities */}
            <section className="p-5 bg-white border border-[#E6E6E2] rounded-2xl space-y-3.5">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-lg font-semibold text-[#141413]">
                  Active Brainstorms
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate({ kind: 'brainstorm' })}
                  className="text-xs font-medium text-[#1B4D3E] hover:underline"
                >
                  Open lab
                </button>
              </div>
              <div className="space-y-3">
                {feed.brainstorms.slice(0, 2).map((bs) => (
                  <button
                    key={bs.id}
                    type="button"
                    onClick={() => onNavigate({ kind: 'brainstorm-session', id: bs.id })}
                    className="w-full text-left p-3.5 bg-[#F6F6F4] hover:bg-[#ECECE7] rounded-xl transition-colors"
                  >
                    <p className="text-xs font-medium text-[#141413] line-clamp-2">{bs.title}</p>
                    <p className="mt-1 text-[11px] text-[#575753] tabular-nums">
                      {bs.ideasCount} ideas · {bs.participantsCount} collaborators
                    </p>
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
