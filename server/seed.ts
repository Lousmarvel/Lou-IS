import { generateUnusablePasswordHash } from './auth.ts';

export interface StoredUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  coverUrl?: string | null;
  passwordHash: string;
  role: 'user' | 'admin';
  suspended: boolean;
  reputation?: number;
  academicInterests?: string[];
  isDemo?: boolean;
  themePreference?: 'light' | 'dark';
  createdAt: string;
}

export interface StoredSession {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface StoredPasswordReset {
  id: string;
  userId: string;
  codeHash: string;
  expiresAt: string;
  used: boolean;
}

export interface StoredCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
}

export interface StoredAttachment {
  id: string;
  name: string;
  url: string;
  kind: 'image' | 'document';
  mimeType: string;
  sizeBytes: number;
}

export interface StoredPin {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  aspectRatio: '3/4' | '2/3' | '4/3' | '1/1' | '16/9' | '4/5';
  categorySlug: string;
  tags: string[];
  visibility: 'public' | 'private';
  uploaderId: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredLike {
  userId: string;
  pinId: string;
  createdAt: string;
}

export interface StoredComment {
  id: string;
  pinId: string;
  userId: string;
  body: string;
  createdAt: string;
}

export interface StoredSavedItem {
  type: 'pin' | 'question' | 'answer' | 'brainstorm' | 'thought';
  itemId: string;
  addedAt: string;
}

export interface StoredBoard {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  isPublic: boolean;
  pinIds: string[];
  savedItems?: StoredSavedItem[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredFollow {
  followerId: string;
  followingId: string;
  createdAt: string;
}

export type StoredNotificationType =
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

export interface StoredNotification {
  id: string;
  recipientId: string;
  actorId: string;
  type: StoredNotificationType;
  pinId?: string | null;
  targetType?: 'pin' | 'question' | 'answer' | 'brainstorm' | 'community' | 'user' | 'thought';
  targetId?: string | null;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface StoredReport {
  id: string;
  pinId: string;
  targetType?: 'pin' | 'question' | 'answer' | 'brainstorm' | 'thought';
  targetId?: string;
  reporterId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
}

/* ---------- Learning, Q&A, Brainstorm & Communities ---------- */

export interface StoredQuestion {
  id: string;
  title: string;
  body: string;
  categorySlug: string;
  tags: string[];
  attachments: StoredAttachment[];
  authorId: string;
  communityId?: string | null;
  acceptedAnswerId?: string | null;
  viewsCount: number;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAnswer {
  id: string;
  questionId: string;
  authorId: string;
  body: string;
  attachments: StoredAttachment[];
  isAccepted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredThreadComment {
  id: string;
  parentType: 'question' | 'answer';
  parentId: string;
  questionId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface StoredVote {
  userId: string;
  targetType: 'question' | 'answer' | 'brainstorm_idea';
  targetId: string;
  value: 1 | -1;
  createdAt: string;
}

export type BrainstormApproach = 'proposal' | 'evidence' | 'critique' | 'synthesis';

export interface StoredPollOptionSimple {
  id: string;
  text: string;
  voterIds: string[];
}

export interface StoredPollItem {
  id: string;
  question: string;
  options: StoredPollOptionSimple[];
  authorId: string;
  createdAt: string;
}

export interface StoredAnnouncement {
  id: string;
  authorId: string;
  title: string;
  body: string;
  pinned?: boolean;
  createdAt: string;
}

export interface StoredBrainstormSession {
  id: string;
  title: string;
  prompt: string;
  categorySlug: string;
  tags: string[];
  communityId?: string | null;
  authorId: string;
  status: 'open' | 'synthesized';
  invitedUserIds?: string[];
  attachments?: StoredAttachment[];
  pinnedIdeaIds?: string[];
  polls?: StoredPollItem[];
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredBrainstormIdea {
  id: string;
  sessionId: string;
  authorId: string;
  approach: BrainstormApproach;
  title: string;
  body: string;
  attachments?: StoredAttachment[];
  createdAt: string;
}

export interface StoredBrainstormReply {
  id: string;
  ideaId: string;
  sessionId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface StoredCommunity {
  id: string;
  slug: string;
  name: string;
  description: string;
  categorySlug: string;
  creatorId: string;
  guidelines: string;
  announcements?: StoredAnnouncement[];
  polls?: StoredPollItem[];
  createdAt: string;
}

export interface StoredCommunityMember {
  communityId: string;
  userId: string;
  joinedAt: string;
}

export interface StoredCommunityPost {
  id: string;
  communityId: string;
  authorId: string;
  title: string;
  body: string;
  attachments: StoredAttachment[];
  createdAt: string;
}

/* ---------- Intellectual Thoughts Microblogging ---------- */

export interface StoredThoughtImage {
  url: string;
  alt: string;
}

export interface StoredThoughtCode {
  language: string;
  code: string;
}

export interface StoredThoughtLink {
  url: string;
  title: string;
  domain: string;
  summary?: string;
}

export interface StoredThoughtPollOption {
  id: string;
  text: string;
}

export interface StoredThoughtPoll {
  question: string;
  options: StoredThoughtPollOption[];
  expiresAt: string;
}

export interface StoredThought {
  id: string;
  authorId: string;
  body: string;
  categorySlug: string;
  topics: string[];
  images: StoredThoughtImage[];
  mathExpression?: string | null;
  codeSnippet?: StoredThoughtCode | null;
  resourceLink?: StoredThoughtLink | null;
  poll?: StoredThoughtPoll | null;
  quotedThoughtId?: string | null;
  parentThoughtId?: string | null;
  rootThoughtId?: string | null;
  viewsCount: number;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredThoughtLike {
  userId: string;
  thoughtId: string;
  createdAt: string;
}

export interface StoredThoughtRepost {
  userId: string;
  thoughtId: string;
  createdAt: string;
}

export interface StoredThoughtBookmark {
  userId: string;
  thoughtId: string;
  createdAt: string;
}

export interface StoredPollVote {
  userId: string;
  thoughtId: string;
  optionId: string;
  createdAt: string;
}

export interface StoredTopicFollow {
  userId: string;
  topic: string;
  createdAt: string;
}

export type GameType = 'whot' | 'chess' | 'ludo' | 'checkers' | 'scrabble';

export interface StoredGameInvite {
  roomId: string;
  gameType: GameType;
  code: string;
  title: string;
}

export interface StoredDirectMessage {
  id: string;
  senderId: string;
  recipientId: string;
  groupId?: string | null;
  body: string;
  replyToId?: string | null;
  attachments?: StoredAttachment[];
  audioUrl?: string | null;
  audioDurationSec?: number | null;
  reactions?: Record<string, string[]>;
  gameInvite?: StoredGameInvite | null;
  read: boolean;
  createdAt: string;
}

export interface StoredGroupChat {
  id: string;
  name: string;
  description: string;
  creatorId: string;
  memberIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredGameRecord {
  id: string;
  roomId: string;
  gameType: GameType;
  mode: 'ai' | 'multiplayer';
  playerIds: string[];
  winnerId: string | null; // null = draw
  movesCount: number;
  summary: string;
  finishedAt: string;
}

export interface DatabaseState {
  adminPasscodeHash: string | null;
  networkSeedVersion?: number;
  users: StoredUser[];
  sessions: StoredSession[];
  passwordResets: StoredPasswordReset[];
  categories: StoredCategory[];
  pins: StoredPin[];
  likes: StoredLike[];
  comments: StoredComment[];
  boards: StoredBoard[];
  follows: StoredFollow[];
  notifications: StoredNotification[];
  reports: StoredReport[];
  questions?: StoredQuestion[];
  answers?: StoredAnswer[];
  threadComments?: StoredThreadComment[];
  votes?: StoredVote[];
  brainstormSessions?: StoredBrainstormSession[];
  brainstormIdeas?: StoredBrainstormIdea[];
  brainstormReplies?: StoredBrainstormReply[];
  communities?: StoredCommunity[];
  communityMembers?: StoredCommunityMember[];
  communityPosts?: StoredCommunityPost[];
  thoughts?: StoredThought[];
  thoughtLikes?: StoredThoughtLike[];
  thoughtReposts?: StoredThoughtRepost[];
  thoughtBookmarks?: StoredThoughtBookmark[];
  pollVotes?: StoredPollVote[];
  topicFollows?: StoredTopicFollow[];
  messages?: StoredDirectMessage[];
  groupChats?: StoredGroupChat[];
  gameRecords?: StoredGameRecord[];
}

export function createThoughtsSeedData() {
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
  const daysAhead = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

  const thoughts: StoredThought[] = [
    {
      id: 'th-1',
      authorId: 'u-clara',
      body: 'Measured daylight penetration across three courtyard typologies this morning. When the ratio of ceiling height to window head depth holds near 1:2.3, diffuse light reaches 82% of the floor plate without harsh glare.',
      categorySlug: 'architecture',
      topics: ['daylighting', 'urbanism', 'passive-design'],
      images: [
        {
          url: '/src/assets/images/vistara_architecture_1798499166330.jpg',
          alt: 'Minimalist concrete courtyard illuminated by diffuse north light',
        },
        {
          url: '/artwork/plate_arch_plan.svg',
          alt: 'Architectural daylighting section diagram',
        },
      ],
      mathExpression: 'D_f = (E_in / E_out) * 100%  |  h_head / d_room >= 0.43',
      resourceLink: {
        url: 'https://www.iea.org/reports/energy-efficiency-in-buildings',
        title: 'Daylight Factor & Passive Envelope Reference',
        domain: 'iea.org',
        summary: 'Comparative benchmarks on natural illumination and cooling load reductions in temperate climates.',
      },
      viewsCount: 1420,
      createdAt: hoursAgo(6),
      updatedAt: hoursAgo(6),
    },
    {
      id: 'th-2',
      authorId: 'u-henrik',
      body: 'Most typographic grid systems break on mobile because designers scale font sizes linearly instead of anchoring optical line measure between 52 and 68 characters. A small modular clamp keeps dense research essays calm on every viewport.',
      categorySlug: 'technology',
      topics: ['typography', 'systems-design', 'readability'],
      images: [],
      codeSnippet: {
        language: 'css',
        code: `.prose-article {\n  font-size: clamp(0.95rem, 0.9rem + 0.25vw, 1.08rem);\n  line-height: 1.68;\n  max-width: 65ch;\n  text-wrap: pretty;\n}`,
      },
      viewsCount: 980,
      createdAt: hoursAgo(11),
      updatedAt: hoursAgo(11),
    },
    {
      id: 'th-3',
      authorId: 'u-kenji',
      body: 'When evaluating a new camera lens for architectural documentation, which trade-off matters most in your fieldwork?',
      categorySlug: 'photography',
      topics: ['optics', 'photography', 'fieldwork'],
      images: [],
      poll: {
        question: 'Primary priority for architectural optics?',
        options: [
          { id: 'opt-1', text: 'Zero barrel distortion' },
          { id: 'opt-2', text: 'Edge-to-edge sharpness' },
          { id: 'opt-3', text: 'Compact travel weight' },
          { id: 'opt-4', text: 'Flare resistance at dawn' },
        ],
        expiresAt: daysAhead(5),
      },
      viewsCount: 840,
      createdAt: hoursAgo(18),
      updatedAt: hoursAgo(18),
    },
    {
      id: 'th-4',
      authorId: 'u-mateo',
      body: 'Field note from the ridge transect above 2,400m: lichen colonization shifts sharply on north-facing basalt faces after just four degrees of average winter warming. Visual documentation every season matters as much as raw sensor logs.',
      categorySlug: 'nature',
      topics: ['ecology', 'climate-data', 'fieldwork'],
      images: [
        {
          url: '/src/assets/images/vistara_nature_1798499168463.jpg',
          alt: 'Alpine ridge ecosystem study',
        },
      ],
      mathExpression: 'ΔH = -∫_0^z (ρ · g) dz  |  T(z) = T_0 - Γ · z',
      viewsCount: 1125,
      createdAt: hoursAgo(26),
      updatedAt: hoursAgo(26),
    },
    {
      id: 'th-5',
      authorId: 'u-sofia',
      body: 'The best learning tools reduce switching friction between seeing, questioning, and synthesizing. A diagram without commentary is decoration; commentary without visual intuition takes twice as long to internalize.',
      categorySlug: 'business',
      topics: ['systems-design', 'epistemology', 'learning'],
      images: [],
      quotedThoughtId: 'th-1',
      viewsCount: 730,
      createdAt: hoursAgo(4),
      updatedAt: hoursAgo(4),
    },
    {
      id: 'th-6',
      authorId: 'u-amara',
      body: 'Why do certain textile weaves age gracefully over decades while synthetic blends pill within a year? Fiber staple length and twist multiplier explain nearly 80% of tensile resilience before finishing treatments even begin.',
      categorySlug: 'fashion',
      topics: ['materials', 'craft', 'sustainability'],
      images: [
        {
          url: '/src/assets/images/vistara_fashion_1798499167784.jpg',
          alt: 'Structured editorial wool garment drape study',
        },
        {
          url: '/artwork/plate_fashion_drape.svg',
          alt: 'Woven fabric tension and drape plate',
        },
      ],
      viewsCount: 645,
      createdAt: hoursAgo(34),
      updatedAt: hoursAgo(34),
    },
    // Threaded replies for th-1
    {
      id: 'th-1-r1',
      authorId: 'u-kenji',
      body: 'Have you tested how matte lime plaster alters the perceived depth compared to raw board-formed concrete? On overcast mornings, lime plaster softens the falloff curve noticeably.',
      categorySlug: 'architecture',
      topics: ['daylighting', 'materials'],
      images: [],
      parentThoughtId: 'th-1',
      rootThoughtId: 'th-1',
      viewsCount: 310,
      createdAt: hoursAgo(5),
      updatedAt: hoursAgo(5),
    },
    {
      id: 'th-1-r1-a',
      authorId: 'u-clara',
      body: 'Yes — high-albedo matte lime plaster lifts the rear wall luminance by roughly 18–22% and practically eliminates specular bounce along the reading desks.',
      categorySlug: 'architecture',
      topics: ['daylighting', 'materials'],
      images: [],
      parentThoughtId: 'th-1-r1',
      rootThoughtId: 'th-1',
      viewsCount: 205,
      createdAt: hoursAgo(4),
      updatedAt: hoursAgo(4),
    },
    {
      id: 'th-1-r2',
      authorId: 'u-sofia',
      body: 'Adding light-shelf ratios to the shared Architecture & Urbanism resource notes would be super helpful for next week’s studio critique.',
      categorySlug: 'architecture',
      topics: ['urbanism', 'passive-design'],
      images: [],
      parentThoughtId: 'th-1',
      rootThoughtId: 'th-1',
      viewsCount: 168,
      createdAt: hoursAgo(3),
      updatedAt: hoursAgo(3),
    },
    // Reply for th-2
    {
      id: 'th-2-r1',
      authorId: 'u-clara',
      body: 'Pairing `max-width: 65ch` with `font-variant-numeric: tabular-nums` inside footnotes makes long technical threads read almost like printed monographs.',
      categorySlug: 'technology',
      topics: ['typography', 'readability'],
      images: [],
      parentThoughtId: 'th-2',
      rootThoughtId: 'th-2',
      viewsCount: 190,
      createdAt: hoursAgo(8),
      updatedAt: hoursAgo(8),
    },
  ];

  const thoughtLikes: StoredThoughtLike[] = [
    { userId: 'u-kenji', thoughtId: 'th-1', createdAt: hoursAgo(5) },
    { userId: 'u-sofia', thoughtId: 'th-1', createdAt: hoursAgo(4) },
    { userId: 'u-mateo', thoughtId: 'th-1', createdAt: hoursAgo(3) },
    { userId: 'u-henrik', thoughtId: 'th-1', createdAt: hoursAgo(2) },
    { userId: 'u-clara', thoughtId: 'th-2', createdAt: hoursAgo(9) },
    { userId: 'u-sofia', thoughtId: 'th-2', createdAt: hoursAgo(7) },
    { userId: 'u-amara', thoughtId: 'th-2', createdAt: hoursAgo(6) },
    { userId: 'u-clara', thoughtId: 'th-4', createdAt: hoursAgo(20) },
    { userId: 'u-amara', thoughtId: 'th-4', createdAt: hoursAgo(18) },
    { userId: 'u-kenji', thoughtId: 'th-5', createdAt: hoursAgo(2) },
    { userId: 'u-henrik', thoughtId: 'th-6', createdAt: hoursAgo(15) },
  ];

  const thoughtReposts: StoredThoughtRepost[] = [
    { userId: 'u-henrik', thoughtId: 'th-1', createdAt: hoursAgo(4) },
    { userId: 'u-sofia', thoughtId: 'th-2', createdAt: hoursAgo(6) },
    { userId: 'u-clara', thoughtId: 'th-4', createdAt: hoursAgo(19) },
  ];

  const thoughtBookmarks: StoredThoughtBookmark[] = [
    { userId: 'u-clara', thoughtId: 'th-2', createdAt: hoursAgo(8) },
    { userId: 'u-henrik', thoughtId: 'th-1', createdAt: hoursAgo(3) },
  ];

  const pollVotes: StoredPollVote[] = [
    { userId: 'u-clara', thoughtId: 'th-3', optionId: 'opt-1', createdAt: hoursAgo(16) },
    { userId: 'u-henrik', thoughtId: 'th-3', optionId: 'opt-2', createdAt: hoursAgo(14) },
    { userId: 'u-sofia', thoughtId: 'th-3', optionId: 'opt-1', createdAt: hoursAgo(12) },
    { userId: 'u-mateo', thoughtId: 'th-3', optionId: 'opt-3', createdAt: hoursAgo(10) },
    { userId: 'u-amara', thoughtId: 'th-3', optionId: 'opt-1', createdAt: hoursAgo(7) },
  ];

  const topicFollows: StoredTopicFollow[] = [
    { userId: 'u-clara', topic: 'daylighting', createdAt: hoursAgo(40) },
    { userId: 'u-clara', topic: 'materials', createdAt: hoursAgo(38) },
    { userId: 'u-henrik', topic: 'typography', createdAt: hoursAgo(36) },
    { userId: 'u-kenji', topic: 'optics', createdAt: hoursAgo(30) },
    { userId: 'u-mateo', topic: 'ecology', createdAt: hoursAgo(28) },
  ];

  return {
    thoughts,
    thoughtLikes,
    thoughtReposts,
    thoughtBookmarks,
    pollVotes,
    topicFollows,
  };
}

export function createAcademicSeedData() {
  const daysAgo = (days: number) =>
    new Date(Date.now() - days * 86_400_000).toISOString();

  const communities: StoredCommunity[] = [
    {
      id: 'com-arch',
      slug: 'architecture-urbanism',
      name: 'Architecture & Urbanism',
      description: 'Structural daylighting, passive thermal design, floor-plan critiques, and sustainable materials.',
      categorySlug: 'architecture',
      creatorId: 'u-clara',
      guidelines: 'Cite climate zones, material properties, or measured ratios when critiquing plans.',
      createdAt: daysAgo(60),
    },
    {
      id: 'com-optics',
      slug: 'optics-visual-studies',
      name: 'Optics & Visual Studies',
      description: 'Medium-format photography, lens physics, color theory, and documentary framing analysis.',
      categorySlug: 'photography',
      creatorId: 'u-clara',
      guidelines: 'Share exposure parameters, focal lengths, and reference plates where possible.',
      createdAt: daysAgo(52),
    },
    {
      id: 'com-design',
      slug: 'industrial-systems-design',
      name: 'Industrial & Systems Design',
      description: 'Hardware ergonomics, acoustic engineering, Swiss typographic grids, and product prototyping.',
      categorySlug: 'technology',
      creatorId: 'u-henrik',
      guidelines: 'Focus on constructive trade-offs across manufacturability, durability, and clarity.',
      createdAt: daysAgo(45),
    },
    {
      id: 'com-env',
      slug: 'ecology-landscapes',
      name: 'Ecology & Landscapes',
      description: 'Alpine ecosystems, botanical taxonomy, topography, and climate-resilient land stewardship.',
      categorySlug: 'nature',
      creatorId: 'u-mateo',
      guidelines: 'Reference geographic coordinates, elevation bands, or field observations clearly.',
      createdAt: daysAgo(38),
    },
    {
      id: 'com-strategy',
      slug: 'studio-strategy-economics',
      name: 'Studio Strategy & Economics',
      description: 'Independent publishing models, design leadership, ethical branding, and creative entrepreneurship.',
      categorySlug: 'business',
      creatorId: 'u-amara',
      guidelines: 'Support claims with concrete case examples and practical operational numbers.',
      createdAt: daysAgo(30),
    },
  ];

  const communityMembers: StoredCommunityMember[] = [
    { communityId: 'com-arch', userId: 'u-clara', joinedAt: daysAgo(60) },
    { communityId: 'com-arch', userId: 'u-kenji', joinedAt: daysAgo(55) },
    { communityId: 'com-arch', userId: 'u-henrik', joinedAt: daysAgo(40) },
    { communityId: 'com-optics', userId: 'u-clara', joinedAt: daysAgo(52) },
    { communityId: 'com-optics', userId: 'u-mateo', joinedAt: daysAgo(48) },
    { communityId: 'com-design', userId: 'u-henrik', joinedAt: daysAgo(45) },
    { communityId: 'com-design', userId: 'u-kenji', joinedAt: daysAgo(36) },
    { communityId: 'com-env', userId: 'u-mateo', joinedAt: daysAgo(38) },
    { communityId: 'com-env', userId: 'u-sofia', joinedAt: daysAgo(31) },
    { communityId: 'com-strategy', userId: 'u-amara', joinedAt: daysAgo(30) },
    { communityId: 'com-strategy', userId: 'u-henrik', joinedAt: daysAgo(24) },
  ];

  const communityPosts: StoredCommunityPost[] = [
    {
      id: 'cp-1',
      communityId: 'com-arch',
      authorId: 'u-clara',
      title: 'Reading note: Thermal mass vs. ventilated timber cladding',
      body: 'Comparing board-formed concrete interiors paired with exterior cedar rainscreens in Mediterranean climates. Afternoon heat lag increases noticeably when interior masonry exceeds **200mm** thickness.',
      attachments: [
        {
          id: 'att-cp-1',
          name: 'Courtyard Pavilion Plan',
          url: '/artwork/plate_arch_plan.svg',
          kind: 'image',
          mimeType: 'image/svg+xml',
          sizeBytes: 1200,
        },
      ],
      createdAt: daysAgo(6),
    },
    {
      id: 'cp-2',
      communityId: 'com-design',
      authorId: 'u-henrik',
      title: 'Baseline proportion worksheet for four-column monographs',
      body: 'When laying out visual essays and technical diagrams together, lock image heights to integer multiples of the body leading (`24px` line-height works cleanly at `1440px` desktop widths).',
      attachments: [
        {
          id: 'att-cp-2',
          name: 'Editorial Grid Specimen',
          url: '/artwork/plate_business.svg',
          kind: 'image',
          mimeType: 'image/svg+xml',
          sizeBytes: 1400,
        },
      ],
      createdAt: daysAgo(4),
    },
  ];

  const questions: StoredQuestion[] = [
    {
      id: 'q-1',
      title: 'How do you balance north-facing clerestory daylighting with winter heat loss in concrete residences?',
      body: 'I am reviewing a courtyard pavilion study with **board-formed concrete** load-bearing walls and high north-facing glass.\n\n- How thick should the interior slab insulation be to preserve passive solar gain?\n- Are triple-glazed aluminum-clad timber mullions worth the embodied carbon trade-off?\n\n> Goal: diffuse glare-free gallery light all day without mechanical overcompensation.',
      categorySlug: 'architecture',
      tags: ['daylighting', 'thermal mass', 'concrete', 'passive design'],
      attachments: [
        {
          id: 'att-q-1',
          name: 'Concrete & Cedar Residence Study',
          url: '/src/assets/images/vistara_architecture_1798499166330.jpg',
          kind: 'image',
          mimeType: 'image/jpeg',
          sizeBytes: 420000,
        },
      ],
      authorId: 'u-kenji',
      communityId: 'com-arch',
      acceptedAnswerId: 'a-1',
      viewsCount: 148,
      createdAt: daysAgo(5),
      updatedAt: daysAgo(2),
    },
    {
      id: 'q-2',
      title: 'Why does a 50mm f/1.4 lens show stronger focus shift than slower f/2.8 primes when stopping down?',
      body: 'While studying rangefinder optics diagrams, several field notes mention residual spherical aberration causing focal plane drift between `f/1.4` and `f/4`.\n\nWhat physical mechanism explains this shift, and how do modern aspherical elements minimize it?',
      categorySlug: 'photography',
      tags: ['optics', 'spherical aberration', 'rangefinder', 'lenses'],
      attachments: [
        {
          id: 'att-q-2',
          name: 'Aperture & Glass Study Plate',
          url: '/artwork/plate_photography.svg',
          kind: 'image',
          mimeType: 'image/svg+xml',
          sizeBytes: 1800,
        },
      ],
      authorId: 'u-mateo',
      communityId: 'com-optics',
      acceptedAnswerId: null,
      viewsCount: 112,
      createdAt: daysAgo(4),
      updatedAt: daysAgo(1),
    },
    {
      id: 'q-3',
      title: 'What modular grid ratio works best when pairing tall portrait photography with dense technical captions?',
      body: 'Our student editorial team is designing a hybrid archive featuring **3:4 photography**, architectural plans, and long-form essays.\n\nShould captions lock to the same baseline as the sidebar metadata, or float beneath each image with variable vertical spacing?',
      categorySlug: 'business',
      tags: ['editorial', 'swiss grid', 'typography', 'layout'],
      attachments: [],
      authorId: 'u-amara',
      communityId: 'com-strategy',
      acceptedAnswerId: null,
      viewsCount: 89,
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
  ];

  const answers: StoredAnswer[] = [
    {
      id: 'a-1',
      questionId: 'q-1',
      authorId: 'u-clara',
      body: 'Decouple the structural concrete visually from the outer thermal envelope:\n\n1. Use **thermally broken slab edges** with at least `120–150mm` mineral wool or rigid cellular glass beneath the slab.\n2. Keep north clerestory glazing height to roughly `22–28%` of wall area with triple glazing (`U <= 0.8 W/m²K`).\n3. Pair with deep horizontal reveals on south and west elevations so summer sun never overheats the mass.',
      attachments: [],
      isAccepted: true,
      createdAt: daysAgo(4),
      updatedAt: daysAgo(4),
    },
    {
      id: 'a-2',
      questionId: 'q-1',
      authorId: 'u-henrik',
      body: 'Consider exterior operable **cedar brise-soleil** shutters on any east/west return glazing. In practice, preventing summer solar gain before it strikes the glass reduces cooling load far more than upgrading glazing coatings alone.',
      attachments: [],
      isAccepted: false,
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: 'a-3',
      questionId: 'q-2',
      authorId: 'u-clara',
      body: 'Fast double-Gauss 50mm formulas compromise spherical aberration at wide apertures to keep contrast pleasing. Rays entering near the **outer rim** of the lens converge slightly closer to the sensor than paraxial (central) rays.\n\nWhen you stop down to `f/2.8` or `f/4`, the aperture blades block those outer marginal rays — shifting the average point of sharpest focus backward. Adding an aspherical surface bends outer rays onto the same plane.',
      attachments: [],
      isAccepted: false,
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
    {
      id: 'a-4',
      questionId: 'q-3',
      authorId: 'u-henrik',
      body: 'Use a **12-column grid with consistent gutters** and place short unboxed titles immediately beneath images (`10px` gap). Reserve strict horizontal baseline locking for the essay and Q&A columns so the masonry discovery view stays fluid while analytical reading stays calm.',
      attachments: [],
      isAccepted: false,
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
  ];

  const threadComments: StoredThreadComment[] = [
    {
      id: 'tc-1',
      parentType: 'answer',
      parentId: 'a-1',
      questionId: 'q-1',
      authorId: 'u-kenji',
      body: 'Thank you — specifying cellular glass at the perimeter edge solves the cold-bridge detail I was worried about.',
      createdAt: daysAgo(3),
    },
    {
      id: 'tc-2',
      parentType: 'question',
      parentId: 'q-2',
      questionId: 'q-2',
      authorId: 'u-henrik',
      body: 'Worth noting that live-view sensors show this clearly when previewing at working aperture instead of wide open.',
      createdAt: daysAgo(2),
    },
  ];

  const votes: StoredVote[] = [
    { userId: 'u-kenji', targetType: 'answer', targetId: 'a-1', value: 1, createdAt: daysAgo(3) },
    { userId: 'u-henrik', targetType: 'answer', targetId: 'a-1', value: 1, createdAt: daysAgo(3) },
    { userId: 'u-amara', targetType: 'answer', targetId: 'a-1', value: 1, createdAt: daysAgo(2) },
    { userId: 'u-clara', targetType: 'answer', targetId: 'a-2', value: 1, createdAt: daysAgo(2) },
    { userId: 'u-mateo', targetType: 'answer', targetId: 'a-3', value: 1, createdAt: daysAgo(2) },
    { userId: 'u-sofia', targetType: 'answer', targetId: 'a-3', value: 1, createdAt: daysAgo(1) },
    { userId: 'u-clara', targetType: 'question', targetId: 'q-1', value: 1, createdAt: daysAgo(4) },
    { userId: 'u-sofia', targetType: 'question', targetId: 'q-1', value: 1, createdAt: daysAgo(3) },
    { userId: 'u-henrik', targetType: 'question', targetId: 'q-2', value: 1, createdAt: daysAgo(3) },
    { userId: 'u-kenji', targetType: 'brainstorm_idea', targetId: 'bi-1', value: 1, createdAt: daysAgo(2) },
    { userId: 'u-clara', targetType: 'brainstorm_idea', targetId: 'bi-1', value: 1, createdAt: daysAgo(1) },
    { userId: 'u-mateo', targetType: 'brainstorm_idea', targetId: 'bi-2', value: 1, createdAt: daysAgo(1) },
  ];

  const brainstormSessions: StoredBrainstormSession[] = [
    {
      id: 'bs-1',
      title: 'Designing low-waste community study libraries inside compact urban footprints',
      prompt: 'How can a 180 m² neighborhood building serve silent solo study, small-group collaboration, and visual archiving without expensive movable partitions or excessive acoustic echo?',
      categorySlug: 'architecture',
      tags: ['urbanism', 'libraries', 'acoustics', 'adaptive reuse'],
      communityId: 'com-arch',
      authorId: 'u-clara',
      status: 'open',
      createdAt: daysAgo(4),
      updatedAt: daysAgo(1),
    },
    {
      id: 'bs-2',
      title: 'Open visual curriculum: Teaching optical physics through everyday photography',
      prompt: 'Brainstorm hands-on visual experiments students can run using ordinary camera phones, window light, and paper cutouts to grasp diffraction, focal length, and color temperature.',
      categorySlug: 'photography',
      tags: ['education', 'optics', 'curriculum', 'experiments'],
      communityId: 'com-optics',
      authorId: 'u-mateo',
      status: 'open',
      createdAt: daysAgo(3),
      updatedAt: daysAgo(1),
    },
  ];

  const brainstormIdeas: StoredBrainstormIdea[] = [
    {
      id: 'bi-1',
      sessionId: 'bs-1',
      authorId: 'u-kenji',
      approach: 'proposal',
      title: 'Acoustic zoning through stepped timber shelving',
      body: 'Use floor-to-ceiling perforated oak bookcases filled with varied paperbacks as natural Helmholtz absorbers separating silent desks from group tables—no drywall doors required.',
      createdAt: daysAgo(3),
    },
    {
      id: 'bi-2',
      sessionId: 'bs-1',
      authorId: 'u-henrik',
      approach: 'evidence',
      title: 'Daylight rhythm guides quiet vs. active zones',
      body: 'Place collaborative benches along the street-facing glass edge where ambient hum is expected, and tuck solo carrels deeper beneath a diffused north skylight.',
      createdAt: daysAgo(2),
    },
    {
      id: 'bi-3',
      sessionId: 'bs-1',
      authorId: 'u-sofia',
      approach: 'critique',
      title: 'Watch book accessibility at upper acoustic shelves',
      body: 'Tall bookshelves dampen reverberation effectively, yet upper tiers should display archived reference prints or fabric-wrapped acoustic panels so visitors never need ladders.',
      createdAt: daysAgo(2),
    },
    {
      id: 'bi-4',
      sessionId: 'bs-2',
      authorId: 'u-clara',
      approach: 'proposal',
      title: 'Pinhole aperture card sequence',
      body: 'Have students pierce three black cardstock circles (`0.5mm`, `2mm`, `5mm`) over a lens hood to photograph identical window blinds and measure sharpness vs. shutter speed trade-offs.',
      createdAt: daysAgo(2),
    },
  ];

  const brainstormReplies: StoredBrainstormReply[] = [
    {
      id: 'br-1',
      ideaId: 'bi-1',
      sessionId: 'bs-1',
      authorId: 'u-clara',
      body: 'Pairing staggered bookshelf depths (200mm and 320mm) would also diffuse mid-frequency speech cleanly.',
      createdAt: daysAgo(2),
    },
  ];

  return {
    communities,
    communityMembers,
    communityPosts,
    questions,
    answers,
    threadComments,
    votes,
    brainstormSessions,
    brainstormIdeas,
    brainstormReplies,
  };
}

export function createSeedState(): DatabaseState {
  const daysAgo = (days: number) =>
    new Date(Date.now() - days * 86_400_000).toISOString();

  const categories: StoredCategory[] = [
    { id: 'cat-fashion', slug: 'fashion', name: 'Fashion & Clothing', description: 'Tailoring, silhouettes, textiles, and editorial wardrobes.' },
    { id: 'cat-architecture', slug: 'architecture', name: 'Architecture', description: 'Contemporary residences, concrete forms, light, and spatial proportion.' },
    { id: 'cat-nature', slug: 'nature', name: 'Nature & Landscapes', description: 'Mountains, coastlines, botanical studies, and quiet terrain.' },
    { id: 'cat-photography', slug: 'photography', name: 'Photography', description: 'Medium-format film, optics, monochrome portraits, and light.' },
    { id: 'cat-technology', slug: 'technology', name: 'Technology', description: 'Industrial hardware, acoustic instruments, and thoughtful tools.' },
    { id: 'cat-cars', slug: 'cars', name: 'Cars & Automobiles', description: 'Classic grand tourers, coachbuilding, and automotive design.' },
    { id: 'cat-art', slug: 'art', name: 'Art & Illustrations', description: 'Minimalist prints, sculptural geometry, and works on paper.' },
    { id: 'cat-lifestyle', slug: 'lifestyle', name: 'Lifestyle', description: 'Daily rituals, tactile objects, and serene living rhythms.' },
    { id: 'cat-interior', slug: 'interior', name: 'Interior Design', description: 'Natural oak, travertine, plaster walls, and calm rooms.' },
    { id: 'cat-travel', slug: 'travel', name: 'Travel', description: 'Architectural escapes, alpine trails, and coastal journeys.' },
    { id: 'cat-food', slug: 'food', name: 'Food', description: 'Seasonal baking, espresso craft, ceramics, and slow tables.' },
    { id: 'cat-business', slug: 'business', name: 'Business & Entrepreneurship', description: 'Editorial brand systems, studio identity, and design grids.' },
  ];

  const users: StoredUser[] = [
    {
      id: 'u-clara',
      email: 'clara@vistara.gallery',
      username: 'clara.lindholm',
      displayName: 'Clara Lindholm',
      bio: 'Architectural photographer and curator focused on limestone, cedar, and natural morning light across Europe.',
      avatarUrl: null,
      passwordHash: generateUnusablePasswordHash(),
      role: 'user',
      suspended: false,
      reputation: 145,
      academicInterests: ['Architecture', 'Daylighting', 'Medium-Format Optics'],
      createdAt: daysAgo(120),
    },
    {
      id: 'u-amara',
      email: 'amara@vistara.gallery',
      username: 'amara.osei',
      displayName: 'Amara Osei',
      bio: 'Editorial stylist documenting quiet tailoring, unbleached linen, and sculptural silhouettes.',
      avatarUrl: null,
      passwordHash: generateUnusablePasswordHash(),
      role: 'user',
      suspended: false,
      reputation: 70,
      academicInterests: ['Textile Science', 'Editorial Typography', 'Brand Strategy'],
      createdAt: daysAgo(110),
    },
    {
      id: 'u-kenji',
      email: 'kenji@vistara.gallery',
      username: 'kenji.takahashi',
      displayName: 'Kenji Takahashi',
      bio: 'Interior designer exploring the dialogue between Japanese craft and Nordic restraint.',
      avatarUrl: null,
      passwordHash: generateUnusablePasswordHash(),
      role: 'user',
      suspended: false,
      reputation: 95,
      academicInterests: ['Acoustic Interiors', 'Spatial Planning', 'Sustainable Timber'],
      createdAt: daysAgo(98),
    },
    {
      id: 'u-mateo',
      email: 'mateo@vistara.gallery',
      username: 'mateo.vega',
      displayName: 'Mateo Vega',
      bio: 'Landscape photographer and cartographer chasing high-altitude dawn light.',
      avatarUrl: null,
      passwordHash: generateUnusablePasswordHash(),
      role: 'user',
      suspended: false,
      reputation: 85,
      academicInterests: ['Alpine Ecology', 'Cartography', 'Optical Physics'],
      createdAt: daysAgo(86),
    },
    {
      id: 'u-sofia',
      email: 'sofia@vistara.gallery',
      username: 'sofia.rossi',
      displayName: 'Sofia Rossi',
      bio: 'Culinary stylist, ceramicist, and collector of seasonal morning rituals in Milan.',
      avatarUrl: null,
      passwordHash: generateUnusablePasswordHash(),
      role: 'user',
      suspended: false,
      reputation: 60,
      academicInterests: ['Food Systems', 'Ceramics', 'Slow Living'],
      createdAt: daysAgo(72),
    },
    {
      id: 'u-henrik',
      email: 'henrik@vistara.gallery',
      username: 'henrik.dahl',
      displayName: 'Henrik Dahl',
      bio: 'Industrial designer studying classic grand tourers, analog instruments, and Swiss grid systems.',
      avatarUrl: null,
      passwordHash: generateUnusablePasswordHash(),
      role: 'user',
      suspended: false,
      reputation: 110,
      academicInterests: ['Industrial Design', 'Acoustics', 'Swiss Grids'],
      createdAt: daysAgo(64),
    },
  ];

  const pins: StoredPin[] = [
    {
      id: 'p-1',
      title: 'Concrete & Cedar Residence at Dawn',
      description: 'Board-formed concrete planes meet warm vertical cedar cladding, framed by olive trees along a sun-drenched limestone approach.',
      imageUrl: '/src/assets/images/vistara_architecture_1798499166330.jpg',
      aspectRatio: '3/4',
      categorySlug: 'architecture',
      tags: ['brutalism', 'concrete', 'cedar', 'courtyard', 'minimalist'],
      visibility: 'public',
      uploaderId: 'u-clara',
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
    {
      id: 'p-2',
      title: 'Ivory Raw Linen Coat in Travertine Atrium',
      description: 'Relaxed double-breasted linen tailoring layered over charcoal merino knitwear beneath arched stone colonnades.',
      imageUrl: '/src/assets/images/vistara_fashion_1798499167784.jpg',
      aspectRatio: '2/3',
      categorySlug: 'fashion',
      tags: ['linen', 'tailoring', 'editorial', 'monochrome', 'wardrobe'],
      visibility: 'public',
      uploaderId: 'u-amara',
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: 'p-3',
      title: 'Travertine & Low Oak Living Sanctuary',
      description: 'Soft afternoon light filtered through sheer linen drapery onto hand-troweled plaster walls and sculptural stone furniture.',
      imageUrl: '/src/assets/images/vistara_interior_1798499167407.jpg',
      aspectRatio: '4/3',
      categorySlug: 'interior',
      tags: ['japandi', 'travertine', 'oak', 'living room', 'calm'],
      visibility: 'public',
      uploaderId: 'u-kenji',
      createdAt: daysAgo(4),
      updatedAt: daysAgo(4),
    },
    {
      id: 'p-4',
      title: 'Dolomites Alpine Ridge Above Low Clouds',
      description: 'First light brushing jagged limestone spires while valley mist drifts silently over evergreen slopes.',
      imageUrl: '/src/assets/images/vistara_nature_1798499168463.jpg',
      aspectRatio: '3/4',
      categorySlug: 'nature',
      tags: ['dolomites', 'mountains', 'dawn', 'hiking', 'landscape'],
      visibility: 'public',
      uploaderId: 'u-mateo',
      createdAt: daysAgo(5),
      updatedAt: daysAgo(5),
    },
    {
      id: 'p-5',
      title: 'Stoneware Espresso & Honey Fig Tart',
      description: 'Flaky pastry topped with roasted black figs, wild thyme, and toasted pistachios beside a speckled ceramic cup.',
      imageUrl: '/src/assets/images/vistara_food_1798499168312.jpg',
      aspectRatio: '1/1',
      categorySlug: 'food',
      tags: ['espresso', 'ceramics', 'fig tart', 'breakfast', 'limestone'],
      visibility: 'public',
      uploaderId: 'u-sofia',
      createdAt: daysAgo(6),
      updatedAt: daysAgo(6),
    },
    {
      id: 'p-6',
      title: 'Silver Grand Tourer Along the Coastal Pass',
      description: 'Sculpted mid-century coupe resting above a slate ocean horizon at blue hour after light coastal rain.',
      imageUrl: '/src/assets/images/vistara_automobile_1798499169245.jpg',
      aspectRatio: '16/9',
      categorySlug: 'cars',
      tags: ['classic car', 'grand tourer', 'coastal', 'silver', 'automotive'],
      visibility: 'public',
      uploaderId: 'u-henrik',
      createdAt: daysAgo(7),
      updatedAt: daysAgo(7),
    },
    {
      id: 'p-7',
      title: 'Aperture & Glass — 50mm Rangefinder Study',
      description: 'Technical optical study mapping iris blades, focus scale, and light falloff across classic fast prime lenses.',
      imageUrl: '/artwork/plate_photography.svg',
      aspectRatio: '3/4',
      categorySlug: 'photography',
      tags: ['optics', 'lens', 'rangefinder', 'analog', 'diagram'],
      visibility: 'public',
      uploaderId: 'u-clara',
      createdAt: daysAgo(9),
      updatedAt: daysAgo(9),
    },
    {
      id: 'p-8',
      title: 'Field Instrument — Orthographic Hardware Study',
      description: 'Compact anodized aluminum synthesizer concept balancing tactile rotary encoders with minimal visual noise.',
      imageUrl: '/artwork/plate_technology.svg',
      aspectRatio: '4/3',
      categorySlug: 'technology',
      tags: ['hardware', 'synthesizer', 'industrial design', 'minimal', 'audio'],
      visibility: 'public',
      uploaderId: 'u-henrik',
      createdAt: daysAgo(10),
      updatedAt: daysAgo(10),
    },
    {
      id: 'p-9',
      title: 'Quiet Geometry — Arch & Mass Monograph',
      description: 'Balanced composition of deep forest green, raw bone paper, and charcoal arcs inspired by mid-century gallery posters.',
      imageUrl: '/artwork/plate_art.svg',
      aspectRatio: '2/3',
      categorySlug: 'art',
      tags: ['bauhaus', 'poster', 'print', 'geometry', 'emerald'],
      visibility: 'public',
      uploaderId: 'u-amara',
      createdAt: daysAgo(11),
      updatedAt: daysAgo(11),
    },
    {
      id: 'p-10',
      title: 'Kyoto Ridge Trail Topographic Study',
      description: 'Contour map tracing the early morning ridge walk overlooking the cedar valleys northeast of central Kyoto.',
      imageUrl: '/artwork/plate_travel.svg',
      aspectRatio: '3/4',
      categorySlug: 'travel',
      tags: ['kyoto', 'map', 'topography', 'japan', 'trail'],
      visibility: 'public',
      uploaderId: 'u-mateo',
      createdAt: daysAgo(12),
      updatedAt: daysAgo(12),
    },
    {
      id: 'p-11',
      title: 'Morning Rituals — Notebook & Matcha',
      description: 'Quiet desk vignette pairing a cloth-bound journal with glazed stoneware matcha before the studio day begins.',
      imageUrl: '/artwork/plate_lifestyle.svg',
      aspectRatio: '1/1',
      categorySlug: 'lifestyle',
      tags: ['ritual', 'matcha', 'journal', 'slow living', 'desk'],
      visibility: 'public',
      uploaderId: 'u-sofia',
      createdAt: daysAgo(14),
      updatedAt: daysAgo(14),
    },
    {
      id: 'p-12',
      title: 'Modular Editorial Brand Grid System',
      description: 'Four-column Swiss typographic matrix designed for independent publishing houses and modern creative studios.',
      imageUrl: '/artwork/plate_business.svg',
      aspectRatio: '4/3',
      categorySlug: 'business',
      tags: ['branding', 'typography', 'grid', 'identity', 'studio'],
      visibility: 'public',
      uploaderId: 'u-henrik',
      createdAt: daysAgo(15),
      updatedAt: daysAgo(15),
    },
    {
      id: 'p-13',
      title: 'Courtyard Pavilion Floor Plan 1:100',
      description: 'Spatial organization centering all primary living quarters around a sheltered north garden reflecting basin.',
      imageUrl: '/artwork/plate_arch_plan.svg',
      aspectRatio: '4/3',
      categorySlug: 'architecture',
      tags: ['floor plan', 'pavilion', 'garden', 'blueprint', 'spatial'],
      visibility: 'public',
      uploaderId: 'u-kenji',
      createdAt: daysAgo(17),
      updatedAt: daysAgo(17),
    },
    {
      id: 'p-14',
      title: 'Atelier Pattern No. 08 — Overcoat Drape',
      description: 'Flat pattern silhouette study exploring dropped shoulders and clean vertical seams in heavyweight unbleached linen.',
      imageUrl: '/artwork/plate_fashion_drape.svg',
      aspectRatio: '3/4',
      categorySlug: 'fashion',
      tags: ['pattern', 'atelier', 'silhouette', 'coat', 'craft'],
      visibility: 'public',
      uploaderId: 'u-amara',
      createdAt: daysAgo(18),
      updatedAt: daysAgo(18),
    },
    {
      id: 'p-15',
      title: 'Dryopteris filix-mas — Herbarium Plate 04',
      description: 'Pressed alpine fern study illustrating symmetrical frond geometry on archival cotton rag paper.',
      imageUrl: '/artwork/plate_nature_botanical.svg',
      aspectRatio: '2/3',
      categorySlug: 'nature',
      tags: ['botanical', 'fern', 'herbarium', 'print', 'forest'],
      visibility: 'public',
      uploaderId: 'u-mateo',
      createdAt: daysAgo(20),
      updatedAt: daysAgo(20),
    },
    {
      id: 'p-16',
      title: 'Acoustic Resonance — 440 Hz Concentric Study',
      description: 'Dark-ground harmonic plotter graphic exploring radial symmetry and standing wave interference patterns.',
      imageUrl: '/artwork/plate_tech_type.svg',
      aspectRatio: '1/1',
      categorySlug: 'technology',
      tags: ['acoustics', 'sound', 'dark mode', 'minimal', 'diagram'],
      visibility: 'public',
      uploaderId: 'u-henrik',
      createdAt: daysAgo(22),
      updatedAt: daysAgo(22),
    },
    {
      id: 'p-17',
      title: 'Autumn Harvest Table Composition',
      description: 'Still-life study of hand-blown glass carafe, olive sprig, and dark stoneware bowl resting on pale oak.',
      imageUrl: '/artwork/plate_food_menu.svg',
      aspectRatio: '3/4',
      categorySlug: 'food',
      tags: ['still life', 'carafe', 'olive', 'autumn', 'tableware'],
      visibility: 'public',
      uploaderId: 'u-sofia',
      createdAt: daysAgo(24),
      updatedAt: daysAgo(24),
    },
    {
      id: 'p-18',
      title: 'Amalfi Horizon — Tyrrhenian Dusk Study',
      description: 'Layered coastal silhouettes transitioning from pale limestone haze to deep twilight evergreen waters.',
      imageUrl: '/artwork/plate_travel_coast.svg',
      aspectRatio: '16/9',
      categorySlug: 'travel',
      tags: ['amalfi', 'italy', 'coast', 'dusk', 'horizon'],
      visibility: 'public',
      uploaderId: 'u-clara',
      createdAt: daysAgo(25),
      updatedAt: daysAgo(25),
    },
  ];

  const likes: StoredLike[] = [
    { userId: 'u-kenji', pinId: 'p-1', createdAt: daysAgo(1) },
    { userId: 'u-amara', pinId: 'p-1', createdAt: daysAgo(1) },
    { userId: 'u-mateo', pinId: 'p-1', createdAt: daysAgo(2) },
    { userId: 'u-henrik', pinId: 'p-1', createdAt: daysAgo(1) },
    { userId: 'u-clara', pinId: 'p-2', createdAt: daysAgo(2) },
    { userId: 'u-sofia', pinId: 'p-2', createdAt: daysAgo(2) },
    { userId: 'u-kenji', pinId: 'p-2', createdAt: daysAgo(1) },
    { userId: 'u-clara', pinId: 'p-3', createdAt: daysAgo(3) },
    { userId: 'u-sofia', pinId: 'p-3', createdAt: daysAgo(2) },
    { userId: 'u-amara', pinId: 'p-3', createdAt: daysAgo(3) },
    { userId: 'u-henrik', pinId: 'p-3', createdAt: daysAgo(2) },
    { userId: 'u-clara', pinId: 'p-4', createdAt: daysAgo(4) },
    { userId: 'u-kenji', pinId: 'p-4', createdAt: daysAgo(3) },
    { userId: 'u-sofia', pinId: 'p-4', createdAt: daysAgo(3) },
    { userId: 'u-amara', pinId: 'p-5', createdAt: daysAgo(4) },
    { userId: 'u-kenji', pinId: 'p-5', createdAt: daysAgo(4) },
    { userId: 'u-mateo', pinId: 'p-6', createdAt: daysAgo(5) },
    { userId: 'u-clara', pinId: 'p-6', createdAt: daysAgo(5) },
    { userId: 'u-kenji', pinId: 'p-7', createdAt: daysAgo(6) },
    { userId: 'u-sofia', pinId: 'p-9', createdAt: daysAgo(7) },
    { userId: 'u-clara', pinId: 'p-10', createdAt: daysAgo(7) },
    { userId: 'u-amara', pinId: 'p-12', createdAt: daysAgo(8) },
    { userId: 'u-mateo', pinId: 'p-13', createdAt: daysAgo(9) },
    { userId: 'u-sofia', pinId: 'p-18', createdAt: daysAgo(10) },
  ];

  const comments: StoredComment[] = [
    {
      id: 'c-1',
      pinId: 'p-1',
      userId: 'u-kenji',
      body: 'The shadow line across the limestone courtyard balances the cedar warmth beautifully.',
      createdAt: daysAgo(1),
    },
    {
      id: 'c-2',
      pinId: 'p-1',
      userId: 'u-henrik',
      body: 'Remarkable proportion on the cantilevered concrete overhang.',
      createdAt: daysAgo(1),
    },
    {
      id: 'c-3',
      pinId: 'p-2',
      userId: 'u-clara',
      body: 'Love the texture contrast between raw linen and honed travertine.',
      createdAt: daysAgo(2),
    },
    {
      id: 'c-4',
      pinId: 'p-3',
      userId: 'u-sofia',
      body: 'Adding this straight to my Dream House board — the plaster walls are perfection.',
      createdAt: daysAgo(2),
    },
    {
      id: 'c-5',
      pinId: 'p-4',
      userId: 'u-amara',
      body: 'The calm tonal shift between the gold horizon and deep pine valley feels timeless.',
      createdAt: daysAgo(3),
    },
    {
      id: 'c-6',
      pinId: 'p-6',
      userId: 'u-clara',
      body: 'Blue hour reflection along the door crease is spot on.',
      createdAt: daysAgo(4),
    },
  ];

  const boards: StoredBoard[] = [
    {
      id: 'b-1',
      ownerId: 'u-clara',
      name: 'Dream House',
      description: 'Concrete facades, quiet courtyards, and sun-lit oak interiors.',
      isPublic: true,
      pinIds: ['p-1', 'p-3', 'p-13'],
      savedItems: [
        { type: 'question', itemId: 'q-1', addedAt: daysAgo(2) },
        { type: 'brainstorm', itemId: 'bs-1', addedAt: daysAgo(1) },
      ],
      createdAt: daysAgo(40),
      updatedAt: daysAgo(2),
    },
    {
      id: 'b-2',
      ownerId: 'u-amara',
      name: 'Fashion Inspiration',
      description: 'Natural fabrics, sculpted outerwear, and understated tailoring.',
      isPublic: true,
      pinIds: ['p-2', 'p-14', 'p-9'],
      createdAt: daysAgo(35),
      updatedAt: daysAgo(3),
    },
    {
      id: 'b-3',
      ownerId: 'u-clara',
      name: 'Photography Ideas',
      description: 'Optics, quiet landscapes, and atmospheric natural light references.',
      isPublic: true,
      pinIds: ['p-7', 'p-4', 'p-6'],
      savedItems: [{ type: 'question', itemId: 'q-2', addedAt: daysAgo(2) }],
      createdAt: daysAgo(30),
      updatedAt: daysAgo(5),
    },
    {
      id: 'b-4',
      ownerId: 'u-henrik',
      name: 'Business Inspiration',
      description: 'Editorial identity systems, industrial hardware, and grid studies.',
      isPublic: true,
      pinIds: ['p-12', 'p-8', 'p-16'],
      createdAt: daysAgo(25),
      updatedAt: daysAgo(6),
    },
    {
      id: 'b-5',
      ownerId: 'u-mateo',
      name: 'Travel Destinations',
      description: 'Mountain ridges, coastal roads, and quiet walking paths.',
      isPublic: true,
      pinIds: ['p-4', 'p-10', 'p-18'],
      createdAt: daysAgo(20),
      updatedAt: daysAgo(4),
    },
  ];

  const follows: StoredFollow[] = [
    { followerId: 'u-kenji', followingId: 'u-clara', createdAt: daysAgo(30) },
    { followerId: 'u-amara', followingId: 'u-clara', createdAt: daysAgo(28) },
    { followerId: 'u-mateo', followingId: 'u-clara', createdAt: daysAgo(25) },
    { followerId: 'u-clara', followingId: 'u-kenji', createdAt: daysAgo(20) },
    { followerId: 'u-sofia', followingId: 'u-amara', createdAt: daysAgo(18) },
    { followerId: 'u-henrik', followingId: 'u-kenji', createdAt: daysAgo(14) },
    { followerId: 'u-clara', followingId: 'u-mateo', createdAt: daysAgo(10) },
  ];

  return {
    adminPasscodeHash: null,
    users,
    sessions: [],
    passwordResets: [],
    categories,
    pins,
    likes,
    comments,
    boards,
    follows,
    notifications: [],
    reports: [],
    ...createAcademicSeedData(),
    ...createThoughtsSeedData(),
  };
}
