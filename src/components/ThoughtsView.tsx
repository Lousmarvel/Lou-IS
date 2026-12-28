import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Search, X } from 'lucide-react';
import { api } from '../lib/api';
import type {
  Category,
  PublicUser,
  RecommendedUser,
  SaveTarget,
  Thought,
  ThoughtThreadNode,
  TrendingTopic,
} from '../types';
import { Avatar } from './Avatar';
import { ThoughtCard } from './ThoughtCard';
import { ThoughtComposer } from './ThoughtComposer';

interface ThoughtsViewProps {
  user: PublicUser | null;
  categories: Category[];
  selectedThoughtId: string | null;
  initialTopic?: string;
  onSelectThought: (id: string | null) => void;
  onSelectTopic: (topic?: string) => void;
  onOpenProfile: (username: string) => void;
  onQuoteThought: (thought: Thought) => void;
  onOpenSave: (target: SaveTarget) => void;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
}

type FeedMode = 'for_you' | 'following' | 'trending' | 'latest' | 'bookmarked';

function NestedReplyBranch({
  node,
  depth,
  currentUser,
  categories,
  replyingToId,
  setReplyingToId,
  onOpenThread,
  onOpenProfile,
  onOpenTopic,
  onQuote,
  onOpenSave,
  onReloadThread,
  onRequireAuth,
  onToast,
}: {
  node: ThoughtThreadNode;
  depth: number;
  currentUser: PublicUser | null;
  categories: Category[];
  replyingToId: string | null;
  setReplyingToId: (id: string | null) => void;
  onOpenThread: (id: string) => void;
  onOpenProfile: (username: string) => void;
  onOpenTopic: (topic: string) => void;
  onQuote: (thought: Thought) => void;
  onOpenSave: (target: SaveTarget) => void;
  onReloadThread: () => void;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
}) {
  const [localThought, setLocalThought] = useState(node.thought);

  useEffect(() => {
    setLocalThought(node.thought);
  }, [node.thought]);

  return (
    <div className={depth > 0 ? 'pl-4 sm:pl-8 mt-3 relative' : 'mt-4'}>
      {depth > 0 && (
        <div
          className="absolute left-1.5 sm:left-3.5 top-0 bottom-4 w-px bg-[#E6E6E2]"
          aria-hidden="true"
        />
      )}
      <div className="space-y-2.5">
        <ThoughtCard
          thought={localThought}
          currentUser={currentUser}
          onOpenThread={onOpenThread}
          onOpenProfile={onOpenProfile}
          onOpenTopic={onOpenTopic}
          onQuote={onQuote}
          onOpenSave={onOpenSave}
          onUpdated={setLocalThought}
          onDeleted={() => onReloadThread()}
          onRequireAuth={onRequireAuth}
          onToast={onToast}
          showThreadLine={node.children.length > 0}
        />

        <div className="pl-2 flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (!currentUser) return onRequireAuth();
              setReplyingToId(replyingToId === localThought.id ? null : localThought.id);
            }}
            className="text-xs font-medium text-[#1B4D3E] hover:underline"
          >
            {replyingToId === localThought.id ? 'Cancel reply' : 'Reply to this branch'}
          </button>
        </div>

        {replyingToId === localThought.id && (
          <div className="pl-2 sm:pl-6">
            <ThoughtComposer
              user={currentUser}
              categories={categories}
              compact
              parentThoughtId={localThought.id}
              placeholder={`Reply to @${localThought.author.username}...`}
              submitLabel="Reply"
              onPublished={() => {
                setReplyingToId(null);
                onReloadThread();
                onToast('Reply posted.');
              }}
              onRequireAuth={onRequireAuth}
              onToast={onToast}
              onCancel={() => setReplyingToId(null)}
            />
          </div>
        )}

        {node.children.map((child) => (
          <NestedReplyBranch
            key={child.thought.id}
            node={child}
            depth={Math.min(depth + 1, 4)}
            currentUser={currentUser}
            categories={categories}
            replyingToId={replyingToId}
            setReplyingToId={setReplyingToId}
            onOpenThread={onOpenThread}
            onOpenProfile={onOpenProfile}
            onOpenTopic={onOpenTopic}
            onQuote={onQuote}
            onOpenSave={onOpenSave}
            onReloadThread={onReloadThread}
            onRequireAuth={onRequireAuth}
            onToast={onToast}
          />
        ))}
      </div>
    </div>
  );
}

