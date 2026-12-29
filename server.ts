import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import {
  acceptAnswer,
  addBrainstormIdea,
  addBrainstormReply,
  addComment,
  addGroupMember,
  addThreadComment,
  castVote,
  claimOrUnlockAdmin,
  confirmPasswordReset,
  createAnswer,
  createBoard,
  createBrainstormSession,
  createCategory,
  createCommunity,
  createCommunityAnnouncement,
  createCommunityPoll,
  createCommunityPost,
  createGroupChat,
  createPin,
  createQuestion,
  createThinkspacePoll,
  createThought,
  deleteBoard,
  deleteBrainstormSession,
  deleteCategory,
  deleteComment,
  deleteCommunityPost,
  deletePin,
  deleteQuestion,
  deleteThought,
  getAdminStats,
  getAdminStatus,
  getBoardDetail,
  getBrainstormDetail,
  getCommunityDetail,
  getConversationMessages,
  getFollowedTopics,
  getGamesLeaderboard,
  getGroupChatById,
  getGroupMessages,
  getHomeFeed,
  getMessageById,
  getPinDetail,
  getPublicProfile,
  getQuestionDetail,
  getRecommendedUsers,
  getThoughtThread,
  getTrendingTopics,
  getUserBySessionToken,
  inviteToThinkspace,
  isDocumentFilename,
  listAllPinsForAdmin,
  listAllPublicBoards,
  listAllUsersForAdmin,
  listBoardsForUser,
  listBrainstormSessions,
  listCategories,
  listCommunities,
  listConversations,
  listGameHistory,
  listGroupChats,
  listNotifications,
  listPins,
  listQuestions,
  listReportsForAdmin,
  listThoughts,
  listUsersDirectory,
  loginUser,
  markNotificationsRead,
  recordGameFinished,
  registerUser,
  reportContent,
  reportPin,
  requestPasswordReset,
  resolveReportByAdmin,
  resolveSafeUploadPath,
  revokeSession,
  saveUploadedAttachmentDataUrl,
  saveUploadedAudioDataUrl,
  saveUploadedImageDataUrl,
  searchMessages,
  sendDirectMessage,
  sendGroupMessage,
  toggleCommunityMembership,
  toggleFollow,
  toggleItemInBoard,
  toggleLike,
  toggleMessageReaction,
  togglePinInBoard,
  togglePinThinkspaceFinding,
  toggleThoughtBookmark,
  toggleThoughtLike,
  toggleThoughtRepost,
  toggleTopicFollow,
  toPublicUser,
  unifiedSearch,
  updateBoard,
  updateBrainstormStatus,
  updateCategory,
  updatePin,
  updateProfile,
  updateUserByAdmin,
  voteCommunityPoll,
  voteOnPoll,
  voteThinkspacePoll,
} from './server/store.ts';
import { isAiConfigured, runMindraAi, type MindraAiMode } from './server/ai.ts';
import {
  attachRealtimeServer,
  emitToRoom,
  emitToUser,
  emitToUsers,
  getOnlineUserIds,
} from './server/realtime.ts';
import {
  checkDictionaryWord,
  configureGamesHooks,
  createGameRoom,
  getGameRoom,
  joinGameRoom,
  listActiveRooms,
  resignGameRoom,
  serializeRoomForViewer,
  startGameRoomEarly,
  submitGameMove,
} from './server/games.ts';
import type { BrainstormApproach, GameType, StoredAttachment, StoredGameInvite, StoredUser } from './server/seed.ts';

interface AuthRequest extends Request {
  user?: StoredUser | null;
  sessionToken?: string | null;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '14mb' }));

configureGamesHooks({
  onRecordFinished: (record) => {
    recordGameFinished({
      roomId: record.roomId,
      gameType: record.gameType,
      mode: record.mode,
      playerIds: record.playerIds,
      winnerId: record.winnerId,
      movesCount: record.movesCount,
      summary: record.summary,
    });
  },
  onRoomUpdated: (room) => {
    for (const p of room.players) {
      if (!p.isAi) {
        emitToUser(p.id, 'game:state', { room: serializeRoomForViewer(room, p.id) });
      }
    }
    emitToRoom(`game:${room.id}`, 'game:updated', { roomId: room.id, status: room.status, turnUserId: room.turnUserId });
  },
});

app.use((req: AuthRequest, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token) {
      req.sessionToken = token;
      req.user = getUserBySessionToken(token);
    }
  }
  next();
});

function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access is required.' });
    return;
  }
  next();
}

function handleError(res: Response, err: unknown, status = 400) {
  const message = err instanceof Error ? err.message : 'Something went wrong.';
  res.status(status).json({ error: message });
}

