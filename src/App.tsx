import { useCallback, useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { AdminView } from './components/AdminView';
import { AppShell } from './components/AppShell';
import { AuthModal } from './components/AuthModal';
import { BrainstormView } from './components/BrainstormView';
import { CollectionsView } from './components/CollectionsView';
import { CommunitiesView } from './components/CommunitiesView';
import { CreatePostModal } from './components/CreatePostModal';
import { GamesView } from './components/GamesView';
import { HomeView } from './components/HomeView';
import { MessagesView } from './components/MessagesView';
import { MindraAIPanel } from './components/MindraAIPanel';
import { NotificationsView } from './components/NotificationsView';
import { PinCard } from './components/PinCard';
import { PinDetailModal } from './components/PinDetailModal';
import { ProfileView } from './components/ProfileView';
import { QuestionsView } from './components/QuestionsView';
import { QuoteThoughtModal } from './components/QuoteThoughtModal';
import { SaveBoardModal } from './components/SaveBoardModal';
import { ThoughtsView } from './components/ThoughtsView';
import { UploadView } from './components/UploadView';
import { api, setAuthToken } from './lib/api';
import { realtime } from './lib/realtime';
import { applyTheme, getGuestTheme, getInitialTheme, getStoredUserTheme } from './lib/theme';
import type {
  AppView,
  Category,
  MindraAiContext,
  Pin,
  PublicUser,
  SaveTarget,
  ThemeMode,
  Thought,
} from './types';

export default function App() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [view, setView] = useState<AppView>({ kind: 'home' });
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [sort, setSort] = useState<'trending' | 'latest'>('trending');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const [pins, setPins] = useState<Pin[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalPins, setTotalPins] = useState(0);
  const [loadingPins, setLoadingPins] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [createTab, setCreateTab] = useState<'thought' | 'visual' | 'question' | 'brainstorm'>('thought');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [saveTarget, setSaveTarget] = useState<SaveTarget | null>(null);
  const [quoteTarget, setQuoteTarget] = useState<Thought | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiContext, setAiContext] = useState<MindraAiContext | null>(null);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(() => new Set());

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const lastUserIdRef = useRef<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    applyTheme(theme, { userId: user?.id ?? null, saveGuest: !user });
  }, [theme, user?.id]);

  // Apply each user's saved theme preference whenever switching accounts
  useEffect(() => {
    const nextUserId = user?.id ?? null;
    if (nextUserId === lastUserIdRef.current) return;
    lastUserIdRef.current = nextUserId;
    if (user) {
      const preferred = user.themePreference ?? getStoredUserTheme(user.id) ?? getGuestTheme();
      setTheme(preferred);
    } else {
      setTheme(getGuestTheme());
    }
  }, [user]);

  const handleSetTheme = useCallback(
    async (next: ThemeMode) => {
      setTheme(next);
      applyTheme(next, { userId: user?.id ?? null, saveGuest: !user });
      if (!user) return;
      if (user.themePreference === next) return;
      setUser((prev) => (prev ? { ...prev, themePreference: next } : prev));
      try {
        const { user: updated } = await api.updateProfile({ themePreference: next });
        setUser(updated);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not save theme preference.');
      }
    },
    [user, showToast]
  );

  const handleToggleTheme = useCallback(() => {
    void handleSetTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, handleSetTheme]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    api
      .listCategories()
      .then((res) => setCategories(res.items))
      .catch(() => {});

    const hash = window.location.hash;
    if (hash.startsWith('#pin/')) {
      setActivePinId(hash.slice(5));
    }
  }, []);

  useEffect(() => {
    const unsubPresence = realtime.onPresence((ids) => {
      setOnlineUserIds(new Set(ids));
    });
    if (!user) {
      setUnreadCount(0);
      setUnreadMessages(0);
      realtime.disconnect();
      return () => {
        unsubPresence();
      };
    }
    realtime.connect();
    api
      .listNotifications()
      .then((res) => setUnreadCount(res.unreadCount))
      .catch(() => {});
    api
      .listConversations()
      .then((res) => setUnreadMessages(res.unreadTotal))
      .catch(() => {});

    const unsubNotif = realtime.on('notification:new', () => {
      setUnreadCount((prev) => prev + 1);
    });
    const unsubDm = realtime.on('dm:message', () => {
      api
        .listConversations()
        .then((res) => setUnreadMessages(res.unreadTotal))
        .catch(() => {});
    });

    return () => {
      unsubPresence();
      unsubNotif();
      unsubDm();
    };
  }, [user]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchPins = useCallback(
    async (pageNum: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoadingPins(true);
      setFeedError(null);
      try {
        const res = await api.listPins({
          q: debouncedQuery || undefined,
          category: activeCategory,
          sort,
          page: pageNum,
          limit: 12,
        });
        setPins((prev) => (append ? [...prev, ...res.items] : res.items));
        setPage(res.page);
        setHasMore(res.hasMore);
        setTotalPins(res.total);
      } catch (err) {
        setFeedError(err instanceof Error ? err.message : 'Unable to load gallery.');
      } finally {
        setLoadingPins(false);
        setLoadingMore(false);
      }
    },
    [debouncedQuery, activeCategory, sort]
  );

  useEffect(() => {
    void fetchPins(1, false);
  }, [fetchPins, user?.id]);

  useEffect(() => {
    if (view.kind !== 'explore' || !hasMore || loadingMore || loadingPins) return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void fetchPins(page + 1, true);
        }
      },
      { rootMargin: '240px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [view.kind, hasMore, loadingMore, loadingPins, page, fetchPins]);

  const openAuth = (mode: 'login' | 'register' = 'login') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const navigate = (next: AppView) => {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore logout network error
    }
    setAuthToken(null);
    setUser(null);
    navigate({ kind: 'home' });
    showToast('Signed out.');
  };

  const handleToggleLike = async (pin: Pin) => {
    if (!user) {
      openAuth('login');
      return;
    }
    try {
      const res = await api.toggleLike(pin.id);
      setPins((prev) =>
        prev.map((item) =>
          item.id === pin.id ? { ...item, isLiked: res.liked, likesCount: res.likesCount } : item
        )
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update like.');
    }
  };

  const handleOpenSavePin = (pin: Pin) => {
    if (!user) {
      openAuth('login');
      return;
    }
    setSaveTarget({
      type: 'pin',
      id: pin.id,
      title: pin.title,
      thumbnailUrl: pin.imageUrl,
    });
  };

  const handleSaveUpdated = (target: SaveTarget, savedBoardIds: string[]) => {
    if (target.type === 'pin') {
      setPins((prev) =>
        prev.map((item) => (item.id === target.id ? { ...item, savedBoardIds } : item))
      );
    }
  };

  const handlePinUpdated = (updated: Pin) => {
    setPins((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handlePinDeleted = (pinId: string) => {
    setPins((prev) => prev.filter((item) => item.id !== pinId));
    setTotalPins((prev) => Math.max(0, prev - 1));
  };

  const handlePinCreated = (created: Pin) => {
    if (created.visibility === 'public') {
      setPins((prev) => [created, ...prev]);
      setTotalPins((prev) => prev + 1);
    }
  };

  const openProfile = (username: string) => navigate({ kind: 'profile', username });

  const openCreate = (tab: 'thought' | 'visual' | 'question' | 'brainstorm' = 'thought') => {
    setCreateTab(tab);
    setCreateOpen(true);
  };

  const handleOpenAi = useCallback((ctx?: MindraAiContext) => {
    if (ctx) {
      setAiContext(ctx);
    }
    setAiOpen(true);
  }, []);

  return (
    <AppShell
      view={view}
      user={user}
      unreadNotifications={unreadCount}
      unreadMessages={unreadMessages}
      theme={theme}
      onToggleTheme={handleToggleTheme}
      onNavigate={navigate}
      onOpenAuth={openAuth}
      onOpenCreate={openCreate}
      onOpenAi={() => handleOpenAi()}
    >
      {(view.kind === 'home' || view.kind === 'following') && (
        <HomeView
          user={user}
          categories={categories}
          initialFilter={view.kind === 'following' ? 'following' : 'for_you'}
          onNavigate={navigate}
          onOpenPin={(id) => setActivePinId(id)}
          onOpenSave={(target) => (user ? setSaveTarget(target) : openAuth('login'))}
          onToggleLikePin={handleToggleLike}
          onQuoteThought={(th) => (user ? setQuoteTarget(th) : openAuth('login'))}
          onOpenProfile={openProfile}
          onAskAi={handleOpenAi}
          onRequireAuth={() => openAuth('login')}
          onToast={showToast}
        />
      )}

        {(view.kind === 'thoughts' || view.kind === 'thought') && (
          <ThoughtsView
            user={user}
            categories={categories}
            selectedThoughtId={view.kind === 'thought' ? view.id : null}
            initialTopic={view.kind === 'thoughts' ? view.topic : undefined}
            onSelectThought={(id) =>
              navigate(id ? { kind: 'thought', id } : { kind: 'thoughts' })
            }
            onSelectTopic={(topic) => navigate({ kind: 'thoughts', topic })}
            onOpenProfile={openProfile}
            onQuoteThought={(th) => (user ? setQuoteTarget(th) : openAuth('login'))}
            onOpenSave={(target) => (user ? setSaveTarget(target) : openAuth('login'))}
            onRequireAuth={() => openAuth('login')}
            onToast={showToast}
          />
        )}

        {view.kind === 'explore' && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16 space-y-8">
            <section className="space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="max-w-xl">
                  <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#202124] leading-[1.1]">
                    Visual Discovery
                  </h1>
                  <p className="mt-1.5 text-sm text-[#5C5F66]">
                    Photographs, scientific diagrams, reference plates, and field studies.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
                  <div className="relative flex-1 sm:w-80">
                    <Search className="h-4 w-4 text-[#5C5F66] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search visuals, tags, or creators..."
                      aria-label="Search images, tags, or creators"
                      className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-[#E6E4DB] focus:border-[#7057F5] rounded-full focus:outline-none focus:ring-2 focus:ring-[#7057F5]/20 transition-colors"
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={() => setSearchInput('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C5F66] hover:text-[#202124]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-[#F2F1EB] rounded-full shrink-0">
                    <button
                      type="button"
                      onClick={() => setSort('trending')}
                      className={`flex-1 sm:flex-none px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
                        sort === 'trending'
                          ? 'bg-white text-[#202124] shadow-sm'
                          : 'text-[#5C5F66] hover:text-[#202124]'
                      }`}
                    >
                      Trending
                    </button>
                    <button
                      type="button"
                      onClick={() => setSort('latest')}
                      className={`flex-1 sm:flex-none px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
                        sort === 'latest'
                          ? 'bg-white text-[#202124] shadow-sm'
                          : 'text-[#5C5F66] hover:text-[#202124]'
                      }`}
                    >
                      Latest
                    </button>
                  </div>
                </div>
              </div>

              <div
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 border-b border-[#E6E4DB]"
                role="tablist"
                aria-label="Filter by category"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === 'all'}
                  onClick={() => setActiveCategory('all')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    activeCategory === 'all'
                      ? 'bg-[#202124] text-[#FAFAF7]'
                      : 'bg-[#F2F1EB] text-[#5C5F66] hover:text-[#202124]'
                  }`}
                >
                  All
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    role="tab"
                    aria-selected={activeCategory === cat.slug}
                    onClick={() => setActiveCategory(cat.slug)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      activeCategory === cat.slug
                        ? 'bg-[#202124] text-[#FAFAF7]'
                        : 'bg-[#F2F1EB] text-[#5C5F66] hover:text-[#202124]'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </section>

            {(debouncedQuery || activeCategory !== 'all') && !loadingPins && (
              <div className="flex items-center justify-between gap-4 text-xs text-[#575753]">
                <span className="tabular-nums">
                  {totalPins} {totalPins === 1 ? 'result' : 'results'}
                  {debouncedQuery ? ` for "${debouncedQuery}"` : ''}
                  {activeCategory !== 'all'
                    ? ` in ${categories.find((c) => c.slug === activeCategory)?.name || activeCategory}`
                    : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setActiveCategory('all');
                  }}
                  className="font-semibold text-[#7057F5] hover:underline"
                >
                  Reset filters
                </button>
              </div>
            )}

            {feedError ? (
              <div className="p-8 text-center text-sm text-[#8F1D1D] bg-[#FBF2F2] border border-[#ECCACA] rounded-2xl">
                {feedError}
              </div>
            ) : loadingPins ? (
              <div className="columns-1 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-5">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`break-inside-avoid mb-5 rounded-xl bg-[#F2F1ED] animate-pulse ${
                      idx % 3 === 0 ? 'aspect-[3/4]' : idx % 3 === 1 ? 'aspect-[4/3]' : 'aspect-square'
                    }`}
                  />
                ))}
              </div>
            ) : pins.length === 0 ? (
              <div className="py-20 text-center space-y-3">
                <p className="font-display text-2xl font-bold text-[#202124]">
                  No matching inspiration found
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setActiveCategory('all');
                  }}
                  className="mt-2 px-4 py-2 text-sm font-semibold text-white bg-[#7057F5] rounded-xl hover:bg-[#5A40E6]"
                >
                  Browse All
                </button>
              </div>
            ) : (
              <>
                <div className="columns-1 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-5">
                  {pins.map((pin) => (
                    <PinCard
                      key={pin.id}
                      pin={pin}
                      onOpen={(id) => setActivePinId(id)}
                      onToggleLike={handleToggleLike}
                      onOpenSave={handleOpenSavePin}
                      onOpenProfile={openProfile}
                    />
                  ))}
                </div>

                <div ref={sentinelRef} className="pt-8 flex justify-center">
                  {hasMore ? (
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => void fetchPins(page + 1, true)}
                      className="px-6 py-2.5 text-sm font-semibold text-[#202124] bg-[#F2F1EB] hover:bg-[#E6E4DB] border border-[#E6E4DB] rounded-xl transition-colors"
                    >
                      {loadingMore ? 'Loading more...' : 'Load More'}
                    </button>
                  ) : (
                    <p className="text-xs text-[#7A7A74] tabular-nums">
                      Showing all {pins.length} visual items
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {(view.kind === 'questions' || view.kind === 'question') && (
          <QuestionsView
            user={user}
            categories={categories}
            selectedQuestionId={view.kind === 'question' ? view.id : null}
            onSelectQuestion={(id) =>
              navigate(id ? { kind: 'question', id } : { kind: 'questions' })
            }
            onOpenProfile={openProfile}
            onOpenCommunity={(slug) => navigate({ kind: 'community', slug })}
            onOpenSave={(target) => (user ? setSaveTarget(target) : openAuth('login'))}
            onAskAi={handleOpenAi}
            onRequireAuth={() => openAuth('login')}
            onToast={showToast}
          />
        )}

        {(view.kind === 'brainstorm' || view.kind === 'brainstorm-session') && (
          <BrainstormView
            user={user}
            categories={categories}
            selectedSessionId={view.kind === 'brainstorm-session' ? view.id : null}
            onSelectSession={(id) =>
              navigate(id ? { kind: 'brainstorm-session', id } : { kind: 'brainstorm' })
            }
            onOpenProfile={openProfile}
            onOpenSave={(target) => (user ? setSaveTarget(target) : openAuth('login'))}
            onAskAi={handleOpenAi}
            onRequireAuth={() => openAuth('login')}
            onToast={showToast}
          />
        )}

        {(view.kind === 'communities' || view.kind === 'community') && (
          <CommunitiesView
            user={user}
            categories={categories}
            selectedSlug={view.kind === 'community' ? view.slug : null}
            onSelectCommunity={(slug) =>
              navigate(slug ? { kind: 'community', slug } : { kind: 'communities' })
            }
            onOpenQuestion={(id) => navigate({ kind: 'question', id })}
            onOpenBrainstorm={(id) => navigate({ kind: 'brainstorm-session', id })}
            onOpenProfile={openProfile}
            onRequireAuth={() => openAuth('login')}
            onToast={showToast}
          />
        )}

        {(view.kind === 'collections' || view.kind === 'collection') && (
          <CollectionsView
            user={user}
            selectedBoardId={view.kind === 'collection' ? view.id : null}
            onSelectBoard={(boardId) =>
              navigate(boardId ? { kind: 'collection', id: boardId } : { kind: 'collections' })
            }
            onOpenPin={(id) => setActivePinId(id)}
            onOpenThought={(id) => navigate({ kind: 'thought', id })}
            onOpenQuestion={(id) => navigate({ kind: 'question', id })}
            onOpenBrainstorm={(id) => navigate({ kind: 'brainstorm-session', id })}
            onToggleLike={handleToggleLike}
            onOpenSave={handleOpenSavePin}
            onOpenProfile={openProfile}
            onRequireAuth={() => openAuth('login')}
            onToast={showToast}
          />
        )}

        {view.kind === 'upload' && (
          <UploadView
            user={user}
            categories={categories}
            onRequireAuth={() => openAuth('login')}
            onPinCreated={handlePinCreated}
            onPinDeleted={handlePinDeleted}
            onOpenPin={(id) => setActivePinId(id)}
            onToast={showToast}
          />
        )}

        {view.kind === 'notifications' && (
          <NotificationsView
            user={user}
            onRequireAuth={() => openAuth('login')}
            onOpenPin={(id) => setActivePinId(id)}
            onOpenThought={(id) => navigate({ kind: 'thought', id })}
            onOpenQuestion={(id) => navigate({ kind: 'question', id })}
            onOpenBrainstorm={(id) => navigate({ kind: 'brainstorm-session', id })}
            onOpenProfile={openProfile}
            onUnreadChange={setUnreadCount}
          />
        )}

        {view.kind === 'messages' && (
          <MessagesView
            user={user}
            initialPartnerId={view.partnerId}
            initialGroupId={view.groupId}
            onlineUserIds={onlineUserIds}
            onNavigateProfile={openProfile}
            onOpenGame={(roomId) => navigate({ kind: 'games', roomId })}
            onRequireAuth={() => openAuth('login')}
            onUnreadChange={setUnreadMessages}
            onToast={showToast}
          />
        )}

        {view.kind === 'games' && (
          <GamesView
            user={user}
            initialRoomId={view.roomId}
            initialGameType={view.gameType}
            onNavigate={navigate}
            onRequireAuth={() => openAuth('login')}
          />
        )}

        {view.kind === 'profile' && (
          <ProfileView
            username={view.username}
            currentUser={user}
            theme={theme}
            onSetTheme={(mode) => void handleSetTheme(mode)}
            onUserUpdated={setUser}
            onSignOut={handleSignOut}
            onOpenPin={(id) => setActivePinId(id)}
            onOpenThought={(id) => navigate({ kind: 'thought', id })}
            onOpenTopic={(topic) => navigate({ kind: 'thoughts', topic })}
            onOpenQuestion={(id) => navigate({ kind: 'question', id })}
            onOpenBrainstorm={(id) => navigate({ kind: 'brainstorm-session', id })}
            onOpenCommunity={(slug) => navigate({ kind: 'community', slug })}
            onToggleLike={handleToggleLike}
            onOpenSave={handleOpenSavePin}
            onOpenProfile={openProfile}
            onOpenBoard={(boardId) => navigate({ kind: 'collection', id: boardId })}
            onMessageUser={(partnerId) => navigate({ kind: 'messages', partnerId })}
            onOpenAdmin={() => navigate({ kind: 'admin' })}
            onRequireAuth={() => openAuth('login')}
            onToast={showToast}
          />
        )}

        {view.kind === 'admin' && (
          <AdminView
            user={user}
            onUserUpdated={setUser}
            onCategoriesChanged={setCategories}
            onPinDeleted={handlePinDeleted}
            onOpenPin={(id) => setActivePinId(id)}
            onRequireAuth={() => openAuth('login')}
            onToast={showToast}
          />
        )}

      <AuthModal
        open={authModalOpen}
        initialMode={authMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(signedInUser) => {
          setUser(signedInUser);
          showToast(`Welcome, ${signedInUser.displayName}.`);
        }}
      />

      <CreatePostModal
        open={createOpen}
        initialTab={createTab}
        user={user}
        categories={categories}
        onClose={() => setCreateOpen(false)}
        onNavigate={navigate}
        onRequireAuth={() => openAuth('login')}
        onToast={showToast}
        onThoughtCreated={(created) => {
          showToast('Thought published.');
          navigate({ kind: 'thought', id: created.id });
        }}
      />

      <PinDetailModal
        pinId={activePinId}
        currentUser={user}
        categories={categories}
        onClose={() => {
          setActivePinId(null);
          if (window.location.hash.startsWith('#pin/')) {
            window.history.replaceState(null, '', window.location.pathname);
          }
        }}
        onSelectPin={(id) => setActivePinId(id)}
        onOpenProfile={openProfile}
        onOpenSave={handleOpenSavePin}
        onRequireAuth={() => openAuth('login')}
        onPinUpdated={handlePinUpdated}
        onPinDeleted={handlePinDeleted}
        onToast={showToast}
      />

      <SaveBoardModal
        target={saveTarget}
        onClose={() => setSaveTarget(null)}
        onUpdated={handleSaveUpdated}
        onToast={showToast}
      />

      <QuoteThoughtModal
        thought={quoteTarget}
        user={user}
        categories={categories}
        onClose={() => setQuoteTarget(null)}
        onPublished={(created) => navigate({ kind: 'thought', id: created.id })}
        onRequireAuth={() => openAuth('login')}
        onToast={showToast}
      />

      <MindraAIPanel
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        context={aiContext}
        onClearContext={() => setAiContext(null)}
        user={user}
        onRequireAuth={() => openAuth('login')}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-[#202124] text-[#FAFAF7] text-xs font-semibold rounded-xl shadow-lg animate-fade-in"
        >
          {toast}
        </div>
      )}
    </AppShell>
  );
}