export function ThoughtsView({
  user,
  categories,
  selectedThoughtId,
  initialTopic,
  onSelectThought,
  onSelectTopic,
  onOpenProfile,
  onQuoteThought,
  onOpenSave,
  onRequireAuth,
  onToast,
}: ThoughtsViewProps) {
  const [feedMode, setFeedMode] = useState<FeedMode>('for_you');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [activeTopic, setActiveTopic] = useState<string | undefined>(initialTopic);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [loading, setLoading] = useState(true);

  const [trendingTopics, setTrendingTopics] = useState<TrendingTopic[]>([]);
  const [recommendedUsers, setRecommendedUsers] = useState<RecommendedUser[]>([]);
  const [followedTopics, setFollowedTopics] = useState<string[]>([]);

  const [threadDetail, setThreadDetail] = useState<{
    thought: Thought;
    ancestors: Thought[];
    replies: ThoughtThreadNode[];
  } | null>(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);

  useEffect(() => {
    setActiveTopic(initialTopic);
  }, [initialTopic]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchInput.trim()), 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadDiscovery = useCallback(async () => {
    try {
      const res = await api.thoughtsDiscovery();
      setTrendingTopics(res.trendingTopics);
      setRecommendedUsers(res.recommendedUsers);
      setFollowedTopics(res.followedTopics);
    } catch {
      // Quiet failure on sidebar
    }
  }, []);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listThoughts({
        feed: feedMode,
        category: activeCategory,
        topic: activeTopic,
        q: debouncedQuery || undefined,
        limit: 40,
      });
      setThoughts(res.items);
    } catch {
      setThoughts([]);
    } finally {
      setLoading(false);
    }
  }, [feedMode, activeCategory, activeTopic, debouncedQuery]);

  const loadThread = useCallback(async (id: string) => {
    setLoadingThread(true);
    try {
      const res = await api.getThoughtThread(id);
      setThreadDetail(res);
    } catch {
      setThreadDetail(null);
    } finally {
      setLoadingThread(false);
    }
  }, []);

  useEffect(() => {
    void loadDiscovery();
  }, [loadDiscovery, user?.id]);

  useEffect(() => {
    if (selectedThoughtId) {
      setReplyingToId(null);
      void loadThread(selectedThoughtId);
    } else {
      setThreadDetail(null);
      void loadFeed();
    }
  }, [selectedThoughtId, loadFeed, loadThread, user?.id]);

  const handleToggleTopic = async (topic: string) => {
    if (!user) return onRequireAuth();
    try {
      const res = await api.toggleTopicFollow(topic);
      setFollowedTopics(res.followedTopics);
      setTrendingTopics((prev) =>
        prev.map((item) =>
          item.topic === res.topic ? { ...item, isFollowing: res.isFollowing } : item
        )
      );
      onToast(res.isFollowing ? `Following #${res.topic}` : `Unfollowed #${res.topic}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update topic follow.');
    }
  };

  const handleFollowRecommended = async (target: RecommendedUser) => {
    if (!user) return onRequireAuth();
    try {
      const res = await api.toggleFollow(target.id);
      setRecommendedUsers((prev) =>
        prev.map((u) =>
          u.id === target.id
            ? { ...u, isFollowing: res.isFollowing, followersCount: res.followersCount }
            : u
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update follow.');
    }
  };

  const handleOpenTopic = (topic: string) => {
    setActiveTopic(topic);
    onSelectTopic(topic);
    if (selectedThoughtId) onSelectThought(null);
  };

  if (selectedThoughtId) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <button
          type="button"
          onClick={() => onSelectThought(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#575753] hover:text-[#141413]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Thoughts
        </button>

        {loadingThread ? (
          <p className="text-sm text-[#575753] py-12 text-center">Loading conversation thread...</p>
        ) : !threadDetail ? (
          <p className="text-sm text-[#575753] py-12 text-center">Thought thread not found.</p>
        ) : (
          <div className="space-y-4">
            {/* Ancestors for nested hierarchy context */}
            {threadDetail.ancestors.length > 0 && (
              <div className="space-y-3">
                {threadDetail.ancestors.map((anc) => (
                  <ThoughtCard
                    key={anc.id}
                    thought={anc}
                    currentUser={user}
                    onOpenThread={(id) => onSelectThought(id)}
                    onOpenProfile={onOpenProfile}
                    onOpenTopic={handleOpenTopic}
                    onQuote={onQuoteThought}
                    onOpenSave={onOpenSave}
                    onUpdated={(updated) =>
                      setThreadDetail((prev) =>
                        prev
                          ? {
                              ...prev,
                              ancestors: prev.ancestors.map((a) =>
                                a.id === updated.id ? updated : a
                              ),
                            }
                          : prev
                      )
                    }
                    onRequireAuth={onRequireAuth}
                    onToast={onToast}
                    showThreadLine
                  />
                ))}
              </div>
            )}

            {/* Main focal thought */}
            <ThoughtCard
              thought={threadDetail.thought}
              currentUser={user}
              onOpenThread={() => {}}
              onOpenProfile={onOpenProfile}
              onOpenTopic={handleOpenTopic}
              onQuote={onQuoteThought}
              onOpenSave={onOpenSave}
              onUpdated={(updated) =>
                setThreadDetail((prev) => (prev ? { ...prev, thought: updated } : prev))
              }
              onDeleted={() => onSelectThought(null)}
              onRequireAuth={onRequireAuth}
              onToast={onToast}
              isDetailMain
            />

            {/* Direct Reply Composer */}
            <ThoughtComposer
              user={user}
              categories={categories}
              compact
              parentThoughtId={threadDetail.thought.id}
              placeholder={`Add a reply to @${threadDetail.thought.author.username}...`}
              submitLabel="Post Reply"
              onPublished={() => {
                void loadThread(threadDetail.thought.id);
                onToast('Reply added to thread.');
              }}
              onRequireAuth={onRequireAuth}
              onToast={onToast}
            />

            {/* Nested Threaded Replies */}
            <section className="pt-4 space-y-2">
              <h2 className="font-display text-xl font-semibold text-[#141413]">
                Conversation Thread ({threadDetail.thought.repliesCount})
              </h2>
              {threadDetail.replies.length === 0 ? (
                <p className="text-sm text-[#575753] py-8 text-center bg-[#FAFAF8] border border-[#E6E6E2] rounded-2xl">
                  No replies yet. Start the discussion above.
                </p>
              ) : (
                <div>
                  {threadDetail.replies.map((node) => (
                    <NestedReplyBranch
                      key={node.thought.id}
                      node={node}
                      depth={0}
                      currentUser={user}
                      categories={categories}
                      replyingToId={replyingToId}
                      setReplyingToId={setReplyingToId}
                      onOpenThread={(id) => onSelectThought(id)}
                      onOpenProfile={onOpenProfile}
                      onOpenTopic={handleOpenTopic}
                      onQuote={onQuoteThought}
                      onOpenSave={onOpenSave}
                      onReloadThread={() => void loadThread(threadDetail.thought.id)}
                      onRequireAuth={onRequireAuth}
                      onToast={onToast}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    );
  }

  const isFollowingActiveTopic = activeTopic
    ? followedTopics.map((t) => t.toLowerCase()).includes(activeTopic.toLowerCase())
    : false;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Thoughts Column */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413]">
                Thoughts
              </h1>
              <p className="mt-1 text-sm text-[#575753]">
                Short observations, equations, code notes, polls, and threaded intellectual conversations.
              </p>
            </div>
            <div className="relative sm:w-64">
              <Search className="h-4 w-4 text-[#7A7A74] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search thoughts or #topics..."
                aria-label="Search thoughts"
                className="w-full pl-9 pr-8 py-2 text-xs bg-[#F6F6F4] border border-transparent focus:border-[#1B4D3E] focus:bg-white rounded-xl focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#7A7A74] hover:text-[#141413]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Composer */}
          <ThoughtComposer
            user={user}
            categories={categories}
            onPublished={(created) => {
              setThoughts((prev) => [created, ...prev]);
              void loadDiscovery();
              onToast('Thought published.');
            }}
            onRequireAuth={onRequireAuth}
            onToast={onToast}
          />

          {/* Feed Mode & Subject Tabs */}
          <div className="space-y-3">
            <div className="flex items-center gap-1 p-1 bg-[#F6F6F4] rounded-xl overflow-x-auto no-scrollbar">
              {(
                [
                  ['for_you', 'For You'],
                  ['following', 'Following'],
                  ['trending', 'Trending'],
                  ['latest', 'Latest'],
                  ['bookmarked', 'Bookmarks'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    if (mode === 'bookmarked' && !user) return onRequireAuth();
                    if (mode === 'following' && !user) return onRequireAuth();
                    setFeedMode(mode);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    feedMode === mode
                      ? 'bg-white text-[#141413] shadow-sm'
                      : 'text-[#575753] hover:text-[#141413]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-[#E6E6E2] pb-1">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`pb-2 px-1 mr-2 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 ${
                  activeCategory === 'all'
                    ? 'border-[#1B4D3E] text-[#141413]'
                    : 'border-transparent text-[#575753] hover:text-[#141413]'
                }`}
              >
                All Subjects
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => setActiveCategory(cat.slug)}
                  className={`pb-2 px-1 mr-2 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 ${
                    activeCategory === cat.slug
                      ? 'border-[#1B4D3E] text-[#141413]'
                      : 'border-transparent text-[#575753] hover:text-[#141413]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Active Topic Filter Bar */}
          {activeTopic && (
            <div className="flex items-center justify-between gap-4 px-4 py-3 bg-[#FAFAF8] border border-[#E6E6E2] rounded-xl">
              <div className="text-sm text-[#141413]">
                Topic stream: <strong className="font-semibold">#{activeTopic}</strong>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleTopic(activeTopic)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                    isFollowingActiveTopic
                      ? 'bg-[#EEF5F2] text-[#1B4D3E] border border-[#C7DDD4]'
                      : 'bg-[#1B4D3E] text-white hover:bg-[#143B2F]'
                  }`}
                >
                  {isFollowingActiveTopic ? 'Following topic' : 'Follow topic'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTopic(undefined);
                    onSelectTopic(undefined);
                  }}
                  className="text-xs text-[#575753] hover:text-[#141413]"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Thoughts Stream */}
          {loading ? (
            <div className="py-12 text-center text-sm text-[#575753]">Loading thoughts...</div>
          ) : thoughts.length === 0 ? (
            <div className="py-14 px-6 text-center bg-[#FAFAF8] border border-[#E6E6E2] rounded-2xl space-y-2">
              <p className="font-display text-xl font-semibold text-[#141413]">
                No matching thoughts yet
              </p>
              <p className="text-xs text-[#575753]">
                {feedMode === 'following'
                  ? 'Follow more authors or topics in the discovery rail to personalize this stream.'
                  : feedMode === 'bookmarked'
                    ? 'Bookmark thoughts you want to revisit later.'
                    : 'Share the first observation on this subject above.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {thoughts.map((thought) => (
                <ThoughtCard
                  key={thought.id}
                  thought={thought}
                  currentUser={user}
                  onOpenThread={(id) => onSelectThought(id)}
                  onOpenProfile={onOpenProfile}
                  onOpenTopic={handleOpenTopic}
                  onQuote={onQuoteThought}
                  onOpenSave={onOpenSave}
                  onUpdated={(updated) =>
                    setThoughts((prev) =>
                      prev.map((item) => (item.id === updated.id ? updated : item))
                    )
                  }
                  onDeleted={(id) =>
                    setThoughts((prev) => prev.filter((item) => item.id !== id))
                  }
                  onRequireAuth={onRequireAuth}
                  onToast={onToast}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Discovery Rail */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          {/* Trending Topics */}
          <section className="p-5 bg-[#FAFAF8] border border-[#E6E6E2] rounded-2xl space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#141413]">
              Trending Topics
            </h2>
            <div className="divide-y divide-[#E6E6E2]">
              {trendingTopics.map((item) => (
                <div key={item.topic} className="py-2.5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleOpenTopic(item.topic)}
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

          {/* Followed Topics Personalization */}
          {user && followedTopics.length > 0 && (
            <section className="p-5 bg-white border border-[#E6E6E2] rounded-2xl space-y-3">
              <h2 className="text-sm font-semibold text-[#141413]">Topics You Follow</h2>
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs">
                {followedTopics.map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => handleOpenTopic(tp)}
                    className="text-[#1B4D3E] hover:underline font-medium"
                  >
                    #{tp}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Recommended Thinkers */}
          <section className="p-5 bg-white border border-[#E6E6E2] rounded-2xl space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#141413]">
              Recommended Scholars
            </h2>
            <div className="space-y-3.5">
              {recommendedUsers.map((person) => (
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
                    onClick={() => void handleFollowRecommended(person)}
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
        </aside>
      </div>
    </div>
  );
}