/* ---------- Safe Uploaded Media & Document Delivery ---------- */
app.get('/api/uploads/:filename', (req: Request, res: Response) => {
  const filename = String(req.params.filename || '');
  const safePath = resolveSafeUploadPath(filename);
  if (!safePath) {
    res.status(404).end();
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  if (isDocumentFilename(filename)) {
    res.setHeader('Content-Disposition', `attachment; filename="${path.basename(safePath)}"`);
  }
  res.sendFile(safePath);
});

/* ---------- Auth Routes ---------- */
app.get('/api/auth/me', (req: AuthRequest, res: Response) => {
  if (!req.user) {
    res.json({ user: null });
    return;
  }
  res.json({ user: toPublicUser(req.user, req.user.id) });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  try {
    const result = registerUser({
      email: String(req.body?.email || ''),
      password: String(req.body?.password || ''),
      username: String(req.body?.username || ''),
      displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
    });
    res.status(201).json(result);
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  try {
    const result = loginUser(String(req.body?.email || ''), String(req.body?.password || ''));
    res.json(result);
  } catch (err) {
    handleError(res, err, 401);
  }
});

app.post('/api/auth/logout', (req: AuthRequest, res: Response) => {
  if (req.sessionToken) revokeSession(req.sessionToken);
  res.json({ ok: true });
});

app.post('/api/auth/reset/request', (req: Request, res: Response) => {
  try {
    res.json(requestPasswordReset(String(req.body?.email || '')));
  } catch (err) {
    handleError(res, err, 404);
  }
});

app.post('/api/auth/reset/confirm', (req: Request, res: Response) => {
  try {
    res.json(
      confirmPasswordReset(
        String(req.body?.email || ''),
        String(req.body?.code || ''),
        String(req.body?.newPassword || '')
      )
    );
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.patch('/api/profile', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const rawTheme = req.body?.themePreference;
    if (rawTheme !== undefined && rawTheme !== 'light' && rawTheme !== 'dark') {
      res.status(400).json({ error: 'Theme preference must be "light" or "dark".' });
      return;
    }
    const updated = updateProfile(req.user!.id, {
      displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
      username: typeof req.body?.username === 'string' ? req.body.username : undefined,
      bio: typeof req.body?.bio === 'string' ? req.body.bio : undefined,
      academicInterests: Array.isArray(req.body?.academicInterests)
        ? req.body.academicInterests
        : undefined,
      avatarUrl:
        req.body?.avatarUrl === null
          ? null
          : typeof req.body?.avatarUrl === 'string'
            ? req.body.avatarUrl
            : undefined,
      themePreference: rawTheme === 'light' || rawTheme === 'dark' ? rawTheme : undefined,
    });
    res.json({ user: updated });
  } catch (err) {
    handleError(res, err, 400);
  }
});

/* ---------- Uploads (Images & Study Attachments) ---------- */
app.post('/api/upload', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const url = saveUploadedImageDataUrl(String(req.body?.dataUrl || ''));
    res.status(201).json({ url });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/upload-attachment', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const attachment = saveUploadedAttachmentDataUrl(
      String(req.body?.dataUrl || ''),
      String(req.body?.name || 'attachment')
    );
    res.status(201).json({ attachment });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/upload-audio', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const audio = saveUploadedAudioDataUrl(
      String(req.body?.dataUrl || ''),
      req.body?.durationSec
    );
    res.status(201).json(audio);
  } catch (err) {
    handleError(res, err, 400);
  }
});

/* ---------- Presence & Optional Mindra AI ---------- */
app.get('/api/presence', (_req: Request, res: Response) => {
  res.json({ onlineUserIds: getOnlineUserIds() });
});

app.get('/api/ai/status', (_req: Request, res: Response) => {
  res.json({ configured: isAiConfigured() });
});

app.post('/api/ai/assist', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const allowedModes = new Set<MindraAiMode>([
      'explain',
      'breakdown',
      'summarize',
      'ideate',
      'challenge',
      'translate',
      'technical',
      'chat',
    ]);
    const rawMode = String(req.body?.mode || 'chat') as MindraAiMode;
    const mode: MindraAiMode = allowedModes.has(rawMode) ? rawMode : 'chat';
    const prompt = String(req.body?.prompt || '').trim();
    const context = typeof req.body?.context === 'string' ? req.body.context : undefined;
    const targetLanguage =
      typeof req.body?.targetLanguage === 'string' ? req.body.targetLanguage : undefined;
    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .filter(
            (h: unknown): h is { role: 'user' | 'assistant'; text: string } =>
              Boolean(
                h &&
                  typeof h === 'object' &&
                  ((h as { role?: unknown }).role === 'user' || (h as { role?: unknown }).role === 'assistant') &&
                  typeof (h as { text?: unknown }).text === 'string'
              )
          )
          .slice(-8)
      : undefined;

    if (!prompt && !context) {
      res.status(400).json({ error: 'Please enter a prompt or select content to analyze.' });
      return;
    }

    const result = await runMindraAi({ mode, prompt, context, targetLanguage, history });
    res.json(result);
  } catch (err) {
    const status = (err as Error & { status?: number })?.status ?? 502;
    handleError(res, err, status);
  }
});

/* ---------- Home Feed & Unified Search ---------- */
app.get('/api/home', (req: AuthRequest, res: Response) => {
  res.json(getHomeFeed(req.user?.id ?? null));
});

