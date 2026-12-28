export type UserRole = 'user' | 'admin';

export interface CompactAuthor {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  reputation?: number;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  role: UserRole;
  suspended: boolean;
  reputation?: number;
  academicInterests?: string[];
  followersCount: number;
  followingCount: number;
  pinsCount: number;
  collectionsCount: number;
  questionsCount?: number;
  answersCount?: number;
  acceptedAnswersCount?: number;
  brainstormsCount?: number;
  isFollowing?: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  pinCount?: number;
  questionCount?: number;
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  kind: 'image' | 'document';
  mimeType: string;
  sizeBytes: number;
}

export type PinVisibility = 'public' | 'private';

export interface Pin {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  aspectRatio: '3/4' | '2/3' | '4/3' | '1/1' | '16/9' | '4/5';
  categorySlug: string;
  categoryName?: string;
  tags: string[];
  visibility: PinVisibility;
  uploaderId: string;
  uploader: CompactAuthor;
  likesCount: number;
  commentsCount: number;
  savesCount: number;
  isLiked: boolean;
  savedBoardIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CommentItem {
  id: string;
  pinId: string;
  userId: string;
  author: CompactAuthor;
  body: string;
  createdAt: string;
}

export interface SavedItemRef {
  type: 'pin' | 'question' | 'answer' | 'brainstorm' | 'thought';
  itemId: string;
  addedAt: string;
}

export interface Board {
  id: string;
  ownerId: string;
  ownerUsername?: string;
  name: string;
  description: string;
  isPublic: boolean;
  pinIds: string[];
  savedItems?: SavedItemRef[];
  coverImages: string[];
  pinsCount: number;
  resourcesCount?: number;
  totalItemsCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ThreadComment {
  id: string;
  parentType: 'question' | 'answer';
  parentId: string;
  questionId: string;
  authorId: string;
  author: CompactAuthor;
  body: string;
  createdAt: string;
}

export interface Question {
  id: string;
  title: string;
  body: string;
  categorySlug: string;
  categoryName?: string;
  tags: string[];
  attachments: Attachment[];
  authorId: string;
  author: CompactAuthor;
  communityId?: string | null;
  communityName?: string | null;
  communitySlug?: string | null;
  acceptedAnswerId?: string | null;
  answersCount: number;
  viewsCount: number;
  voteScore: number;
  userVote: number;
  savedBoardIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Answer {
  id: string;
  questionId: string;
  authorId: string;
  author: CompactAuthor;
  body: string;
  attachments: Attachment[];
  isAccepted: boolean;
  voteScore: number;
  upvotes: number;
  downvotes: number;
  userVote: number;
  savedBoardIds: string[];
  comments: ThreadComment[];
  createdAt: string;
  updatedAt: string;
}

export type BrainstormApproach = 'proposal' | 'evidence' | 'critique' | 'synthesis';

export interface BrainstormSession {
  id: string;
  title: string;
  prompt: string;
  categorySlug: string;
  categoryName?: string;
  tags: string[];
  communityId?: string | null;
  communityName?: string | null;
  authorId: string;
  author: CompactAuthor;
  status: 'open' | 'synthesized';
  ideasCount: number;
  participantsCount: number;
  savedBoardIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface BrainstormReply {
  id: string;
  ideaId: string;
  sessionId: string;
  authorId: string;
  author: CompactAuthor;
  body: string;
  createdAt: string;
}

export interface BrainstormIdea {
  id: string;
  sessionId: string;
  authorId: string;
  author: CompactAuthor;
  approach: BrainstormApproach;
  title: string;
  body: string;
  voteScore: number;
  userVote: number;
  replies: BrainstormReply[];
  createdAt: string;
}

export interface Community {
  id: string;
  slug: string;
  name: string;
  description: string;
  categorySlug: string;
  categoryName?: string;
  creatorId: string;
  guidelines: string;
  membersCount: number;
  isMember: boolean;
  questionsCount: number;
  brainstormsCount: number;
  postsCount: number;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  communityId: string;
  authorId: string;
  author: CompactAuthor;
  title: string;
  body: string;
  attachments: Attachment[];
  createdAt: string;
}

export interface SavedAnswerSummary {
  id: string;
  questionId: string;
  questionTitle: string;
  body: string;
  author: CompactAuthor;
  isAccepted: boolean;
  createdAt: string;
}

/* ---------- Intellectual Thoughts Microblogging ---------- */

export interface ThoughtImage {
  url: string;
  alt: string;
}

export interface ThoughtCodeSnippet {
  language: string;
  code: string;
}

export interface ThoughtResourceLink {
  url: string;
  title: string;
  domain: string;
  summary?: string;
}

export interface ThoughtPollOption {
  id: string;
  text: string;
  votesCount: number;
  percentage: number;
}

export interface ThoughtPoll {
  question: string;
  expiresAt: string;
  totalVotes: number;
  userOptionId: string | null;
  isExpired: boolean;
  options: ThoughtPollOption[];
}

export interface QuotedThoughtPreview {
  id: string;
  author: CompactAuthor;
  body: string;
  categorySlug: string;
  categoryName: string;
  images: ThoughtImage[];
  createdAt: string;
}

export interface Thought {
  id: string;
  authorId: string;
  author: CompactAuthor;
  body: string;
  categorySlug: string;
  categoryName: string;
  topics: string[];
  images: ThoughtImage[];
  mathExpression: string | null;
  codeSnippet: ThoughtCodeSnippet | null;
  resourceLink: ThoughtResourceLink | null;
  poll: ThoughtPoll | null;
  quotedThoughtId: string | null;
  quotedThought: QuotedThoughtPreview | null;
  parentThoughtId: string | null;
  rootThoughtId: string | null;
  viewsCount: number;
  likesCount: number;
  repostsCount: number;
  quotesCount: number;
  repliesCount: number;
  bookmarksCount: number;
  isLiked: boolean;
  isReposted: boolean;
  isBookmarked: boolean;
  isFollowingAuthor: boolean;
  savedBoardIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ThoughtThreadNode {
  thought: Thought;
  children: ThoughtThreadNode[];
}

export interface TrendingTopic {
  topic: string;
  postsCount: number;
  engagementScore: number;
  isFollowing: boolean;
}

export interface RecommendedUser extends PublicUser {
  thoughtsCount: number;
}

export interface HomeFeedData {
  visualHighlights: Pin[];
  thoughts: Thought[];
  questions: Question[];
  brainstorms: BrainstormSession[];
  communities: Community[];
  trendingTopics: TrendingTopic[];
  recommendedUsers: RecommendedUser[];
  followedTopics: string[];
  personalized: boolean;
}

export interface UnifiedSearchResults {
  pins: Pin[];
  thoughts: Thought[];
  questions: Question[];
  brainstorms: BrainstormSession[];
  communities: Community[];
  users: PublicUser[];
}

export type NotificationType =
  | 'like'
  | 'comment'
  | 'follow'
  | 'save'
  | 'answer'
  | 'answer_comment'
  | 'accepted'
  | 'vote'
  | 'brainstorm'
  | 'community'
  | 'thought_like'
  | 'repost'
  | 'quote'
  | 'reply';

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  actor: CompactAuthor;
  type: NotificationType;
  pinId?: string | null;
  targetType?: 'pin' | 'question' | 'answer' | 'brainstorm' | 'community' | 'user' | 'thought';
  targetId?: string | null;
  pinTitle?: string | null;
  pinImageUrl?: string | null;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface ReportItem {
  id: string;
  pinId: string;
  targetType?: 'pin' | 'question' | 'answer' | 'brainstorm' | 'thought';
  targetId?: string;
  pinTitle: string;
  pinImageUrl: string;
  reporterId: string;
  reporterUsername: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  totalPins: number;
  publicPins: number;
  privatePins: number;
  totalLikes: number;
  totalComments: number;
  totalBoards: number;
  totalQuestions?: number;
  totalAnswers?: number;
  totalBrainstorms?: number;
  totalCommunities?: number;
  totalThoughts?: number;
  openReports: number;
  totalCategories: number;
}

export interface AdminStatus {
  envConfigured: boolean;
  claimed: boolean;
  needsClaim: boolean;
}

export interface SaveTarget {
  type: 'pin' | 'question' | 'answer' | 'brainstorm' | 'thought';
  id: string;
  title: string;
  thumbnailUrl?: string | null;
}

export type AppView =
  | { kind: 'home' }
  | { kind: 'thoughts'; topic?: string }
  | { kind: 'thought'; id: string }
  | { kind: 'explore' }
  | { kind: 'questions' }
  | { kind: 'question'; id: string }
  | { kind: 'brainstorm' }
  | { kind: 'brainstorm-session'; id: string }
  | { kind: 'communities' }
  | { kind: 'community'; slug: string }
  | { kind: 'collections' }
  | { kind: 'collection'; id: string }
  | { kind: 'upload' }
  | { kind: 'notifications' }
  | { kind: 'profile'; username: string }
  | { kind: 'admin' };
