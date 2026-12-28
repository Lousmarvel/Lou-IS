import type {
  AdminStats,
  AdminStatus,
  Answer,
  Attachment,
  Board,
  BrainstormApproach,
  BrainstormIdea,
  BrainstormReply,
  BrainstormSession,
  Category,
  CommentItem,
  Community,
  CommunityPost,
  CompactAuthor,
  HomeFeedData,
  NotificationItem,
  Pin,
  PinVisibility,
  PublicUser,
  Question,
  RecommendedUser,
  ReportItem,
  SavedAnswerSummary,
  Thought,
  ThoughtCodeSnippet,
  ThoughtImage,
  ThoughtThreadNode,
  ThreadComment,
  TrendingTopic,
  UnifiedSearchResults,
} from '../types';

// Hold Bearer session token strictly in memory (never localStorage/sessionStorage).
let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  const response = await fetch(path, { ...init, headers });
  const text = await response.text();
  let payload: unknown = {};
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = {};
    }
  }
  if (!response.ok) {
    const errMsg =
      typeof payload === 'object' &&
      payload !== null &&
      'error' in payload &&
      typeof (payload as { error: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Request failed (${response.status})`;
    throw new Error(errMsg);
  }
  return payload as T;
}

export function isSafeImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (
    url.startsWith('/src/assets/images/') ||
    url.startsWith('/artwork/') ||
    url.startsWith('/api/uploads/')
  ) {
    return !url.includes('..');
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function aspectRatioClass(ratio: Pin['aspectRatio']): string {
  switch (ratio) {
    case '2/3':
      return 'aspect-[2/3]';
    case '3/4':
      return 'aspect-[3/4]';
    case '4/5':
      return 'aspect-[4/5]';
    case '4/3':
      return 'aspect-[4/3]';
    case '16/9':
      return 'aspect-[16/9]';
    case '1/1':
    default:
      return 'aspect-square';
  }
}

export const api = {
  // Auth
  me: () => request<{ user: PublicUser | null }>('/api/auth/me'),
  register: (body: { email: string; password: string; username: string; displayName?: string }) =>
    request<{ user: PublicUser; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    request<{ user: PublicUser; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  requestPasswordReset: (email: string) =>
    request<{ resetCode: string }>('/api/auth/reset/request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  confirmPasswordReset: (body: { email: string; code: string; newPassword: string }) =>
    request<{ ok: boolean }>('/api/auth/reset/confirm', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateProfile: (body: {
    displayName?: string;
    username?: string;
    bio?: string;
    academicInterests?: string[];
    avatarUrl?: string | null;
  }) =>
    request<{ user: PublicUser }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  // Uploads
  uploadImage: (dataUrl: string) =>
    request<{ url: string }>('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    }),
  uploadAttachment: (dataUrl: string, name: string) =>
    request<{ attachment: Attachment }>('/api/upload-attachment', {
      method: 'POST',
      body: JSON.stringify({ dataUrl, name }),
    }),

  // Home & Unified Search
  homeFeed: () => request<HomeFeedData>('/api/home'),
  unifiedSearch: (q: string) =>
    request<UnifiedSearchResults>(`/api/search?q=${encodeURIComponent(q)}`),

  // Categories
  listCategories: () => request<{ items: Category[] }>('/api/categories'),

  // Pins
  listPins: (params: {
    q?: string;
    category?: string;
    sort?: 'trending' | 'latest';
    uploaderId?: string;
    includePrivate?: boolean;
    page?: number;
    limit?: number;
  }) => {
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.category && params.category !== 'all') query.set('category', params.category);
    if (params.sort) query.set('sort', params.sort);
    if (params.uploaderId) query.set('uploaderId', params.uploaderId);
    if (params.includePrivate) query.set('includePrivate', 'true');
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ items: Pin[]; total: number; page: number; limit: number; hasMore: boolean }>(
      `/api/pins?${query.toString()}`
    );
  },
  getPinDetail: (id: string) =>
    request<{ pin: Pin; comments: CommentItem[]; related: Pin[] }>(
      `/api/pins/${encodeURIComponent(id)}`
    ),
  createPin: (body: {
    title: string;
    description?: string;
    imageUrl: string;
    aspectRatio?: Pin['aspectRatio'];
    categorySlug: string;
    tags?: string[];
    visibility?: PinVisibility;
  }) =>
    request<{ pin: Pin }>('/api/pins', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updatePin: (
    id: string,
    body: {
      title?: string;
      description?: string;
      categorySlug?: string;
      tags?: string[];
      visibility?: PinVisibility;
    }
  ) =>
    request<{ pin: Pin }>(`/api/pins/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deletePin: (id: string) =>
    request<{ ok: boolean }>(`/api/pins/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  toggleLike: (pinId: string) =>
    request<{ liked: boolean; likesCount: number }>(`/api/pins/${encodeURIComponent(pinId)}/like`, {
      method: 'POST',
    }),
  addComment: (pinId: string, body: string) =>
    request<{ comment: CommentItem }>(`/api/pins/${encodeURIComponent(pinId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  deleteComment: (commentId: string) =>
    request<{ ok: boolean }>(`/api/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' }),
  reportPin: (pinId: string, reason: string) =>
    request<{ report: ReportItem }>(`/api/pins/${encodeURIComponent(pinId)}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  reportContent: (
    targetType: 'pin' | 'question' | 'answer' | 'brainstorm' | 'thought',
    targetId: string,
    reason: string
  ) =>
    request<{ report: ReportItem }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify({ targetType, targetId, reason }),
    }),

  // Intellectual Thoughts Microblogging
  listThoughts: (params: {
    feed?: 'for_you' | 'following' | 'trending' | 'latest' | 'bookmarked';
    topic?: string;
    category?: string;
    q?: string;
    authorId?: string;
    limit?: number;
  } = {}) => {
    const query = new URLSearchParams();
    if (params.feed) query.set('feed', params.feed);
    if (params.topic) query.set('topic', params.topic);
    if (params.category && params.category !== 'all') query.set('category', params.category);
    if (params.q) query.set('q', params.q);
    if (params.authorId) query.set('authorId', params.authorId);
    if (params.limit) query.set('limit', String(params.limit));
    return request<{ items: Thought[] }>(`/api/thoughts?${query.toString()}`);
  },
  thoughtsDiscovery: () =>
    request<{
      trendingTopics: TrendingTopic[];
      recommendedUsers: RecommendedUser[];
      followedTopics: string[];
    }>('/api/thoughts/discovery'),
  getThoughtThread: (id: string) =>
    request<{ thought: Thought; ancestors: Thought[]; replies: ThoughtThreadNode[] }>(
      `/api/thoughts/${encodeURIComponent(id)}`
    ),
  createThought: (body: {
    body: string;
    categorySlug?: string;
    topics?: string[];
    images?: ThoughtImage[];
    mathExpression?: string | null;
    codeSnippet?: ThoughtCodeSnippet | null;
    resourceLink?: { url: string; title?: string; summary?: string } | null;
    poll?: { question: string; options: string[]; durationDays?: number } | null;
    quotedThoughtId?: string | null;
    parentThoughtId?: string | null;
  }) =>
    request<{ thought: Thought }>('/api/thoughts', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteThought: (id: string) =>
    request<{ ok: boolean }>(`/api/thoughts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  toggleThoughtLike: (id: string) =>
    request<{ liked: boolean; likesCount: number }>(`/api/thoughts/${encodeURIComponent(id)}/like`, {
      method: 'POST',
    }),
  toggleThoughtRepost: (id: string) =>
    request<{ reposted: boolean; repostsCount: number }>(
      `/api/thoughts/${encodeURIComponent(id)}/repost`,
      { method: 'POST' }
    ),
  toggleThoughtBookmark: (id: string) =>
    request<{ bookmarked: boolean; bookmarksCount: number }>(
      `/api/thoughts/${encodeURIComponent(id)}/bookmark`,
      { method: 'POST' }
    ),
  voteOnPoll: (id: string, optionId: string) =>
    request<{ thought: Thought }>(`/api/thoughts/${encodeURIComponent(id)}/poll-vote`, {
      method: 'POST',
      body: JSON.stringify({ optionId }),
    }),
  toggleTopicFollow: (topic: string) =>
    request<{ topic: string; isFollowing: boolean; followedTopics: string[] }>(
      '/api/topics/follow',
      { method: 'POST', body: JSON.stringify({ topic }) }
    ),

  // Questions & Answers
  listQuestions: (params: {
    q?: string;
    category?: string;
    communityId?: string;
    sort?: 'recent' | 'popular' | 'unanswered';
  }) => {
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.category && params.category !== 'all') query.set('category', params.category);
    if (params.communityId) query.set('communityId', params.communityId);
    if (params.sort) query.set('sort', params.sort);
    return request<{ items: Question[] }>(`/api/questions?${query.toString()}`);
  },
  getQuestionDetail: (id: string, answerSort: 'relevance' | 'votes' | 'date' = 'relevance') =>
    request<{ question: Question; comments: ThreadComment[]; answers: Answer[] }>(
      `/api/questions/${encodeURIComponent(id)}?answerSort=${answerSort}`
    ),
  createQuestion: (body: {
    title: string;
    body: string;
    categorySlug: string;
    tags?: string[];
    communityId?: string | null;
    attachments?: Attachment[];
  }) =>
    request<{ question: Question }>('/api/questions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteQuestion: (id: string) =>
    request<{ ok: boolean }>(`/api/questions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createAnswer: (questionId: string, body: { body: string; attachments?: Attachment[] }) =>
    request<{ answer: Answer }>(`/api/questions/${encodeURIComponent(questionId)}/answers`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  acceptAnswer: (questionId: string, answerId: string) =>
    request<{ acceptedAnswerId: string | null }>(
      `/api/questions/${encodeURIComponent(questionId)}/answers/${encodeURIComponent(answerId)}/accept`,
      { method: 'POST' }
    ),
  addThreadComment: (
    questionId: string,
    body: { parentType: 'question' | 'answer'; parentId: string; body: string }
  ) =>
    request<{ comment: ThreadComment }>(`/api/questions/${encodeURIComponent(questionId)}/comments`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  castVote: (targetType: 'question' | 'answer' | 'brainstorm_idea', targetId: string, value: 1 | -1) =>
    request<{ score: number; upvotes: number; downvotes: number; userVote: number }>('/api/vote', {
      method: 'POST',
      body: JSON.stringify({ targetType, targetId, value }),
    }),

  // Brainstorm
  listBrainstorms: (params: { q?: string; category?: string; communityId?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.category && params.category !== 'all') query.set('category', params.category);
    if (params.communityId) query.set('communityId', params.communityId);
    return request<{ items: BrainstormSession[] }>(`/api/brainstorms?${query.toString()}`);
  },
  getBrainstormDetail: (id: string) =>
    request<{ session: BrainstormSession; ideas: BrainstormIdea[] }>(
      `/api/brainstorms/${encodeURIComponent(id)}`
    ),
  createBrainstorm: (body: {
    title: string;
    prompt: string;
    categorySlug: string;
    tags?: string[];
    communityId?: string | null;
  }) =>
    request<{ session: BrainstormSession }>('/api/brainstorms', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateBrainstormStatus: (id: string, status: 'open' | 'synthesized') =>
    request<{ session: BrainstormSession }>(`/api/brainstorms/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  deleteBrainstorm: (id: string) =>
    request<{ ok: boolean }>(`/api/brainstorms/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addBrainstormIdea: (
    sessionId: string,
    body: { title: string; body: string; approach: BrainstormApproach }
  ) =>
    request<{ idea: BrainstormIdea }>(`/api/brainstorms/${encodeURIComponent(sessionId)}/ideas`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  addBrainstormReply: (sessionId: string, ideaId: string, body: string) =>
    request<{ reply: BrainstormReply }>(
      `/api/brainstorms/${encodeURIComponent(sessionId)}/ideas/${encodeURIComponent(ideaId)}/replies`,
      { method: 'POST', body: JSON.stringify({ body }) }
    ),

  // Communities
  listCommunities: (q?: string) =>
    request<{ items: Community[] }>(
      `/api/communities${q ? `?q=${encodeURIComponent(q)}` : ''}`
    ),
  getCommunityDetail: (slug: string) =>
    request<{
      community: Community;
      posts: CommunityPost[];
      questions: Question[];
      brainstorms: BrainstormSession[];
      members: CompactAuthor[];
    }>(`/api/communities/${encodeURIComponent(slug)}`),
  createCommunity: (body: {
    name: string;
    description: string;
    categorySlug: string;
    guidelines?: string;
  }) =>
    request<{ community: Community }>('/api/communities', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  toggleCommunityJoin: (id: string) =>
    request<{ isMember: boolean; membersCount: number }>(
      `/api/communities/${encodeURIComponent(id)}/join`,
      { method: 'POST' }
    ),
  createCommunityPost: (
    id: string,
    body: { title: string; body: string; attachments?: Attachment[] }
  ) =>
    request<{ post: CommunityPost }>(`/api/communities/${encodeURIComponent(id)}/posts`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Boards / Collections
  listBoards: (mine = false) =>
    request<{ items: Board[] }>(`/api/boards${mine ? '?mine=true' : ''}`),
  getBoardDetail: (id: string) =>
    request<{
      board: Board;
      pins: Pin[];
      savedQuestions: Question[];
      savedAnswers: SavedAnswerSummary[];
      savedBrainstorms: BrainstormSession[];
      savedThoughts: Thought[];
    }>(`/api/boards/${encodeURIComponent(id)}`),
  createBoard: (body: { name: string; description?: string; isPublic?: boolean }) =>
    request<{ board: Board }>('/api/boards', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateBoard: (id: string, body: { name?: string; description?: string; isPublic?: boolean }) =>
    request<{ board: Board }>(`/api/boards/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteBoard: (id: string) =>
    request<{ ok: boolean }>(`/api/boards/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  togglePinInBoard: (boardId: string, pinId: string) =>
    request<{ saved: boolean; board: Board }>(
      `/api/boards/${encodeURIComponent(boardId)}/toggle-pin`,
      { method: 'POST', body: JSON.stringify({ pinId }) }
    ),
  toggleItemInBoard: (
    boardId: string,
    itemType: 'pin' | 'question' | 'answer' | 'brainstorm' | 'thought',
    itemId: string
  ) =>
    request<{ saved: boolean; board: Board }>(
      `/api/boards/${encodeURIComponent(boardId)}/toggle-item`,
      { method: 'POST', body: JSON.stringify({ itemType, itemId }) }
    ),

  // Users & Follows
  getProfile: (username: string) =>
    request<{
      user: PublicUser;
      pins: Pin[];
      thoughts: Thought[];
      followedTopics: string[];
      boards: Board[];
      questions: Question[];
      answers: Array<{
        id: string;
        questionId: string;
        questionTitle: string;
        body: string;
        isAccepted: boolean;
        voteScore: number;
        createdAt: string;
      }>;
      brainstorms: BrainstormSession[];
    }>(`/api/users/${encodeURIComponent(username)}`),
  toggleFollow: (userId: string) =>
    request<{ isFollowing: boolean; followersCount: number }>(
      `/api/users/${encodeURIComponent(userId)}/follow`,
      { method: 'POST' }
    ),

  // Notifications
  listNotifications: () =>
    request<{ items: NotificationItem[]; unreadCount: number }>('/api/notifications'),
  markNotificationsRead: (id?: string) =>
    request<{ ok: boolean }>('/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify(id ? { id } : {}),
    }),

  // Admin
  adminStatus: () => request<AdminStatus>('/api/admin/status'),
  adminClaim: (passcode: string) =>
    request<{ user: PublicUser }>('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),
  adminStats: () => request<AdminStats>('/api/admin/stats'),
  adminUsers: () =>
    request<{ items: Array<PublicUser & { email: string }> }>('/api/admin/users'),
  adminUpdateUser: (id: string, body: { suspended?: boolean; role?: 'user' | 'admin' }) =>
    request<{ user: PublicUser & { email: string } }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminPins: () => request<{ items: Pin[] }>('/api/admin/pins'),
  adminReports: () => request<{ items: ReportItem[] }>('/api/admin/reports'),
  adminResolveReport: (id: string, action: 'resolve' | 'dismiss' | 'remove_pin') =>
    request<{ ok: boolean }>(`/api/admin/reports/${encodeURIComponent(id)}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
  adminCreateCategory: (body: { name: string; description?: string }) =>
    request<{ category: Category }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  adminUpdateCategory: (id: string, body: { name?: string; description?: string }) =>
    request<{ category: Category }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminDeleteCategory: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