app.get('/api/search', (req: AuthRequest, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  res.json(unifiedSearch(q, req.user?.id ?? null));
});

/* ---------- Categories ---------- */
app.get('/api/categories', (_req: Request, res: Response) => {
  res.json({ items: listCategories() });
});

/* ---------- Pins & Visual Discovery ---------- */
app.get('/api/pins', (req: AuthRequest, res: Response) => {
  const result = listPins({
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    sort: req.query.sort === 'trending' ? 'trending' : 'latest',
    uploaderId: typeof req.query.uploaderId === 'string' ? req.query.uploaderId : undefined,
    viewerId: req.user?.id ?? null,
    includePrivate: req.query.includePrivate === 'true',
    page: Number(req.query.page || 1),
    limit: Number(req.query.limit || 12),
  });
  res.json(result);
});

app.get('/api/pins/:id', (req: AuthRequest, res: Response) => {
  const detail = getPinDetail(String(req.params.id), req.user?.id ?? null);
  if (!detail) {
    res.status(404).json({ error: 'Photograph not found.' });
    return;
  }
  res.json(detail);
});

app.post('/api/pins', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const pin = createPin(req.user!.id, {
      title: String(req.body?.title || ''),
      description: typeof req.body?.description === 'string' ? req.body.description : '',
      imageUrl: String(req.body?.imageUrl || ''),
      aspectRatio: req.body?.aspectRatio,
      categorySlug: String(req.body?.categorySlug || 'photography'),
      tags: Array.isArray(req.body?.tags) ? req.body.tags : [],
      visibility: req.body?.visibility === 'private' ? 'private' : 'public',
    });
    res.status(201).json({ pin });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.patch('/api/pins/:id', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const pin = updatePin(String(req.params.id), req.user!.id, req.user!.role === 'admin', {
      title: typeof req.body?.title === 'string' ? req.body.title : undefined,
      description: typeof req.body?.description === 'string' ? req.body.description : undefined,
      categorySlug: typeof req.body?.categorySlug === 'string' ? req.body.categorySlug : undefined,
      tags: Array.isArray(req.body?.tags) ? req.body.tags : undefined,
      visibility:
        req.body?.visibility === 'public' || req.body?.visibility === 'private'
          ? req.body.visibility
          : undefined,
    });
    res.json({ pin });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.delete('/api/pins/:id', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(deletePin(String(req.params.id), req.user!.id, req.user!.role === 'admin'));
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/pins/:id/like', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(toggleLike(String(req.params.id), req.user!.id));
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/pins/:id/comments', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const comment = addComment(String(req.params.id), req.user!.id, String(req.body?.body || ''));
    res.status(201).json({ comment });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.delete('/api/comments/:id', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(deleteComment(String(req.params.id), req.user!.id, req.user!.role === 'admin'));
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/pins/:id/report', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.status(201).json({
      report: reportPin(String(req.params.id), req.user!.id, String(req.body?.reason || '')),
    });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/reports', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const targetType = req.body?.targetType;
    if (!['pin', 'question', 'answer', 'brainstorm', 'thought'].includes(targetType)) {
      res.status(400).json({ error: 'Invalid report target type.' });
      return;
    }
    const report = reportContent(
      targetType,
      String(req.body?.targetId || ''),
      req.user!.id,
      String(req.body?.reason || '')
    );
    res.status(201).json({ report });
  } catch (err) {
    handleError(res, err, 400);
  }
});

/* ---------- Intellectual Thoughts Microblogging ---------- */
app.get('/api/thoughts/discovery', (req: AuthRequest, res: Response) => {
  res.json({
    trendingTopics: getTrendingTopics(req.user?.id ?? null),
    recommendedUsers: getRecommendedUsers(req.user?.id ?? null),
    followedTopics: getFollowedTopics(req.user?.id ?? null),
  });
});

app.get('/api/thoughts', (req: AuthRequest, res: Response) => {
  const rawFeed = typeof req.query.feed === 'string' ? req.query.feed : 'for_you';
  const feed = ['for_you', 'following', 'trending', 'latest', 'bookmarked'].includes(rawFeed)
    ? (rawFeed as 'for_you' | 'following' | 'trending' | 'latest' | 'bookmarked')
    : 'for_you';
  const items = listThoughts({
    feed,
    topic: typeof req.query.topic === 'string' ? req.query.topic : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    authorId: typeof req.query.authorId === 'string' ? req.query.authorId : undefined,
    viewerId: req.user?.id ?? null,
    limit: typeof req.query.limit === 'string' ? Math.min(60, Math.max(1, Number(req.query.limit) || 30)) : 30,
  });
  res.json({ items });
});

app.get('/api/thoughts/:id', (req: AuthRequest, res: Response) => {
  const detail = getThoughtThread(String(req.params.id), req.user?.id ?? null);
  if (!detail) {
    res.status(404).json({ error: 'Thought post not found.' });
    return;
  }
  res.json(detail);
});

app.post('/api/thoughts', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const thought = createThought(req.user!.id, {
      body: String(req.body?.body || ''),
      categorySlug: typeof req.body?.categorySlug === 'string' ? req.body.categorySlug : undefined,
      topics: Array.isArray(req.body?.topics) ? req.body.topics : undefined,
      images: Array.isArray(req.body?.images) ? req.body.images : undefined,
      mathExpression: typeof req.body?.mathExpression === 'string' ? req.body.mathExpression : null,
      codeSnippet:
        req.body?.codeSnippet && typeof req.body.codeSnippet === 'object'
          ? req.body.codeSnippet
          : null,
      resourceLink: req.body?.resourceLink ?? null,
      poll: req.body?.poll && typeof req.body.poll === 'object' ? req.body.poll : null,
      quotedThoughtId:
        typeof req.body?.quotedThoughtId === 'string' ? req.body.quotedThoughtId : null,
      parentThoughtId:
        typeof req.body?.parentThoughtId === 'string' ? req.body.parentThoughtId : null,
    });
    res.status(201).json({ thought });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.delete('/api/thoughts/:id', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(deleteThought(String(req.params.id), req.user!.id, req.user!.role === 'admin'));
  } catch (err) {
    handleError(res, err, 403);
  }
});

app.post('/api/thoughts/:id/like', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(toggleThoughtLike(String(req.params.id), req.user!.id));
  } catch (err) {
    handleError(res, err, 404);
  }
});

app.post('/api/thoughts/:id/repost', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(toggleThoughtRepost(String(req.params.id), req.user!.id));
  } catch (err) {
    handleError(res, err, 404);
  }
});

app.post('/api/thoughts/:id/bookmark', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(toggleThoughtBookmark(String(req.params.id), req.user!.id));
  } catch (err) {
    handleError(res, err, 404);
  }
});

app.post('/api/thoughts/:id/poll-vote', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const thought = voteOnPoll(
      String(req.params.id),
      req.user!.id,
      String(req.body?.optionId || '')
    );
    res.json({ thought });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/topics/follow', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(toggleTopicFollow(req.user!.id, String(req.body?.topic || '')));
  } catch (err) {
    handleError(res, err, 400);
  }
});

/* ---------- Questions & Answers ---------- */
app.get('/api/questions', (req: AuthRequest, res: Response) => {
  const sort =
    req.query.sort === 'popular' || req.query.sort === 'unanswered' ? req.query.sort : 'recent';
  const items = listQuestions({
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    communityId: typeof req.query.communityId === 'string' ? req.query.communityId : undefined,
    sort,
    viewerId: req.user?.id ?? null,
  });
  res.json({ items });
});

app.get('/api/questions/:id', (req: AuthRequest, res: Response) => {
  const answerSort =
    req.query.answerSort === 'votes' || req.query.answerSort === 'date'
      ? req.query.answerSort
      : 'relevance';
  const detail = getQuestionDetail(String(req.params.id), req.user?.id ?? null, answerSort);
  if (!detail) {
    res.status(404).json({ error: 'Question not found.' });
    return;
  }
  res.json(detail);
});

app.post('/api/questions', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const question = createQuestion(req.user!.id, {
      title: String(req.body?.title || ''),
      body: String(req.body?.body || ''),
      categorySlug: String(req.body?.categorySlug || 'architecture'),
      tags: Array.isArray(req.body?.tags) ? req.body.tags : [],
      communityId: typeof req.body?.communityId === 'string' ? req.body.communityId : null,
      attachments: Array.isArray(req.body?.attachments) ? req.body.attachments : [],
    });
    res.status(201).json({ question });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.delete('/api/questions/:id', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(deleteQuestion(String(req.params.id), req.user!.id, req.user!.role === 'admin'));
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/questions/:id/answers', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const answer = createAnswer(String(req.params.id), req.user!.id, {
      body: String(req.body?.body || ''),
      attachments: Array.isArray(req.body?.attachments) ? req.body.attachments : [],
    });
    res.status(201).json({ answer });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/questions/:id/answers/:answerId/accept', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(acceptAnswer(String(req.params.id), String(req.params.answerId), req.user!.id));
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/questions/:id/comments', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const parentType = req.body?.parentType === 'answer' ? 'answer' : 'question';
    const parentId = String(req.body?.parentId || req.params.id);
    const comment = addThreadComment(
      String(req.params.id),
      parentType,
      parentId,
      req.user!.id,
      String(req.body?.body || '')
    );
    res.status(201).json({ comment });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/vote', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const targetType = req.body?.targetType;
    const value = req.body?.value === -1 ? -1 : 1;
    if (!['question', 'answer', 'brainstorm_idea'].includes(targetType)) {
      res.status(400).json({ error: 'Invalid vote target.' });
      return;
    }
    res.json(castVote(req.user!.id, targetType, String(req.body?.targetId || ''), value));
  } catch (err) {
    handleError(res, err, 400);
  }
});

/* ---------- Brainstorm Sessions ---------- */
app.get('/api/brainstorms', (req: AuthRequest, res: Response) => {
  const items = listBrainstormSessions({
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    communityId: typeof req.query.communityId === 'string' ? req.query.communityId : undefined,
    viewerId: req.user?.id ?? null,
  });
  res.json({ items });
});

app.get('/api/brainstorms/:id', (req: AuthRequest, res: Response) => {
  const detail = getBrainstormDetail(String(req.params.id), req.user?.id ?? null);
  if (!detail) {
    res.status(404).json({ error: 'Brainstorm session not found.' });
    return;
  }
  res.json(detail);
});

app.post('/api/brainstorms', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const session = createBrainstormSession(req.user!.id, {
      title: String(req.body?.title || ''),
      prompt: String(req.body?.prompt || ''),
      categorySlug: String(req.body?.categorySlug || 'architecture'),
      tags: Array.isArray(req.body?.tags) ? req.body.tags : [],
      communityId: typeof req.body?.communityId === 'string' ? req.body.communityId : null,
      attachments: Array.isArray(req.body?.attachments) ? req.body.attachments : [],
      invitedUserIds: Array.isArray(req.body?.invitedUserIds) ? req.body.invitedUserIds : [],
    });
    res.status(201).json({ session });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.patch('/api/brainstorms/:id/status', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const status = req.body?.status === 'synthesized' ? 'synthesized' : 'open';
    const session = updateBrainstormStatus(
      String(req.params.id),
      req.user!.id,
      req.user!.role === 'admin',
      status
    );
    emitToRoom(`thinkspace:${req.params.id}`, 'thinkspace:update', { sessionId: req.params.id });
    res.json({ session });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.delete('/api/brainstorms/:id', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(deleteBrainstormSession(String(req.params.id), req.user!.id, req.user!.role === 'admin'));
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/brainstorms/:id/invite', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const targetUserId = String(req.body?.userId || '');
    const session = inviteToThinkspace(String(req.params.id), req.user!.id, targetUserId);
    emitToUser(targetUserId, 'notification:new', { reason: 'thinkspace_invite', sessionId: session.id });
    emitToRoom(`thinkspace:${req.params.id}`, 'thinkspace:update', { sessionId: req.params.id });
    res.json({ session });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/brainstorms/:id/polls', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const poll = createThinkspacePoll(String(req.params.id), req.user!.id, {
      question: String(req.body?.question || ''),
      options: Array.isArray(req.body?.options) ? req.body.options : [],
    });
    emitToRoom(`thinkspace:${req.params.id}`, 'thinkspace:update', { sessionId: req.params.id });
    res.status(201).json({ poll });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/brainstorms/:id/polls/:pollId/vote', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const poll = voteThinkspacePoll(
      String(req.params.id),
      String(req.params.pollId),
      String(req.body?.optionId || ''),
      req.user!.id
    );
    emitToRoom(`thinkspace:${req.params.id}`, 'thinkspace:update', { sessionId: req.params.id });
    res.json({ poll });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/brainstorms/:id/findings', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const result = togglePinThinkspaceFinding(
      String(req.params.id),
      String(req.body?.ideaId || ''),
      req.user!.id,
      req.user!.role === 'admin'
    );
    emitToRoom(`thinkspace:${req.params.id}`, 'thinkspace:update', { sessionId: req.params.id });
    res.json(result);
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/brainstorms/:id/ideas', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const idea = addBrainstormIdea(String(req.params.id), req.user!.id, {
      title: String(req.body?.title || ''),
      body: String(req.body?.body || ''),
      approach: (req.body?.approach || 'proposal') as BrainstormApproach,
      attachments: Array.isArray(req.body?.attachments) ? req.body.attachments : [],
    });
    emitToRoom(`thinkspace:${req.params.id}`, 'thinkspace:update', { sessionId: req.params.id });
    res.status(201).json({ idea });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/brainstorms/:id/ideas/:ideaId/replies', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const reply = addBrainstormReply(
      String(req.params.id),
      String(req.params.ideaId),
      req.user!.id,
      String(req.body?.body || '')
    );
    emitToRoom(`thinkspace:${req.params.id}`, 'thinkspace:update', { sessionId: req.params.id });
    res.status(201).json({ reply });
  } catch (err) {
    handleError(res, err, 400);
  }
});

/* ---------- Subject Communities ---------- */
app.get('/api/communities', (req: AuthRequest, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  res.json({ items: listCommunities(req.user?.id ?? null, q) });
});

app.get('/api/communities/:slug', (req: AuthRequest, res: Response) => {
  const detail = getCommunityDetail(String(req.params.slug), req.user?.id ?? null);
  if (!detail) {
    res.status(404).json({ error: 'Community not found.' });
    return;
  }
  res.json(detail);
});

app.post('/api/communities', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const community = createCommunity(req.user!.id, {
      name: String(req.body?.name || ''),
      description: String(req.body?.description || ''),
      categorySlug: String(req.body?.categorySlug || 'architecture'),
      guidelines: typeof req.body?.guidelines === 'string' ? req.body.guidelines : undefined,
    });
    res.status(201).json({ community });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/communities/:id/join', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(toggleCommunityMembership(String(req.params.id), req.user!.id));
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/communities/:id/posts', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const post = createCommunityPost(String(req.params.id), req.user!.id, {
      title: String(req.body?.title || ''),
      body: String(req.body?.body || ''),
      attachments: Array.isArray(req.body?.attachments) ? req.body.attachments : [],
    });
    res.status(201).json({ post });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.delete('/api/communities/:id/posts/:postId', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(
      deleteCommunityPost(
        String(req.params.id),
        String(req.params.postId),
        req.user!.id,
        req.user!.role === 'admin'
      )
    );
  } catch (err) {
    handleError(res, err, 403);
  }
});

app.post('/api/communities/:id/announcements', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const announcement = createCommunityAnnouncement(
      String(req.params.id),
      req.user!.id,
      req.user!.role === 'admin',
      {
        title: String(req.body?.title || ''),
        body: String(req.body?.body || ''),
        pinned: Boolean(req.body?.pinned),
      }
    );
    res.status(201).json({ announcement });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/communities/:id/polls', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const poll = createCommunityPoll(String(req.params.id), req.user!.id, {
      question: String(req.body?.question || ''),
      options: Array.isArray(req.body?.options) ? req.body.options : [],
    });
    res.status(201).json({ poll });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/communities/:id/polls/:pollId/vote', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const poll = voteCommunityPoll(
      String(req.params.id),
      String(req.params.pollId),
      String(req.body?.optionId || ''),
      req.user!.id
    );
    res.json({ poll });
  } catch (err) {
    handleError(res, err, 400);
  }
});

/* ---------- Collections / Boards ---------- */
app.get('/api/boards', (req: AuthRequest, res: Response) => {
  if (req.query.mine === 'true') {
    if (!req.user) {
      res.status(401).json({ error: 'Please sign in to view your collections.' });
      return;
    }
    res.json({ items: listBoardsForUser(req.user.id, req.user.id) });
    return;
  }
  res.json({ items: listAllPublicBoards() });
});

app.get('/api/boards/:id', (req: AuthRequest, res: Response) => {
  const detail = getBoardDetail(String(req.params.id), req.user?.id ?? null);
  if (!detail) {
    res.status(404).json({ error: 'Collection not found.' });
    return;
  }
  res.json(detail);
});

app.post('/api/boards', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const board = createBoard(req.user!.id, {
      name: String(req.body?.name || ''),
      description: typeof req.body?.description === 'string' ? req.body.description : '',
      isPublic: req.body?.isPublic !== false,
    });
    res.status(201).json({ board });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.patch('/api/boards/:id', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const board = updateBoard(String(req.params.id), req.user!.id, {
      name: typeof req.body?.name === 'string' ? req.body.name : undefined,
      description: typeof req.body?.description === 'string' ? req.body.description : undefined,
      isPublic: typeof req.body?.isPublic === 'boolean' ? req.body.isPublic : undefined,
    });
    res.json({ board });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.delete('/api/boards/:id', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(deleteBoard(String(req.params.id), req.user!.id));
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/boards/:id/toggle-pin', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(togglePinInBoard(String(req.params.id), String(req.body?.pinId || ''), req.user!.id));
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/boards/:id/toggle-item', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const itemType = req.body?.itemType;
    if (!['pin', 'question', 'answer', 'brainstorm', 'thought'].includes(itemType)) {
      res.status(400).json({ error: 'Invalid item type.' });
      return;
    }
    res.json(
      toggleItemInBoard(String(req.params.id), itemType, String(req.body?.itemId || ''), req.user!.id)
    );
  } catch (err) {
    handleError(res, err, 400);
  }
});

/* ---------- Profiles, Directory & Follows ---------- */
app.get('/api/users', (req: AuthRequest, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  res.json({ items: listUsersDirectory(q, req.user?.id ?? null) });
});

app.get('/api/users/:username', (req: AuthRequest, res: Response) => {
  const profile = getPublicProfile(String(req.params.username), req.user?.id ?? null);
  if (!profile) {
    res.status(404).json({ error: 'Creator not found.' });
    return;
  }
  res.json(profile);
});

app.post('/api/users/:id/follow', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json(toggleFollow(String(req.params.id), req.user!.id));
  } catch (err) {
    handleError(res, err, 400);
  }
});

/* ---------- Direct Messages & Group Chats ---------- */
app.get('/api/messages/conversations', requireAuth, (req: AuthRequest, res: Response) => {
  res.json(listConversations(req.user!.id));
});

app.get('/api/messages/search', requireAuth, (req: AuthRequest, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  res.json({ items: searchMessages(req.user!.id, q) });
});

app.get('/api/messages/groups', requireAuth, (req: AuthRequest, res: Response) => {
  res.json({ items: listGroupChats(req.user!.id) });
});

app.post('/api/messages/groups', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const group = createGroupChat(req.user!.id, {
      name: String(req.body?.name || ''),
      description: typeof req.body?.description === 'string' ? req.body.description : '',
      memberIds: Array.isArray(req.body?.memberIds) ? req.body.memberIds : [],
    });
    emitToUsers(group.memberIds, 'group:created', { group });
    res.status(201).json({ group });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.get('/api/messages/groups/:groupId', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const detail = getGroupMessages(req.user!.id, String(req.params.groupId));
    if (!detail) {
      res.status(404).json({ error: 'Group chat not found.' });
      return;
    }
    res.json(detail);
  } catch (err) {
    handleError(res, err, 403);
  }
});

app.post('/api/messages/groups/:groupId', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const result = sendGroupMessage(req.user!.id, String(req.params.groupId), String(req.body?.body || ''), {
      replyToId: typeof req.body?.replyToId === 'string' ? req.body.replyToId : null,
      attachments: Array.isArray(req.body?.attachments) ? (req.body.attachments as StoredAttachment[]) : [],
      audioUrl: typeof req.body?.audioUrl === 'string' ? req.body.audioUrl : null,
      audioDurationSec: typeof req.body?.audioDurationSec === 'number' ? req.body.audioDurationSec : null,
      gameInvite: req.body?.gameInvite && typeof req.body.gameInvite === 'object' ? (req.body.gameInvite as StoredGameInvite) : null,
    });
    emitToUsers(result.memberIds, 'message:new', { message: result.message, groupId: req.params.groupId });
    res.status(201).json({ message: result.message });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/messages/groups/:groupId/members', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const group = addGroupMember(req.user!.id, String(req.params.groupId), String(req.body?.userId || ''));
    emitToUsers(group.memberIds, 'group:updated', { group });
    res.json({ group });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/messages/:messageId/react', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const existing = getMessageById(String(req.params.messageId));
    if (!existing) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    const result = toggleMessageReaction(String(req.params.messageId), req.user!.id, String(req.body?.emoji || ''));
    if (result.groupId) {
      const grp = getGroupChatById(result.groupId);
      if (grp) emitToUsers(grp.memberIds, 'message:reaction', result);
    } else {
      emitToUsers([result.senderId, result.recipientId], 'message:reaction', result);
    }
    res.json(result);
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.get('/api/messages/:userId', requireAuth, (req: AuthRequest, res: Response) => {
  const detail = getConversationMessages(req.user!.id, String(req.params.userId));
  if (!detail) {
    res.status(404).json({ error: 'Conversation partner not found.' });
    return;
  }
  res.json(detail);
});

app.post('/api/messages/:userId', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const recipientId = String(req.params.userId);
    const message = sendDirectMessage(req.user!.id, recipientId, String(req.body?.body || ''), {
      replyToId: typeof req.body?.replyToId === 'string' ? req.body.replyToId : null,
      attachments: Array.isArray(req.body?.attachments) ? (req.body.attachments as StoredAttachment[]) : [],
      audioUrl: typeof req.body?.audioUrl === 'string' ? req.body.audioUrl : null,
      audioDurationSec: typeof req.body?.audioDurationSec === 'number' ? req.body.audioDurationSec : null,
      gameInvite: req.body?.gameInvite && typeof req.body.gameInvite === 'object' ? (req.body.gameInvite as StoredGameInvite) : null,
    });
    emitToUsers([req.user!.id, recipientId], 'message:new', { message, groupId: null });
    emitToUser(recipientId, 'notification:new', { reason: 'direct_message', senderId: req.user!.id });
    res.status(201).json({ message });
  } catch (err) {
    handleError(res, err, 400);
  }
});

/* ---------- Interactive Games (WHOT!, Chess, Ludo, Checkers, Scrabble) ---------- */
const VALID_GAMES = new Set<GameType>(['whot', 'chess', 'ludo', 'checkers', 'scrabble']);

app.get('/api/games/rooms', (req: AuthRequest, res: Response) => {
  res.json({ items: listActiveRooms(req.user?.id ?? null) });
});

app.get('/api/games/leaderboard', (_req: Request, res: Response) => {
  res.json({ items: getGamesLeaderboard() });
});

app.get('/api/games/history', (req: AuthRequest, res: Response) => {
  const mineOnly = req.query.mine === 'true';
  const userId = mineOnly ? req.user?.id ?? '__none__' : typeof req.query.userId === 'string' ? req.query.userId : null;
  res.json({ items: listGameHistory(userId) });
});

app.get('/api/games/check-word', (req: Request, res: Response) => {
  const word = typeof req.query.word === 'string' ? req.query.word : '';
  res.json({ word: word.trim().toUpperCase(), valid: checkDictionaryWord(word) });
});

app.post('/api/games/rooms', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const rawType = String(req.body?.gameType || 'chess') as GameType;
    if (!VALID_GAMES.has(rawType)) {
      res.status(400).json({ error: 'Unsupported game type.' });
      return;
    }
    const mode = req.body?.mode === 'multiplayer' ? 'multiplayer' : 'ai';
    const maxPlayers = typeof req.body?.maxPlayers === 'number' ? req.body.maxPlayers : 2;
    const room = createGameRoom({
      gameType: rawType,
      mode,
      maxPlayers,
      host: {
        id: req.user!.id,
        username: req.user!.username,
        displayName: req.user!.displayName,
        avatarUrl: req.user!.avatarUrl ?? null,
      },
    });
    res.status(201).json({ room: serializeRoomForViewer(room, req.user!.id) });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.get('/api/games/rooms/:idOrCode', (req: AuthRequest, res: Response) => {
  const room = getGameRoom(String(req.params.idOrCode));
  if (!room) {
    res.status(404).json({ error: 'Game room not found.' });
    return;
  }
  res.json({ room: serializeRoomForViewer(room, req.user?.id ?? null) });
});

app.post('/api/games/rooms/:idOrCode/join', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const room = joinGameRoom(String(req.params.idOrCode), {
      id: req.user!.id,
      username: req.user!.username,
      displayName: req.user!.displayName,
      avatarUrl: req.user!.avatarUrl ?? null,
    });
    res.json({ room: serializeRoomForViewer(room, req.user!.id) });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/games/rooms/:id/start', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const room = startGameRoomEarly(String(req.params.id), req.user!.id);
    res.json({ room: serializeRoomForViewer(room, req.user!.id) });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/games/rooms/:id/move', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const payload = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const room = submitGameMove(String(req.params.id), req.user!.id, payload);
    res.json({ room: serializeRoomForViewer(room, req.user!.id) });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/games/rooms/:id/resign', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const room = resignGameRoom(String(req.params.id), req.user!.id);
    res.json({ room: serializeRoomForViewer(room, req.user!.id) });
  } catch (err) {
    handleError(res, err, 400);
  }
});

/* ---------- Notifications ---------- */
app.get('/api/notifications', requireAuth, (req: AuthRequest, res: Response) => {
  res.json(listNotifications(req.user!.id));
});

app.post('/api/notifications/read', requireAuth, (req: AuthRequest, res: Response) => {
  const id = typeof req.body?.id === 'string' ? req.body.id : undefined;
  res.json(markNotificationsRead(req.user!.id, id));
});

/* ---------- Admin Setup & Dashboard ---------- */
app.get('/api/admin/status', (_req: Request, res: Response) => {
  res.json(getAdminStatus());
});

app.post('/api/admin/claim', requireAuth, (req: AuthRequest, res: Response) => {
  try {
    res.json({ user: claimOrUnlockAdmin(req.user!.id, String(req.body?.passcode || '')) });
  } catch (err) {
    handleError(res, err, 403);
  }
});

app.get('/api/admin/stats', requireAdmin, (_req: Request, res: Response) => {
  res.json(getAdminStats());
});

app.get('/api/admin/users', requireAdmin, (_req: Request, res: Response) => {
  res.json({ items: listAllUsersForAdmin() });
});

app.patch('/api/admin/users/:id', requireAdmin, (req: AuthRequest, res: Response) => {
  try {
    const user = updateUserByAdmin(String(req.params.id), req.user!.id, {
      suspended: typeof req.body?.suspended === 'boolean' ? req.body.suspended : undefined,
      role: req.body?.role === 'admin' || req.body?.role === 'user' ? req.body.role : undefined,
    });
    res.json({ user });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.get('/api/admin/pins', requireAdmin, (_req: Request, res: Response) => {
  res.json({ items: listAllPinsForAdmin() });
});

app.get('/api/admin/reports', requireAdmin, (_req: Request, res: Response) => {
  res.json({ items: listReportsForAdmin() });
});

app.post('/api/admin/reports/:id/resolve', requireAdmin, (req: Request, res: Response) => {
  try {
    const action =
      req.body?.action === 'remove_pin' || req.body?.action === 'dismiss'
        ? req.body.action
        : 'resolve';
    res.json(resolveReportByAdmin(String(req.params.id), action));
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.post('/api/admin/categories', requireAdmin, (req: Request, res: Response) => {
  try {
    const category = createCategory(
      String(req.body?.name || ''),
      typeof req.body?.description === 'string' ? req.body.description : ''
    );
    res.status(201).json({ category });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.patch('/api/admin/categories/:id', requireAdmin, (req: Request, res: Response) => {
  try {
    const category = updateCategory(
      String(req.params.id),
      typeof req.body?.name === 'string' ? req.body.name : undefined,
      typeof req.body?.description === 'string' ? req.body.description : undefined
    );
    res.json({ category });
  } catch (err) {
    handleError(res, err, 400);
  }
});

app.delete('/api/admin/categories/:id', requireAdmin, (req: Request, res: Response) => {
  try {
    res.json(deleteCategory(String(req.params.id)));
  } catch (err) {
    handleError(res, err, 400);
  }
});

/* ---------- Vite Dev Middleware / Production Static ---------- */
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found.' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Application build not found.');
      }
    });
  }

  const server = http.createServer(app);
  attachRealtimeServer(server);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`MINDRA server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MINDRA server:', err);
  process.exit(1);
});
