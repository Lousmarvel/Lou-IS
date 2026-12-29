import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  createAcademicSeedData,
  createSeedState,
  createThoughtsSeedData,
  type BrainstormApproach,
  type DatabaseState,
  type GameType,
  type StoredAnnouncement,
  type StoredAttachment,
  type StoredBoard,
  type StoredCategory,
  type StoredGameInvite,
  type StoredGameRecord,
  type StoredGroupChat,
  type StoredNotificationType,
  type StoredPin,
  type StoredPollItem,
  type StoredSavedItem,
  type StoredThought,
  type StoredThoughtCode,
  type StoredThoughtImage,
  type StoredThoughtLink,
  type StoredUser,
} from './seed.ts';
import { createNetworkExpansionSeed } from './networkSeed.ts';
import {
  generateOpaqueToken,
  generateResetCode,
  hashPassword,
  hashSecret,
  hashToken,
  verifyPassword,
  verifySecretConstantTime,
} from './auth.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'vistara-db.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const RESET_TTL_MS = 1000 * 60 * 30; // 30 minutes

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_DOC_MIME = new Map<string, string>([
  ['application/pdf', '.pdf'],
  ['text/plain', '.txt'],
  ['text/markdown', '.md'],
  ['text/csv', '.csv'],
]);
const ALLOWED_AUDIO_MIME = new Map<string, string>([
  ['audio/webm', '.webm'],
  ['audio/ogg', '.ogg'],
  ['audio/mp4', '.mp4'],
  ['audio/mpeg', '.mp3'],
  ['audio/mp3', '.mp3'],
  ['audio/wav', '.wav'],
  ['audio/x-wav', '.wav'],
  ['audio/m4a', '.m4a'],
  ['audio/x-m4a', '.m4a'],
]);

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function migrateState(parsed: DatabaseState): { state: DatabaseState; changed: boolean } {
  let changed = false;
  if (!Array.isArray(parsed.questions) || !Array.isArray(parsed.communities)) {
    const academic = createAcademicSeedData();
    parsed.communities = Array.isArray(parsed.communities) ? parsed.communities : academic.communities;
    parsed.communityMembers = Array.isArray(parsed.communityMembers)
      ? parsed.communityMembers
      : academic.communityMembers;
    parsed.communityPosts = Array.isArray(parsed.communityPosts)
      ? parsed.communityPosts
      : academic.communityPosts;
    parsed.questions = Array.isArray(parsed.questions) ? parsed.questions : academic.questions;
    parsed.answers = Array.isArray(parsed.answers) ? parsed.answers : academic.answers;
    parsed.threadComments = Array.isArray(parsed.threadComments)
      ? parsed.threadComments
      : academic.threadComments;
    parsed.votes = Array.isArray(parsed.votes) ? parsed.votes : academic.votes;
    parsed.brainstormSessions = Array.isArray(parsed.brainstormSessions)
      ? parsed.brainstormSessions
      : academic.brainstormSessions;
    parsed.brainstormIdeas = Array.isArray(parsed.brainstormIdeas)
      ? parsed.brainstormIdeas
      : academic.brainstormIdeas;
    parsed.brainstormReplies = Array.isArray(parsed.brainstormReplies)
      ? parsed.brainstormReplies
      : academic.brainstormReplies;
    changed = true;
  }

  if (!Array.isArray(parsed.thoughts)) {
    const seededThoughts = createThoughtsSeedData();
    parsed.thoughts = seededThoughts.thoughts;
    parsed.thoughtLikes = Array.isArray(parsed.thoughtLikes)
      ? parsed.thoughtLikes
      : seededThoughts.thoughtLikes;
    parsed.thoughtReposts = Array.isArray(parsed.thoughtReposts)
      ? parsed.thoughtReposts
      : seededThoughts.thoughtReposts;
    parsed.thoughtBookmarks = Array.isArray(parsed.thoughtBookmarks)
      ? parsed.thoughtBookmarks
      : seededThoughts.thoughtBookmarks;
    parsed.pollVotes = Array.isArray(parsed.pollVotes)
      ? parsed.pollVotes
      : seededThoughts.pollVotes;
    parsed.topicFollows = Array.isArray(parsed.topicFollows)
      ? parsed.topicFollows
      : seededThoughts.topicFollows;
    changed = true;
  }

  for (const user of parsed.users) {
    if (typeof user.reputation !== 'number') {
      user.reputation = 0;
      changed = true;
    }
    if (!Array.isArray(user.academicInterests)) {
      user.academicInterests = [];
      changed = true;
    }
  }

  for (const board of parsed.boards) {
    if (!Array.isArray(board.savedItems)) {
      board.savedItems = [];
      changed = true;
    }
  }

  if (!Array.isArray(parsed.messages)) {
    parsed.messages = [];
    changed = true;
  }

  // Non-destructive expansion seed: add 36 realistic fictional demo accounts + 100+ posts
  const ORIGINAL_DEMO_IDS = new Set(['u-clara', 'u-amara', 'u-kenji', 'u-mateo', 'u-sofia', 'u-henrik']);
  const ORIGINAL_COVERS: Record<string, string> = {
    'u-clara': '/covers/cov_1.svg',
    'u-amara': '/covers/cov_2.svg',
    'u-kenji': '/covers/cov_3.svg',
    'u-mateo': '/covers/cov_4.svg',
    'u-sofia': '/covers/cov_5.svg',
    'u-henrik': '/covers/cov_6.svg',
  };
  for (const user of parsed.users) {
    if (ORIGINAL_DEMO_IDS.has(user.id)) {
      if (!user.isDemo) {
        user.isDemo = true;
        changed = true;
      }
      if (!user.coverUrl && ORIGINAL_COVERS[user.id]) {
        user.coverUrl = ORIGINAL_COVERS[user.id];
        changed = true;
      }
    }
  }

  if (parsed.networkSeedVersion !== 2) {
    const exp = createNetworkExpansionSeed();
    const catSlugs = new Set(parsed.categories.map((c) => c.slug));
    for (const c of exp.categories) {
      if (!catSlugs.has(c.slug)) {
        parsed.categories.push(c);
        catSlugs.add(c.slug);
      }
    }
    const userIds = new Set(parsed.users.map((u) => u.id));
    const userEmails = new Set(parsed.users.map((u) => u.email.toLowerCase()));
    const userNames = new Set(parsed.users.map((u) => u.username.toLowerCase()));
    for (const u of exp.users) {
      if (!userIds.has(u.id) && !userEmails.has(u.email.toLowerCase()) && !userNames.has(u.username.toLowerCase())) {
        parsed.users.push(u);
        userIds.add(u.id);
        userEmails.add(u.email.toLowerCase());
        userNames.add(u.username.toLowerCase());
      }
    }
    const pinIds = new Set(parsed.pins.map((p) => p.id));
    for (const p of exp.pins) {
      if (!pinIds.has(p.id)) parsed.pins.push(p);
    }
    const likeKeys = new Set(parsed.likes.map((l) => `${l.userId}:${l.pinId}`));
    for (const l of exp.likes) {
      const k = `${l.userId}:${l.pinId}`;
      if (!likeKeys.has(k)) parsed.likes.push(l);
    }
    const commentIds = new Set(parsed.comments.map((c) => c.id));
    for (const c of exp.comments) {
      if (!commentIds.has(c.id)) parsed.comments.push(c);
    }
    const boardIds = new Set(parsed.boards.map((b) => b.id));
    for (const b of exp.boards) {
      if (!boardIds.has(b.id)) parsed.boards.push(b);
    }
    const followKeys = new Set(parsed.follows.map((f) => `${f.followerId}->${f.followingId}`));
    for (const f of exp.follows) {
      const k = `${f.followerId}->${f.followingId}`;
      if (!followKeys.has(k)) parsed.follows.push(f);
    }
    const qArr = (parsed.questions = Array.isArray(parsed.questions) ? parsed.questions : []);
    const qIds = new Set(qArr.map((q) => q.id));
    for (const q of exp.questions) if (!qIds.has(q.id)) qArr.push(q);

    const aArr = (parsed.answers = Array.isArray(parsed.answers) ? parsed.answers : []);
    const aIds = new Set(aArr.map((a) => a.id));
    for (const a of exp.answers) if (!aIds.has(a.id)) aArr.push(a);

    const tcArr = (parsed.threadComments = Array.isArray(parsed.threadComments) ? parsed.threadComments : []);
    const tcIds = new Set(tcArr.map((tc) => tc.id));
    for (const tc of exp.threadComments) if (!tcIds.has(tc.id)) tcArr.push(tc);

    const vArr = (parsed.votes = Array.isArray(parsed.votes) ? parsed.votes : []);
    const vKeys = new Set(vArr.map((v) => `${v.userId}:${v.targetType}:${v.targetId}`));
    for (const v of exp.votes) {
      const k = `${v.userId}:${v.targetType}:${v.targetId}`;
      if (!vKeys.has(k)) vArr.push(v);
    }

    const bsArr = (parsed.brainstormSessions = Array.isArray(parsed.brainstormSessions) ? parsed.brainstormSessions : []);
    const bsIds = new Set(bsArr.map((s) => s.id));
    for (const s of exp.brainstormSessions) if (!bsIds.has(s.id)) bsArr.push(s);

    const biArr = (parsed.brainstormIdeas = Array.isArray(parsed.brainstormIdeas) ? parsed.brainstormIdeas : []);
    const biIds = new Set(biArr.map((i) => i.id));
    for (const i of exp.brainstormIdeas) if (!biIds.has(i.id)) biArr.push(i);

    const brArr = (parsed.brainstormReplies = Array.isArray(parsed.brainstormReplies) ? parsed.brainstormReplies : []);
    const brIds = new Set(brArr.map((r) => r.id));
    for (const r of exp.brainstormReplies) if (!brIds.has(r.id)) brArr.push(r);

    const cArr = (parsed.communities = Array.isArray(parsed.communities) ? parsed.communities : []);
    const cIds = new Set(cArr.map((c) => c.id));
    for (const c of exp.communities) if (!cIds.has(c.id)) cArr.push(c);

    const cmArr = (parsed.communityMembers = Array.isArray(parsed.communityMembers) ? parsed.communityMembers : []);
    const cmKeys = new Set(cmArr.map((m) => `${m.communityId}:${m.userId}`));
    for (const m of exp.communityMembers) {
      const k = `${m.communityId}:${m.userId}`;
      if (!cmKeys.has(k)) cmArr.push(m);
    }

    const cpArr = (parsed.communityPosts = Array.isArray(parsed.communityPosts) ? parsed.communityPosts : []);
    const cpIds = new Set(cpArr.map((p) => p.id));
    for (const p of exp.communityPosts) if (!cpIds.has(p.id)) cpArr.push(p);

    const thArr = (parsed.thoughts = Array.isArray(parsed.thoughts) ? parsed.thoughts : []);
    const thIds = new Set(thArr.map((t) => t.id));
    for (const t of exp.thoughts) if (!thIds.has(t.id)) thArr.push(t);

    const tlArr = (parsed.thoughtLikes = Array.isArray(parsed.thoughtLikes) ? parsed.thoughtLikes : []);
    const tlKeys = new Set(tlArr.map((l) => `${l.userId}:${l.thoughtId}`));
    for (const l of exp.thoughtLikes) {
      const k = `${l.userId}:${l.thoughtId}`;
      if (!tlKeys.has(k)) tlArr.push(l);
    }

    const trArr = (parsed.thoughtReposts = Array.isArray(parsed.thoughtReposts) ? parsed.thoughtReposts : []);
    const trKeys = new Set(trArr.map((r) => `${r.userId}:${r.thoughtId}`));
    for (const r of exp.thoughtReposts) {
      const k = `${r.userId}:${r.thoughtId}`;
      if (!trKeys.has(k)) trArr.push(r);
    }

    const tbArr = (parsed.thoughtBookmarks = Array.isArray(parsed.thoughtBookmarks) ? parsed.thoughtBookmarks : []);
    const tbKeys = new Set(tbArr.map((b) => `${b.userId}:${b.thoughtId}`));
    for (const b of exp.thoughtBookmarks) {
      const k = `${b.userId}:${b.thoughtId}`;
      if (!tbKeys.has(k)) tbArr.push(b);
    }

    const pvArr = (parsed.pollVotes = Array.isArray(parsed.pollVotes) ? parsed.pollVotes : []);
    const pvKeys = new Set(pvArr.map((v) => `${v.userId}:${v.thoughtId}`));
    for (const v of exp.pollVotes) {
      const k = `${v.userId}:${v.thoughtId}`;
      if (!pvKeys.has(k)) pvArr.push(v);
    }

    const tfArr = (parsed.topicFollows = Array.isArray(parsed.topicFollows) ? parsed.topicFollows : []);
    const tfKeys = new Set(tfArr.map((t) => `${t.userId}:${t.topic}`));
    for (const t of exp.topicFollows) {
      const k = `${t.userId}:${t.topic}`;
      if (!tfKeys.has(k)) tfArr.push(t);
    }

    const msgArr = (parsed.messages = Array.isArray(parsed.messages) ? parsed.messages : []);
    const msgIds = new Set(msgArr.map((m) => m.id));
    for (const m of exp.messages) if (!msgIds.has(m.id)) msgArr.push(m);

    parsed.networkSeedVersion = 2;
    changed = true;
  }

  if (!Array.isArray(parsed.groupChats)) {
    parsed.groupChats = [];
    changed = true;
  }
  if (!Array.isArray(parsed.gameRecords)) {
    parsed.gameRecords = [];
    changed = true;
  }

  // Ensure core subject communities exist non-destructively
  const comArr = (parsed.communities = Array.isArray(parsed.communities) ? parsed.communities : []);
  const coreSubjects: Array<{ slug: string; name: string; categorySlug: string; description: string }> = [
    { slug: 'physics', name: 'Physics', categorySlug: 'science', description: 'Classical mechanics, quantum foundations, relativity, and experimental thought problems.' },
    { slug: 'mathematics', name: 'Mathematics', categorySlug: 'mathematics', description: 'Proofs, number theory, topology, probability, and elegant visual intuition.' },
    { slug: 'computer-science', name: 'Computer Science', categorySlug: 'technology', description: 'Algorithms, systems architecture, distributed computing, and theoretical CS.' },
    { slug: 'engineering', name: 'Engineering', categorySlug: 'engineering', description: 'Structural, electrical, mechanical, and materials design discussions.' },
    { slug: 'medicine', name: 'Medicine', categorySlug: 'science', description: 'Biomedical research, public health, clinical reasoning, and life sciences.' },
    { slug: 'philosophy', name: 'Philosophy', categorySlug: 'philosophy', description: 'Epistemology, ethics, logic, philosophy of mind, and great debates.' },
    { slug: 'economics', name: 'Economics', categorySlug: 'economics', description: 'Incentives, game theory, macroeconomics, markets, and policy trade-offs.' },
    { slug: 'design', name: 'Design', categorySlug: 'design', description: 'Industrial, typographic, architectural, and human-centered interface craft.' },
    { slug: 'humanities', name: 'Humanities', categorySlug: 'literature', description: 'History, literature, linguistics, art history, and cultural inquiry.' },
  ];
  const existingComSlugs = new Set(comArr.map((c) => c.slug.toLowerCase()));
  const existingComNames = new Set(comArr.map((c) => c.name.toLowerCase()));
  const defaultCreatorId = parsed.users[0]?.id ?? 'u-clara';
  const availableCatSlugs = new Set(parsed.categories.map((c) => c.slug));
  for (const subj of coreSubjects) {
    if (!existingComSlugs.has(subj.slug) && !existingComNames.has(subj.name.toLowerCase())) {
      const catSlug = availableCatSlugs.has(subj.categorySlug)
        ? subj.categorySlug
        : parsed.categories[0]?.slug ?? 'science';
      comArr.push({
        id: `com-core-${subj.slug}`,
        slug: subj.slug,
        name: subj.name,
        description: subj.description,
        categorySlug: catSlug,
        creatorId: defaultCreatorId,
        guidelines: 'Be curious, cite reasoning or sources, and challenge ideas constructively.',
        announcements: [],
        polls: [],
        createdAt: new Date().toISOString(),
      });
      existingComSlugs.add(subj.slug);
      existingComNames.add(subj.name.toLowerCase());
      changed = true;
    }
  }

  return { state: parsed, changed };
}

function loadState(): DatabaseState {
  ensureDirectories();
  if (!fs.existsSync(DB_FILE)) {
    const seeded = createSeedState();
    const { state } = migrateState(seeded);
    saveState(state);
    return state;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseState;
    if (!Array.isArray(parsed.users) || !Array.isArray(parsed.pins)) {
      throw new Error('Malformed store file');
    }
    const { state, changed } = migrateState(parsed);
    if (changed) {
      saveState(state);
    }
    return state;
  } catch (err) {
    console.error('Failed to parse store, re-seeding database:', err);
    const seeded = createSeedState();
    saveState(seeded);
    return seeded;
  }
}

function saveState(next: DatabaseState) {
  ensureDirectories();
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

let db: DatabaseState = loadState();

function persist() {
  saveState(db);
}

function qList() {
  if (!db.questions) db.questions = [];
  return db.questions;
}
function aList() {
  if (!db.answers) db.answers = [];
  return db.answers;
}
function tcList() {
  if (!db.threadComments) db.threadComments = [];
  return db.threadComments;
}
function vList() {
  if (!db.votes) db.votes = [];
  return db.votes;
}
function bsList() {
  if (!db.brainstormSessions) db.brainstormSessions = [];
  return db.brainstormSessions;
}
function biList() {
  if (!db.brainstormIdeas) db.brainstormIdeas = [];
  return db.brainstormIdeas;
}
function brList() {
  if (!db.brainstormReplies) db.brainstormReplies = [];
  return db.brainstormReplies;
}
function cList() {
  if (!db.communities) db.communities = [];
  return db.communities;
}
function cmList() {
  if (!db.communityMembers) db.communityMembers = [];
  return db.communityMembers;
}
function thList() {
  if (!db.thoughts) db.thoughts = [];
  return db.thoughts;
}
function thLikeList() {
  if (!db.thoughtLikes) db.thoughtLikes = [];
  return db.thoughtLikes;
}
function thRepostList() {
  if (!db.thoughtReposts) db.thoughtReposts = [];
  return db.thoughtReposts;
}
function thBookmarkList() {
  if (!db.thoughtBookmarks) db.thoughtBookmarks = [];
  return db.thoughtBookmarks;
}
function pvList() {
  if (!db.pollVotes) db.pollVotes = [];
  return db.pollVotes;
}
function tfList() {
  if (!db.topicFollows) db.topicFollows = [];
  return db.topicFollows;
}
function cpList() {
  if (!db.communityPosts) db.communityPosts = [];
  return db.communityPosts;
}
function msgList() {
  if (!db.messages) db.messages = [];
  return db.messages;
}
function gcList() {
  if (!db.groupChats) db.groupChats = [];
  return db.groupChats;
}
function grList() {
  if (!db.gameRecords) db.gameRecords = [];
  return db.gameRecords;
}

function adjustReputation(userId: string, delta: number) {
  const user = db.users.find((u) => u.id === userId);
  if (!user) return;
  user.reputation = Math.max(0, (user.reputation ?? 0) + delta);
}

function detectImageType(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mime: 'image/png', ext: '.png' };
  }
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return { mime: 'image/gif', ext: '.gif' };
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp' };
  }
  return null;
}

export function saveUploadedImageDataUrl(dataUrl: string): string {
  ensureDirectories();
  if (typeof dataUrl !== 'string') {
    throw new Error('Invalid image payload.');
  }
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
  if (!match || !ALLOWED_IMAGE_MIME.has(match[1])) {
    throw new Error('Unsupported image format. Please upload JPG, PNG, WebP, or GIF.');
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image must be smaller than 8 MB.');
  }
  const detected = detectImageType(buffer);
  if (!detected) {
    throw new Error('Uploaded file content is not a valid image.');
  }
  const filename = `${crypto.randomUUID()}${detected.ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload target path.');
  }
  fs.writeFileSync(targetPath, buffer);
  return `/api/uploads/${filename}`;
}

export function saveUploadedAttachmentDataUrl(dataUrl: string, originalName: string): StoredAttachment {
  ensureDirectories();
  if (typeof dataUrl !== 'string') {
    throw new Error('Invalid attachment payload.');
  }
  const match = dataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Unsupported file format.');
  }
  const mime = match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Attachment must be smaller than 8 MB.');
  }

  const cleanDisplayName =
    String(originalName || 'attachment')
      .replace(/[^\w.\-\s()]/g, '')
      .trim()
      .slice(0, 80) || 'attachment';

  if (ALLOWED_IMAGE_MIME.has(mime)) {
    const detected = detectImageType(buffer);
    if (!detected) throw new Error('Uploaded image file is invalid.');
    const filename = `${crypto.randomUUID()}${detected.ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) throw new Error('Invalid upload target.');
    fs.writeFileSync(targetPath, buffer);
    return {
      id: `att-${crypto.randomUUID().slice(0, 8)}`,
      name: cleanDisplayName,
      url: `/api/uploads/${filename}`,
      kind: 'image',
      mimeType: detected.mime,
      sizeBytes: buffer.length,
    };
  }

  const ext = ALLOWED_DOC_MIME.get(mime);
  if (!ext) {
    throw new Error('Supported attachments: JPG, PNG, WebP, GIF, PDF, TXT, MD, or CSV.');
  }
  if (mime === 'application/pdf') {
    if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new Error('Uploaded PDF file header is invalid.');
    }
  } else if (buffer.includes(0)) {
    throw new Error('Uploaded text document appears to be binary or invalid.');
  }

  const filename = `${crypto.randomUUID()}${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) throw new Error('Invalid upload target.');
  fs.writeFileSync(targetPath, buffer);

  return {
    id: `att-${crypto.randomUUID().slice(0, 8)}`,
    name: cleanDisplayName,
    url: `/api/uploads/${filename}`,
    kind: 'document',
    mimeType: mime,
    sizeBytes: buffer.length,
  };
}

export function saveUploadedAudioDataUrl(dataUrl: string, durationSec?: number): { url: string; durationSec: number } {
  ensureDirectories();
  if (typeof dataUrl !== 'string') {
    throw new Error('Invalid audio payload.');
  }
  const match = dataUrl.match(/^data:([^;,]+)(?:;[^,]*)?;base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Unsupported voice recording format.');
  }
  const mime = match[1].toLowerCase().trim();
  const ext = ALLOWED_AUDIO_MIME.get(mime);
  if (!ext) {
    throw new Error('Unsupported audio format. Please record WebM, OGG, MP4, MP3, or WAV.');
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Voice message must be smaller than 8 MB.');
  }
  const filename = `${crypto.randomUUID()}${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload target path.');
  }
  fs.writeFileSync(targetPath, buffer);
  const safeDuration = Math.max(1, Math.min(300, Math.round(Number(durationSec) || 1)));
  return { url: `/api/uploads/${filename}`, durationSec: safeDuration };
}

export function resolveSafeUploadPath(filename: string): string | null {
  if (!/^[a-f0-9-]+\.(jpg|png|webp|gif|pdf|txt|md|csv|webm|ogg|mp4|mp3|m4a|wav)$/i.test(filename)) {
    return null;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return fs.existsSync(resolved) ? resolved : null;
}

export function isDocumentFilename(filename: string): boolean {
  return /\.(pdf|txt|md|csv)$/i.test(filename);
}

export function isSafeAssetUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (
    url.startsWith('/src/assets/images/') ||
    url.startsWith('/artwork/') ||
    url.startsWith('/avatars/') ||
    url.startsWith('/covers/') ||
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

function getCategoryMap() {
  const map = new Map<string, StoredCategory>();
  for (const cat of db.categories) map.set(cat.slug, cat);
  return map;
}

function getUserMap() {
  const map = new Map<string, StoredUser>();
  for (const u of db.users) map.set(u.id, u);
  return map;
}

function compactUser(u?: StoredUser) {
  if (!u) {
    return {
      id: 'deleted',
      username: 'creator',
      displayName: 'Creator',
      avatarUrl: null,
      reputation: 0,
      isDemo: false,
    };
  }
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    avatarUrl: isSafeAssetUrl(u.avatarUrl) ? u.avatarUrl : null,
    reputation: u.reputation ?? 0,
    isDemo: Boolean(u.isDemo),
  };
}

export function toPublicUser(user: StoredUser, viewerId?: string | null) {
  const followersCount = db.follows.filter((f) => f.followingId === user.id).length;
  const followingCount = db.follows.filter((f) => f.followerId === user.id).length;
  const pinsCount = db.pins.filter(
    (p) => p.uploaderId === user.id && (p.visibility === 'public' || p.uploaderId === viewerId)
  ).length;
  const collectionsCount = db.boards.filter(
    (b) => b.ownerId === user.id && (b.isPublic || b.ownerId === viewerId)
  ).length;
  const questionsCount = qList().filter((q) => q.authorId === user.id).length;
  const answersCount = aList().filter((a) => a.authorId === user.id).length;
  const acceptedAnswersCount = aList().filter((a) => a.authorId === user.id && a.isAccepted).length;
  const brainstormsCount =
    bsList().filter((s) => s.authorId === user.id).length +
    biList().filter((i) => i.authorId === user.id).length;
  const isFollowing = viewerId
    ? db.follows.some((f) => f.followerId === viewerId && f.followingId === user.id)
    : false;

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    bio: user.bio,
    avatarUrl: isSafeAssetUrl(user.avatarUrl) ? user.avatarUrl : null,
    coverUrl: isSafeAssetUrl(user.coverUrl) ? user.coverUrl : null,
    role: user.role,
    suspended: user.suspended,
    reputation: user.reputation ?? 0,
    academicInterests: user.academicInterests ?? [],
    isDemo: Boolean(user.isDemo),
    ...(user.themePreference === 'dark' || user.themePreference === 'light'
      ? { themePreference: user.themePreference }
      : {}),
    followersCount,
    followingCount,
    pinsCount,
    collectionsCount,
    questionsCount,
    answersCount,
    acceptedAnswersCount,
    brainstormsCount,
    isFollowing,
    createdAt: user.createdAt,
  };
}

export function toPinDto(pin: StoredPin, viewerId?: string | null) {
  const userMap = getUserMap();
  const catMap = getCategoryMap();
  const uploader = userMap.get(pin.uploaderId);
  const likesCount = db.likes.filter((l) => l.pinId === pin.id).length;
  const commentsCount = db.comments.filter((c) => c.pinId === pin.id).length;
  const savedBoardIds = viewerId
    ? db.boards.filter((b) => b.ownerId === viewerId && b.pinIds.includes(pin.id)).map((b) => b.id)
    : [];
  const savesCount = db.boards.filter((b) => b.pinIds.includes(pin.id)).length;
  const isLiked = viewerId
    ? db.likes.some((l) => l.pinId === pin.id && l.userId === viewerId)
    : false;

  return {
    id: pin.id,
    title: pin.title,
    description: pin.description,
    imageUrl: isSafeAssetUrl(pin.imageUrl) ? pin.imageUrl : '/artwork/plate_art.svg',
    aspectRatio: pin.aspectRatio,
    categorySlug: pin.categorySlug,
    categoryName: catMap.get(pin.categorySlug)?.name ?? pin.categorySlug,
    tags: pin.tags,
    visibility: pin.visibility,
    uploaderId: pin.uploaderId,
    uploader: compactUser(uploader),
    likesCount,
    commentsCount,
    savesCount,
    isLiked,
    savedBoardIds,
    isDemo: Boolean(pin.isDemo),
    createdAt: pin.createdAt,
    updatedAt: pin.updatedAt,
  };
}

export function toBoardDto(board: StoredBoard) {
  const userMap = getUserMap();
  const owner = userMap.get(board.ownerId);
  const pinMap = new Map(db.pins.map((p) => [p.id, p]));
  const coverImages = board.pinIds
    .map((id) => pinMap.get(id)?.imageUrl)
    .filter((url): url is string => Boolean(url && isSafeAssetUrl(url)))
    .slice(0, 4);
  const savedItems = (board.savedItems ?? []).filter((item) => {
    if (item.type === 'question') return qList().some((q) => q.id === item.itemId);
    if (item.type === 'answer') return aList().some((a) => a.id === item.itemId);
    if (item.type === 'brainstorm') return bsList().some((s) => s.id === item.itemId);
    if (item.type === 'thought') return thList().some((t) => t.id === item.itemId);
    return false;
  });

  const validPinsCount = board.pinIds.filter((id) => pinMap.has(id)).length;

  return {
    id: board.id,
    ownerId: board.ownerId,
    ownerUsername: owner?.username ?? 'creator',
    name: board.name,
    description: board.description,
    isPublic: board.isPublic,
    pinIds: board.pinIds,
    savedItems,
    coverImages,
    pinsCount: validPinsCount,
    resourcesCount: savedItems.length,
    totalItemsCount: validPinsCount + savedItems.length,
    createdAt: board.createdAt,
    updatedAt: board.updatedAt,
  };
}

function addNotification(params: {
  recipientId: string;
  actorId: string;
  type: StoredNotificationType;
  pinId?: string | null;
  targetType?: 'pin' | 'question' | 'answer' | 'brainstorm' | 'community' | 'user' | 'thought';
  targetId?: string | null;
  message: string;
}) {
  if (params.recipientId === params.actorId) return;
  db.notifications.unshift({
    id: `n-${crypto.randomUUID().slice(0, 8)}`,
    recipientId: params.recipientId,
    actorId: params.actorId,
    type: params.type,
    pinId: params.pinId ?? null,
    targetType: params.targetType ?? (params.pinId ? 'pin' : 'user'),
    targetId: params.targetId ?? params.pinId ?? null,
    message: params.message,
    read: false,
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 500) {
    db.notifications.length = 500;
  }
}

function voteSummary(targetType: 'question' | 'answer' | 'brainstorm_idea', targetId: string, viewerId?: string | null) {
  const entries = vList().filter((v) => v.targetType === targetType && v.targetId === targetId);
  const score = entries.reduce((sum, v) => sum + v.value, 0);
  const upvotes = entries.filter((v) => v.value === 1).length;
  const downvotes = entries.filter((v) => v.value === -1).length;
  const userVote = viewerId ? entries.find((v) => v.userId === viewerId)?.value ?? 0 : 0;
  return { score, upvotes, downvotes, userVote };
}

function savedBoardIdsForItem(type: StoredSavedItem['type'], itemId: string, viewerId?: string | null) {
  if (!viewerId) return [];
  return db.boards
    .filter((b) => {
      if (b.ownerId !== viewerId) return false;
      if (type === 'pin') return b.pinIds.includes(itemId);
      return (b.savedItems ?? []).some((s) => s.type === type && s.itemId === itemId);
    })
    .map((b) => b.id);
}

/* ---------- Auth & Sessions ---------- */

export function getUserBySessionToken(token: string | null | undefined): StoredUser | null {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const now = Date.now();
  const session = db.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= now) {
    db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
    persist();
    return null;
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user || user.suspended) return null;
  return user;
}

export function createSession(userId: string): string {
  const token = generateOpaqueToken();
  const tokenHash = hashToken(token);
  const now = Date.now();
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
  db.sessions.push({
    tokenHash,
    userId,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
  });
  persist();
  return token;
}

export function revokeSession(token: string) {
  const tokenHash = hashToken(token);
  db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
  persist();
}

export function registerUser(input: {
  email: string;
  password: string;
  username: string;
  displayName?: string;
}) {
  const email = input.email.trim().toLowerCase();
  const username = input.username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
  const displayName = (input.displayName || username).trim().slice(0, 60);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Please enter a valid email address.');
  }
  if (username.length < 3 || username.length > 30) {
    throw new Error('Username must be 3 to 30 characters (letters, numbers, ., _, -).');
  }
  if (input.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    throw new Error('An account with that email already exists.');
  }
  if (db.users.some((u) => u.username.toLowerCase() === username)) {
    throw new Error('That username is already taken.');
  }

  const user: StoredUser = {
    id: `u-${crypto.randomUUID().slice(0, 8)}`,
    email,
    username,
    displayName: displayName || username,
    bio: '',
    avatarUrl: null,
    passwordHash: hashPassword(input.password),
    role: 'user',
    suspended: false,
    reputation: 0,
    academicInterests: [],
    createdAt: new Date().toISOString(),
  };

  db.users.push(user);
  db.boards.push({
    id: `b-${crypto.randomUUID().slice(0, 8)}`,
    ownerId: user.id,
    name: 'Saved Inspiration',
    description: 'Your personal collection of favorite visual references and study notes.',
    isPublic: true,
    pinIds: [],
    savedItems: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  persist();

  const token = createSession(user.id);
  return { user: toPublicUser(user, user.id), token };
}

export function loginUser(emailRaw: string, password: string) {
  const email = emailRaw.trim().toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new Error('Invalid email or password.');
  }
  if (user.suspended) {
    throw new Error('This account has been suspended by an administrator.');
  }
  const token = createSession(user.id);
  return { user: toPublicUser(user, user.id), token };
}

export function requestPasswordReset(emailRaw: string): { resetCode: string } {
  const email = emailRaw.trim().toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    throw new Error('No account found with that email address.');
  }
  const code = generateResetCode();
  db.passwordResets = db.passwordResets.filter((r) => r.userId !== user.id || r.used);
  db.passwordResets.push({
    id: `pr-${crypto.randomUUID().slice(0, 8)}`,
    userId: user.id,
    codeHash: hashPassword(code),
    expiresAt: new Date(Date.now() + RESET_TTL_MS).toISOString(),
    used: false,
  });
  persist();
  return { resetCode: code };
}

export function confirmPasswordReset(emailRaw: string, codeRaw: string, newPassword: string) {
  const email = emailRaw.trim().toLowerCase();
  const code = codeRaw.trim().toUpperCase();
  if (newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    throw new Error('Invalid email or reset code.');
  }
  const reset = db.passwordResets.find(
    (r) => r.userId === user.id && !r.used && new Date(r.expiresAt).getTime() > Date.now()
  );
  if (!reset || !verifyPassword(code, reset.codeHash)) {
    throw new Error('Invalid or expired reset code.');
  }
  user.passwordHash = hashPassword(newPassword);
  reset.used = true;
  db.sessions = db.sessions.filter((s) => s.userId !== user.id);
  persist();
  return { ok: true };
}

export function updateProfile(
  userId: string,
  input: {
    displayName?: string;
    username?: string;
    bio?: string;
    avatarUrl?: string | null;
    academicInterests?: string[];
    themePreference?: 'light' | 'dark';
  }
) {
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error('User not found.');

  if (typeof input.displayName === 'string') {
    const trimmed = input.displayName.trim().slice(0, 60);
    if (trimmed.length >= 2) user.displayName = trimmed;
  }
  if (typeof input.username === 'string') {
    const nextUsername = input.username
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');
    if (nextUsername.length < 3 || nextUsername.length > 30) {
      throw new Error('Username must be 3 to 30 characters.');
    }
    if (db.users.some((u) => u.id !== userId && u.username.toLowerCase() === nextUsername)) {
      throw new Error('That username is already taken.');
    }
    user.username = nextUsername;
  }
  if (typeof input.bio === 'string') {
    user.bio = input.bio.trim().slice(0, 320);
  }
  if (Array.isArray(input.academicInterests)) {
    user.academicInterests = input.academicInterests
      .map((s) => String(s).trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 10);
  }
  if (input.avatarUrl === null) {
    user.avatarUrl = null;
  } else if (typeof input.avatarUrl === 'string' && isSafeAssetUrl(input.avatarUrl)) {
    user.avatarUrl = input.avatarUrl;
  }
  if (input.themePreference === 'light' || input.themePreference === 'dark') {
    user.themePreference = input.themePreference;
  }

  persist();
  return toPublicUser(user, userId);
}

/* ---------- Admin Setup / Passcode ---------- */

export function getAdminStatus() {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  const envConfigured = envPasscode.length > 0;
  const claimed = Boolean(db.adminPasscodeHash);
  return {
    envConfigured,
    claimed,
    needsClaim: !envConfigured && !claimed,
  };
}

export function claimOrUnlockAdmin(userId: string, passcodeRaw: string) {
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error('User not found.');
  const passcode = passcodeRaw.trim();
  if (passcode.length < 6) {
    throw new Error('Admin passcode must be at least 6 characters.');
  }

  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    if (!verifySecretConstantTime(passcode, envPasscode)) {
      throw new Error('Invalid administrator passcode.');
    }
    user.role = 'admin';
    persist();
    return toPublicUser(user, userId);
  }

  if (!db.adminPasscodeHash) {
    db.adminPasscodeHash = hashSecret(passcode);
    user.role = 'admin';
    persist();
    return toPublicUser(user, userId);
  }

  if (!verifyPassword(passcode, db.adminPasscodeHash)) {
    throw new Error('Invalid administrator passcode.');
  }
  user.role = 'admin';
  persist();
  return toPublicUser(user, userId);
}

/* ---------- Categories ---------- */

export function listCategories() {
  return db.categories.map((cat) => ({
    ...cat,
    pinCount: db.pins.filter((p) => p.categorySlug === cat.slug && p.visibility === 'public').length,
    questionCount: qList().filter((q) => q.categorySlug === cat.slug).length,
  }));
}

export function createCategory(nameRaw: string, descriptionRaw: string) {
  const name = nameRaw.trim().slice(0, 60);
  const description = descriptionRaw.trim().slice(0, 200);
  if (name.length < 2) throw new Error('Category name is required.');
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (!slug || db.categories.some((c) => c.slug === slug)) {
    throw new Error('A category with that name already exists.');
  }
  const cat: StoredCategory = {
    id: `cat-${crypto.randomUUID().slice(0, 8)}`,
    slug,
    name,
    description,
  };
  db.categories.push(cat);
  persist();
  return { ...cat, pinCount: 0, questionCount: 0 };
}

export function updateCategory(id: string, nameRaw?: string, descriptionRaw?: string) {
  const cat = db.categories.find((c) => c.id === id);
  if (!cat) throw new Error('Category not found.');
  if (typeof nameRaw === 'string' && nameRaw.trim().length >= 2) {
    cat.name = nameRaw.trim().slice(0, 60);
  }
  if (typeof descriptionRaw === 'string') {
    cat.description = descriptionRaw.trim().slice(0, 200);
  }
  persist();
  return {
    ...cat,
    pinCount: db.pins.filter((p) => p.categorySlug === cat.slug && p.visibility === 'public').length,
    questionCount: qList().filter((q) => q.categorySlug === cat.slug).length,
  };
}

export function deleteCategory(id: string) {
  const cat = db.categories.find((c) => c.id === id);
  if (!cat) throw new Error('Category not found.');
  db.categories = db.categories.filter((c) => c.id !== id);
  persist();
  return { ok: true };
}

/* ---------- Pins & Visual Discovery ---------- */

export function listPins(options: {
  q?: string;
  category?: string;
  sort?: 'trending' | 'latest';
  uploaderId?: string;
  viewerId?: string | null;
  includePrivate?: boolean;
  page?: number;
  limit?: number;
}) {
  const userMap = getUserMap();
  const catMap = getCategoryMap();
  const q = (options.q || '').trim().toLowerCase();
  const category = (options.category || '').trim().toLowerCase();
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(48, Math.max(1, options.limit || 12));

  let items = db.pins.filter((pin) => {
    const uploader = userMap.get(pin.uploaderId);
    if (uploader?.suspended && pin.uploaderId !== options.viewerId) return false;
    if (pin.visibility === 'private') {
      if (!options.viewerId || pin.uploaderId !== options.viewerId) return false;
      if (options.includePrivate === false) return false;
    }
    if (options.uploaderId && pin.uploaderId !== options.uploaderId) return false;
    if (category && category !== 'all' && pin.categorySlug !== category) return false;

    if (q) {
      const catName = catMap.get(pin.categorySlug)?.name.toLowerCase() ?? '';
      const haystack = [
        pin.title,
        pin.description,
        pin.categorySlug,
        catName,
        pin.tags.join(' '),
        uploader?.username ?? '',
        uploader?.displayName ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  if (options.sort === 'trending') {
    const likeCounts = new Map<string, number>();
    const saveCounts = new Map<string, number>();
    for (const l of db.likes) likeCounts.set(l.pinId, (likeCounts.get(l.pinId) ?? 0) + 1);
    for (const b of db.boards) {
      for (const pid of b.pinIds) saveCounts.set(pid, (saveCounts.get(pid) ?? 0) + 1);
    }
    items = [...items].sort((a, b) => {
      const scoreA = (likeCounts.get(a.id) ?? 0) * 2 + (saveCounts.get(a.id) ?? 0) * 3;
      const scoreB = (likeCounts.get(b.id) ?? 0) * 2 + (saveCounts.get(b.id) ?? 0) * 3;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  } else {
    items = [...items].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  const total = items.length;
  const start = (page - 1) * limit;
  const paged = items.slice(start, start + limit).map((pin) => toPinDto(pin, options.viewerId));

  return { items: paged, total, page, limit, hasMore: start + limit < total };
}

export function getPinDetail(pinId: string, viewerId?: string | null) {
  const pin = db.pins.find((p) => p.id === pinId);
  if (!pin) return null;
  if (pin.visibility === 'private' && pin.uploaderId !== viewerId) return null;
  const userMap = getUserMap();
  const comments = db.comments
    .filter((c) => c.pinId === pinId)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map((c) => ({
      id: c.id,
      pinId: c.pinId,
      userId: c.userId,
      author: compactUser(userMap.get(c.userId)),
      body: c.body,
      createdAt: c.createdAt,
    }));

  const pinTags = new Set(pin.tags.map((t) => t.toLowerCase()));
  const related = db.pins
    .filter((candidate) => candidate.id !== pin.id && candidate.visibility === 'public')
    .map((candidate) => {
      let score = 0;
      if (candidate.categorySlug === pin.categorySlug) score += 3;
      for (const tag of candidate.tags) {
        if (pinTags.has(tag.toLowerCase())) score += 2;
      }
      if (candidate.uploaderId === pin.uploaderId) score += 1;
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => toPinDto(x.candidate, viewerId));

  return { pin: toPinDto(pin, viewerId), comments, related };
}

export function createPin(
  uploaderId: string,
  input: {
    title: string;
    description?: string;
    imageUrl: string;
    aspectRatio?: StoredPin['aspectRatio'];
    categorySlug: string;
    tags?: string[];
    visibility?: 'public' | 'private';
  }
) {
  const title = input.title.trim().slice(0, 120);
  if (title.length < 2) throw new Error('Title is required.');
  if (!isSafeAssetUrl(input.imageUrl)) throw new Error('Invalid image URL.');
  const allowedRatios: StoredPin['aspectRatio'][] = ['3/4', '2/3', '4/3', '1/1', '16/9', '4/5'];
  const aspectRatio = allowedRatios.includes(input.aspectRatio as StoredPin['aspectRatio'])
    ? (input.aspectRatio as StoredPin['aspectRatio'])
    : '3/4';
  const cat = db.categories.find((c) => c.slug === input.categorySlug);
  const categorySlug = cat ? cat.slug : db.categories[0]?.slug ?? 'photography';
  const tags = Array.isArray(input.tags)
    ? input.tags
        .map((t) => String(t).trim().toLowerCase().slice(0, 32))
        .filter(Boolean)
        .slice(0, 12)
    : [];
  const now = new Date().toISOString();
  const pin: StoredPin = {
    id: `p-${crypto.randomUUID().slice(0, 8)}`,
    title,
    description: (input.description || '').trim().slice(0, 1000),
    imageUrl: input.imageUrl,
    aspectRatio,
    categorySlug,
    tags,
    visibility: input.visibility === 'private' ? 'private' : 'public',
    uploaderId,
    createdAt: now,
    updatedAt: now,
  };
  db.pins.unshift(pin);
  persist();
  return toPinDto(pin, uploaderId);
}

export function updatePin(
  pinId: string,
  actorId: string,
  isAdmin: boolean,
  input: {
    title?: string;
    description?: string;
    categorySlug?: string;
    tags?: string[];
    visibility?: 'public' | 'private';
  }
) {
  const pin = db.pins.find((p) => p.id === pinId);
  if (!pin) throw new Error('Photograph not found.');
  if (pin.uploaderId !== actorId && !isAdmin) throw new Error('Not authorized to edit this photograph.');

  if (typeof input.title === 'string' && input.title.trim().length >= 2) {
    pin.title = input.title.trim().slice(0, 120);
  }
  if (typeof input.description === 'string') {
    pin.description = input.description.trim().slice(0, 1000);
  }
  if (typeof input.categorySlug === 'string' && db.categories.some((c) => c.slug === input.categorySlug)) {
    pin.categorySlug = input.categorySlug;
  }
  if (Array.isArray(input.tags)) {
    pin.tags = input.tags
      .map((t) => String(t).trim().toLowerCase().slice(0, 32))
      .filter(Boolean)
      .slice(0, 12);
  }
  if (input.visibility === 'public' || input.visibility === 'private') {
    pin.visibility = input.visibility;
  }
  pin.updatedAt = new Date().toISOString();
  persist();
  return toPinDto(pin, actorId);
}

export function deletePin(pinId: string, actorId: string, isAdmin: boolean) {
  const pin = db.pins.find((p) => p.id === pinId);
  if (!pin) throw new Error('Photograph not found.');
  if (pin.uploaderId !== actorId && !isAdmin) throw new Error('Not authorized to delete this photograph.');

  if (pin.imageUrl.startsWith('/api/uploads/')) {
    const filename = pin.imageUrl.replace('/api/uploads/', '');
    const resolved = resolveSafeUploadPath(filename);
    if (resolved) {
      try {
        fs.unlinkSync(resolved);
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  db.pins = db.pins.filter((p) => p.id !== pinId);
  db.likes = db.likes.filter((l) => l.pinId !== pinId);
  db.comments = db.comments.filter((c) => c.pinId !== pinId);
  db.reports = db.reports.filter((r) => !(r.pinId === pinId || (r.targetType === 'pin' && r.targetId === pinId)));
  db.notifications = db.notifications.filter((n) => n.pinId !== pinId);
  for (const board of db.boards) {
    board.pinIds = board.pinIds.filter((id) => id !== pinId);
  }
  persist();
  return { ok: true };
}

/* ---------- Likes, Comments, Reports ---------- */

export function toggleLike(pinId: string, userId: string) {
  const pin = db.pins.find((p) => p.id === pinId);
  if (!pin) throw new Error('Photograph not found.');
  if (pin.visibility === 'private' && pin.uploaderId !== userId) {
    throw new Error('Cannot like a private photograph.');
  }
  const actor = db.users.find((u) => u.id === userId);
  const existingIdx = db.likes.findIndex((l) => l.pinId === pinId && l.userId === userId);
  let liked: boolean;
  if (existingIdx >= 0) {
    db.likes.splice(existingIdx, 1);
    liked = false;
    if (pin.uploaderId !== userId) adjustReputation(pin.uploaderId, -5);
  } else {
    db.likes.push({ userId, pinId, createdAt: new Date().toISOString() });
    liked = true;
    if (pin.uploaderId !== userId) adjustReputation(pin.uploaderId, 5);
    addNotification({
      recipientId: pin.uploaderId,
      actorId: userId,
      type: 'like',
      pinId,
      targetType: 'pin',
      targetId: pinId,
      message: `${actor?.displayName || 'Someone'} liked "${pin.title}"`,
    });
  }
  persist();
  return { liked, likesCount: db.likes.filter((l) => l.pinId === pinId).length };
}

export function addComment(pinId: string, userId: string, bodyRaw: string) {
  const pin = db.pins.find((p) => p.id === pinId);
  if (!pin) throw new Error('Photograph not found.');
  const body = bodyRaw.trim().slice(0, 600);
  if (!body) throw new Error('Comment cannot be empty.');
  const actor = db.users.find((u) => u.id === userId);
  const comment = {
    id: `c-${crypto.randomUUID().slice(0, 8)}`,
    pinId,
    userId,
    body,
    createdAt: new Date().toISOString(),
  };
  db.comments.push(comment);
  addNotification({
    recipientId: pin.uploaderId,
    actorId: userId,
    type: 'comment',
    pinId,
    targetType: 'pin',
    targetId: pinId,
    message: `${actor?.displayName || 'Someone'} commented on "${pin.title}"`,
  });
  persist();
  return { ...comment, author: compactUser(actor) };
}

export function deleteComment(commentId: string, actorId: string, isAdmin: boolean) {
  const comment = db.comments.find((c) => c.id === commentId);
  if (!comment) throw new Error('Comment not found.');
  if (comment.userId !== actorId && !isAdmin) throw new Error('Not authorized to delete this comment.');
  db.comments = db.comments.filter((c) => c.id !== commentId);
  persist();
  return { ok: true };
}

export function reportContent(
  targetType: 'pin' | 'question' | 'answer' | 'brainstorm' | 'thought',
  targetId: string,
  reporterId: string,
  reasonRaw: string
) {
  const reason = reasonRaw.trim().slice(0, 300);
  if (reason.length < 3) throw new Error('Please describe the issue.');
  if (targetType === 'pin' && !db.pins.some((p) => p.id === targetId)) {
    throw new Error('Photograph not found.');
  }
  if (targetType === 'question' && !qList().some((q) => q.id === targetId)) {
    throw new Error('Question not found.');
  }
  if (targetType === 'answer' && !aList().some((a) => a.id === targetId)) {
    throw new Error('Answer not found.');
  }
  if (targetType === 'brainstorm' && !bsList().some((s) => s.id === targetId)) {
    throw new Error('Brainstorm session not found.');
  }
  if (targetType === 'thought' && !thList().some((t) => t.id === targetId)) {
    throw new Error('Thought post not found.');
  }
  const report = {
    id: `r-${crypto.randomUUID().slice(0, 8)}`,
    pinId: targetType === 'pin' ? targetId : '',
    targetType,
    targetId,
    reporterId,
    reason,
    status: 'open' as const,
    createdAt: new Date().toISOString(),
  };
  db.reports.unshift(report);
  persist();
  return report;
}

export function reportPin(pinId: string, reporterId: string, reasonRaw: string) {
  return reportContent('pin', pinId, reporterId, reasonRaw);
}

/* ---------- Questions & Answers ---------- */

function toQuestionDto(q: NonNullable<DatabaseState['questions']>[number], viewerId?: string | null) {
  const userMap = getUserMap();
  const catMap = getCategoryMap();
  const comMap = new Map(cList().map((c) => [c.id, c]));
  const votes = voteSummary('question', q.id, viewerId);
  const answers = aList().filter((a) => a.questionId === q.id);
  const community = q.communityId ? comMap.get(q.communityId) : null;

  return {
    id: q.id,
    title: q.title,
    body: q.body,
    categorySlug: q.categorySlug,
    categoryName: catMap.get(q.categorySlug)?.name ?? q.categorySlug,
    tags: q.tags,
    attachments: q.attachments.filter((a) => isSafeAssetUrl(a.url)),
    authorId: q.authorId,
    author: compactUser(userMap.get(q.authorId)),
    communityId: q.communityId ?? null,
    communityName: community?.name ?? null,
    communitySlug: community?.slug ?? null,
    acceptedAnswerId: q.acceptedAnswerId ?? null,
    answersCount: answers.length,
    viewsCount: q.viewsCount,
    voteScore: votes.score,
    userVote: votes.userVote,
    savedBoardIds: savedBoardIdsForItem('question', q.id, viewerId),
    isDemo: Boolean(q.isDemo),
    createdAt: q.createdAt,
    updatedAt: q.updatedAt,
  };
}

export function listQuestions(options: {
  q?: string;
  category?: string;
  communityId?: string;
  authorId?: string;
  sort?: 'recent' | 'popular' | 'unanswered';
  viewerId?: string | null;
}) {
  const qText = (options.q || '').trim().toLowerCase();
  const catMap = getCategoryMap();
  const userMap = getUserMap();

  let items = qList().filter((q) => {
    const author = userMap.get(q.authorId);
    if (author?.suspended && q.authorId !== options.viewerId) return false;
    if (options.category && options.category !== 'all' && q.categorySlug !== options.category) return false;
    if (options.communityId && q.communityId !== options.communityId) return false;
    if (options.authorId && q.authorId !== options.authorId) return false;
    if (options.sort === 'unanswered' && aList().some((a) => a.questionId === q.id)) return false;
    if (qText) {
      const catName = catMap.get(q.categorySlug)?.name.toLowerCase() ?? '';
      const haystack = [q.title, q.body, q.tags.join(' '), catName, author?.username ?? '', author?.displayName ?? '']
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(qText)) return false;
    }
    return true;
  });

  const dtos = items.map((item) => toQuestionDto(item, options.viewerId));
  if (options.sort === 'popular') {
    dtos.sort((a, b) => b.voteScore * 2 + b.answersCount - (a.voteScore * 2 + a.answersCount));
  } else {
    dtos.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  return dtos;
}

export function getQuestionDetail(
  questionId: string,
  viewerId?: string | null,
  answerSort: 'relevance' | 'votes' | 'date' = 'relevance'
) {
  const q = qList().find((item) => item.id === questionId);
  if (!q) return null;
  q.viewsCount += 1;
  persist();

  const userMap = getUserMap();
  const qComments = tcList()
    .filter((c) => c.parentType === 'question' && c.parentId === q.id)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map((c) => ({
      id: c.id,
      parentType: c.parentType,
      parentId: c.parentId,
      questionId: c.questionId,
      authorId: c.authorId,
      author: compactUser(userMap.get(c.authorId)),
      body: c.body,
      createdAt: c.createdAt,
    }));

  const answers = aList()
    .filter((a) => a.questionId === q.id)
    .map((a) => {
      const votes = voteSummary('answer', a.id, viewerId);
      const comments = tcList()
        .filter((c) => c.parentType === 'answer' && c.parentId === a.id)
        .sort((x, y) => new Date(x.createdAt).getTime() - new Date(y.createdAt).getTime())
        .map((c) => ({
          id: c.id,
          parentType: c.parentType,
          parentId: c.parentId,
          questionId: c.questionId,
          authorId: c.authorId,
          author: compactUser(userMap.get(c.authorId)),
          body: c.body,
          createdAt: c.createdAt,
        }));
      return {
        id: a.id,
        questionId: a.questionId,
        authorId: a.authorId,
        author: compactUser(userMap.get(a.authorId)),
        body: a.body,
        attachments: a.attachments.filter((att) => isSafeAssetUrl(att.url)),
        isAccepted: a.isAccepted || q.acceptedAnswerId === a.id,
        voteScore: votes.score,
        upvotes: votes.upvotes,
        downvotes: votes.downvotes,
        userVote: votes.userVote,
        savedBoardIds: savedBoardIdsForItem('answer', a.id, viewerId),
        comments,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
      };
    });

  if (answerSort === 'votes') {
    answers.sort((a, b) => b.voteScore - a.voteScore || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } else if (answerSort === 'date') {
    answers.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } else {
    // relevance: accepted first, then vote score + comments
    answers.sort((a, b) => {
      if (a.isAccepted !== b.isAccepted) return a.isAccepted ? -1 : 1;
      const relA = a.voteScore * 3 + a.comments.length;
      const relB = b.voteScore * 3 + b.comments.length;
      if (relB !== relA) return relB - relA;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  return {
    question: toQuestionDto(q, viewerId),
    comments: qComments,
    answers,
  };
}

export function createQuestion(
  authorId: string,
  input: {
    title: string;
    body: string;
    categorySlug: string;
    tags?: string[];
    communityId?: string | null;
    attachments?: StoredAttachment[];
  }
) {
  const title = input.title.trim().slice(0, 180);
  const body = input.body.trim().slice(0, 6000);
  if (title.length < 5) throw new Error('Question title must be at least 5 characters.');
  if (body.length < 10) throw new Error('Please provide more detail in your question.');
  const cat = db.categories.find((c) => c.slug === input.categorySlug);
  const categorySlug = cat ? cat.slug : db.categories[0]?.slug ?? 'architecture';
  const tags = Array.isArray(input.tags)
    ? input.tags.map((t) => String(t).trim().toLowerCase().slice(0, 32)).filter(Boolean).slice(0, 10)
    : [];
  const attachments = Array.isArray(input.attachments)
    ? input.attachments.filter((a) => a && isSafeAssetUrl(a.url)).slice(0, 5)
    : [];
  const communityId =
    input.communityId && cList().some((c) => c.id === input.communityId) ? input.communityId : null;
  const now = new Date().toISOString();

  const question = {
    id: `q-${crypto.randomUUID().slice(0, 8)}`,
    title,
    body,
    categorySlug,
    tags,
    attachments,
    authorId,
    communityId,
    acceptedAnswerId: null,
    viewsCount: 1,
    createdAt: now,
    updatedAt: now,
  };
  qList().unshift(question);
  adjustReputation(authorId, 2);
  persist();
  return toQuestionDto(question, authorId);
}

export function deleteQuestion(questionId: string, actorId: string, isAdmin: boolean) {
  const q = qList().find((item) => item.id === questionId);
  if (!q) throw new Error('Question not found.');
  if (q.authorId !== actorId && !isAdmin) throw new Error('Not authorized to delete this question.');
  db.questions = qList().filter((item) => item.id !== questionId);
  const removedAnswerIds = new Set(aList().filter((a) => a.questionId === questionId).map((a) => a.id));
  db.answers = aList().filter((a) => a.questionId !== questionId);
  db.threadComments = tcList().filter((c) => c.questionId !== questionId);
  db.votes = vList().filter(
    (v) =>
      !(v.targetType === 'question' && v.targetId === questionId) &&
      !(v.targetType === 'answer' && removedAnswerIds.has(v.targetId))
  );
  persist();
  return { ok: true };
}

export function createAnswer(
  questionId: string,
  authorId: string,
  input: { body: string; attachments?: StoredAttachment[] }
) {
  const q = qList().find((item) => item.id === questionId);
  if (!q) throw new Error('Question not found.');
  const body = input.body.trim().slice(0, 8000);
  if (body.length < 5) throw new Error('Answer must be at least 5 characters.');
  const attachments = Array.isArray(input.attachments)
    ? input.attachments.filter((a) => a && isSafeAssetUrl(a.url)).slice(0, 5)
    : [];
  const actor = db.users.find((u) => u.id === authorId);
  const now = new Date().toISOString();
  const answer = {
    id: `a-${crypto.randomUUID().slice(0, 8)}`,
    questionId,
    authorId,
    body,
    attachments,
    isAccepted: false,
    createdAt: now,
    updatedAt: now,
  };
  aList().push(answer);
  q.updatedAt = now;
  addNotification({
    recipientId: q.authorId,
    actorId: authorId,
    type: 'answer',
    targetType: 'question',
    targetId: q.id,
    message: `${actor?.displayName || 'Someone'} answered "${q.title}"`,
  });
  persist();
  return {
    ...answer,
    author: compactUser(actor),
    voteScore: 0,
    upvotes: 0,
    downvotes: 0,
    userVote: 0,
    savedBoardIds: [],
    comments: [],
  };
}

export function acceptAnswer(questionId: string, answerId: string, actorId: string) {
  const q = qList().find((item) => item.id === questionId);
  if (!q) throw new Error('Question not found.');
  if (q.authorId !== actorId) throw new Error('Only the question author can accept an answer.');
  const target = aList().find((a) => a.id === answerId && a.questionId === questionId);
  if (!target) throw new Error('Answer not found.');

  for (const ans of aList().filter((a) => a.questionId === questionId)) {
    if (ans.isAccepted && ans.id !== answerId) {
      ans.isAccepted = false;
      adjustReputation(ans.authorId, -15);
    }
  }
  const toggledOn = !target.isAccepted;
  target.isAccepted = toggledOn;
  q.acceptedAnswerId = toggledOn ? target.id : null;
  if (toggledOn) {
    if (target.authorId !== actorId) adjustReputation(target.authorId, 15);
    const actor = db.users.find((u) => u.id === actorId);
    addNotification({
      recipientId: target.authorId,
      actorId,
      type: 'accepted',
      targetType: 'question',
      targetId: q.id,
      message: `${actor?.displayName || 'Someone'} accepted your answer on "${q.title}"`,
    });
  } else if (target.authorId !== actorId) {
    adjustReputation(target.authorId, -15);
  }
  persist();
  return { acceptedAnswerId: q.acceptedAnswerId };
}

export function addThreadComment(
  questionId: string,
  parentType: 'question' | 'answer',
  parentId: string,
  authorId: string,
  bodyRaw: string
) {
  const q = qList().find((item) => item.id === questionId);
  if (!q) throw new Error('Question not found.');
  const body = bodyRaw.trim().slice(0, 600);
  if (!body) throw new Error('Comment cannot be empty.');
  const actor = db.users.find((u) => u.id === authorId);

  let recipientId = q.authorId;
  if (parentType === 'answer') {
    const ans = aList().find((a) => a.id === parentId && a.questionId === questionId);
    if (!ans) throw new Error('Answer not found.');
    recipientId = ans.authorId;
  }

  const comment = {
    id: `tc-${crypto.randomUUID().slice(0, 8)}`,
    parentType,
    parentId,
    questionId,
    authorId,
    body,
    createdAt: new Date().toISOString(),
  };
  tcList().push(comment);
  addNotification({
    recipientId,
    actorId: authorId,
    type: 'answer_comment',
    targetType: 'question',
    targetId: q.id,
    message: `${actor?.displayName || 'Someone'} commented on "${q.title}"`,
  });
  persist();
  return { ...comment, author: compactUser(actor) };
}

export function castVote(
  userId: string,
  targetType: 'question' | 'answer' | 'brainstorm_idea',
  targetId: string,
  value: 1 | -1
) {
  let authorId = '';
  let linkTargetType: 'question' | 'brainstorm' = 'question';
  let linkTargetId = targetId;
  let label = 'your post';

  if (targetType === 'question') {
    const q = qList().find((item) => item.id === targetId);
    if (!q) throw new Error('Question not found.');
    authorId = q.authorId;
    linkTargetType = 'question';
    linkTargetId = q.id;
    label = `"${q.title}"`;
  } else if (targetType === 'answer') {
    const a = aList().find((item) => item.id === targetId);
    if (!a) throw new Error('Answer not found.');
    authorId = a.authorId;
    linkTargetType = 'question';
    linkTargetId = a.questionId;
    label = 'your answer';
  } else {
    const idea = biList().find((item) => item.id === targetId);
    if (!idea) throw new Error('Idea not found.');
    authorId = idea.authorId;
    linkTargetType = 'brainstorm';
    linkTargetId = idea.sessionId;
    label = `"${idea.title}"`;
  }

  const existing = vList().find(
    (v) => v.userId === userId && v.targetType === targetType && v.targetId === targetId
  );

  const repFor = (val: 1 | -1) => {
    if (targetType === 'answer') return val === 1 ? 10 : -2;
    return val === 1 ? 5 : -1;
  };

  if (existing) {
    if (authorId !== userId) adjustReputation(authorId, -repFor(existing.value));
    if (existing.value === value) {
      db.votes = vList().filter((v) => v !== existing);
    } else {
      existing.value = value;
      if (authorId !== userId) adjustReputation(authorId, repFor(value));
    }
  } else {
    vList().push({
      userId,
      targetType,
      targetId,
      value,
      createdAt: new Date().toISOString(),
    });
    if (authorId !== userId) {
      adjustReputation(authorId, repFor(value));
      if (value === 1) {
        const actor = db.users.find((u) => u.id === userId);
        addNotification({
          recipientId: authorId,
          actorId: userId,
          type: 'vote',
          targetType: linkTargetType,
          targetId: linkTargetId,
          message: `${actor?.displayName || 'Someone'} upvoted ${label}`,
        });
      }
    }
  }

  persist();
  return voteSummary(targetType, targetId, userId);
}

/* ---------- Brainstorm Sessions ---------- */

function toPollDto(poll: StoredPollItem, viewerId?: string | null) {
  const userMap = getUserMap();
  const totalVotes = poll.options.reduce((sum, o) => sum + o.voterIds.length, 0);
  const userOptionId = viewerId
    ? poll.options.find((o) => o.voterIds.includes(viewerId))?.id ?? null
    : null;
  return {
    id: poll.id,
    question: poll.question,
    authorId: poll.authorId,
    author: compactUser(userMap.get(poll.authorId)),
    totalVotes,
    userOptionId,
    options: poll.options.map((o) => ({
      id: o.id,
      text: o.text,
      votesCount: o.voterIds.length,
      percentage: totalVotes > 0 ? Math.round((o.voterIds.length / totalVotes) * 100) : 0,
    })),
    createdAt: poll.createdAt,
  };
}

function toBrainstormSummary(
  session: NonNullable<DatabaseState['brainstormSessions']>[number],
  viewerId?: string | null
) {
  const userMap = getUserMap();
  const catMap = getCategoryMap();
  const comMap = new Map(cList().map((c) => [c.id, c]));
  const ideas = biList().filter((i) => i.sessionId === session.id);
  const participantIds = new Set<string>([session.authorId]);
  for (const idea of ideas) participantIds.add(idea.authorId);
  for (const r of brList().filter((x) => x.sessionId === session.id)) participantIds.add(r.authorId);
  const invitedUserIds = Array.isArray(session.invitedUserIds) ? session.invitedUserIds : [];
  for (const uid of invitedUserIds) participantIds.add(uid);

  const community = session.communityId ? comMap.get(session.communityId) : null;
  const pinnedIdeaIds = Array.isArray(session.pinnedIdeaIds) ? session.pinnedIdeaIds : [];

  return {
    id: session.id,
    title: session.title,
    prompt: session.prompt,
    categorySlug: session.categorySlug,
    categoryName: catMap.get(session.categorySlug)?.name ?? session.categorySlug,
    tags: session.tags,
    communityId: session.communityId ?? null,
    communityName: community?.name ?? null,
    authorId: session.authorId,
    author: compactUser(userMap.get(session.authorId)),
    status: session.status,
    ideasCount: ideas.length,
    participantsCount: participantIds.size,
    invitedUserIds,
    invitedUsers: invitedUserIds.map((uid) => compactUser(userMap.get(uid))).filter((u) => u.id !== 'deleted'),
    attachments: (session.attachments ?? []).filter((a) => isSafeAssetUrl(a.url)),
    pinnedIdeaIds,
    pinnedCount: pinnedIdeaIds.length,
    pollsCount: (session.polls ?? []).length,
    savedBoardIds: savedBoardIdsForItem('brainstorm', session.id, viewerId),
    isDemo: Boolean(session.isDemo),
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}

export function listBrainstormSessions(options: {
  q?: string;
  category?: string;
  communityId?: string;
  viewerId?: string | null;
}) {
  const qText = (options.q || '').trim().toLowerCase();
  return bsList()
    .filter((s) => {
      if (options.category && options.category !== 'all' && s.categorySlug !== options.category) return false;
      if (options.communityId && s.communityId !== options.communityId) return false;
      if (qText) {
        const hay = [s.title, s.prompt, s.tags.join(' ')].join(' ').toLowerCase();
        if (!hay.includes(qText)) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map((s) => toBrainstormSummary(s, options.viewerId));
}

export function getBrainstormDetail(sessionId: string, viewerId?: string | null) {
  const session = bsList().find((s) => s.id === sessionId);
  if (!session) return null;
  const userMap = getUserMap();
  const pinnedSet = new Set(session.pinnedIdeaIds ?? []);
  const ideas = biList()
    .filter((i) => i.sessionId === sessionId)
    .map((i) => {
      const votes = voteSummary('brainstorm_idea', i.id, viewerId);
      const replies = brList()
        .filter((r) => r.ideaId === i.id)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .map((r) => ({
          id: r.id,
          ideaId: r.ideaId,
          sessionId: r.sessionId,
          authorId: r.authorId,
          author: compactUser(userMap.get(r.authorId)),
          body: r.body,
          createdAt: r.createdAt,
        }));
      return {
        ...i,
        attachments: (i.attachments ?? []).filter((a) => isSafeAssetUrl(a.url)),
        isPinned: pinnedSet.has(i.id),
        author: compactUser(userMap.get(i.authorId)),
        voteScore: votes.score,
        userVote: votes.userVote,
        replies,
      };
    })
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return b.voteScore - a.voteScore || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const polls = (session.polls ?? [])
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((p) => toPollDto(p, viewerId));

  return {
    session: toBrainstormSummary(session, viewerId),
    ideas,
    polls,
  };
}

export function createBrainstormSession(
  authorId: string,
  input: {
    title: string;
    prompt: string;
    categorySlug: string;
    tags?: string[];
    communityId?: string | null;
    attachments?: StoredAttachment[];
    invitedUserIds?: string[];
  }
) {
  const title = input.title.trim().slice(0, 160);
  const prompt = input.prompt.trim().slice(0, 2000);
  if (title.length < 4) throw new Error('Session title is required.');
  if (prompt.length < 10) throw new Error('Please describe the problem or topic clearly.');
  const cat = db.categories.find((c) => c.slug === input.categorySlug);
  const categorySlug = cat ? cat.slug : db.categories[0]?.slug ?? 'architecture';
  const tags = Array.isArray(input.tags)
    ? input.tags.map((t) => String(t).trim().toLowerCase().slice(0, 32)).filter(Boolean).slice(0, 10)
    : [];
  const communityId =
    input.communityId && cList().some((c) => c.id === input.communityId) ? input.communityId : null;
  const attachments = Array.isArray(input.attachments)
    ? input.attachments.filter((a) => a && isSafeAssetUrl(a.url)).slice(0, 6)
    : [];
  const validUserIds = new Set(db.users.map((u) => u.id));
  const invitedUserIds = Array.isArray(input.invitedUserIds)
    ? Array.from(new Set(input.invitedUserIds.filter((id) => validUserIds.has(id) && id !== authorId))).slice(0, 20)
    : [];
  const now = new Date().toISOString();
  const session = {
    id: `bs-${crypto.randomUUID().slice(0, 8)}`,
    title,
    prompt,
    categorySlug,
    tags,
    communityId,
    authorId,
    status: 'open' as const,
    attachments,
    invitedUserIds,
    pinnedIdeaIds: [],
    polls: [],
    createdAt: now,
    updatedAt: now,
  };
  bsList().unshift(session);
  adjustReputation(authorId, 3);
  const actor = db.users.find((u) => u.id === authorId);
  for (const uid of invitedUserIds) {
    addNotification({
      recipientId: uid,
      actorId: authorId,
      type: 'brainstorm',
      targetType: 'brainstorm',
      targetId: session.id,
      message: `${actor?.displayName || 'Someone'} invited you to Thinkspace "${session.title}"`,
    });
  }
  persist();
  return toBrainstormSummary(session, authorId);
}

export function updateBrainstormStatus(sessionId: string, actorId: string, isAdmin: boolean, status: 'open' | 'synthesized') {
  const session = bsList().find((s) => s.id === sessionId);
  if (!session) throw new Error('Session not found.');
  if (session.authorId !== actorId && !isAdmin) throw new Error('Only the session host can update status.');
  session.status = status;
  session.updatedAt = new Date().toISOString();
  persist();
  return toBrainstormSummary(session, actorId);
}

export function deleteBrainstormSession(sessionId: string, actorId: string, isAdmin: boolean) {
  const session = bsList().find((s) => s.id === sessionId);
  if (!session) throw new Error('Session not found.');
  if (session.authorId !== actorId && !isAdmin) throw new Error('Not authorized to delete this session.');
  const ideaIds = new Set(biList().filter((i) => i.sessionId === sessionId).map((i) => i.id));
  db.brainstormSessions = bsList().filter((s) => s.id !== sessionId);
  db.brainstormIdeas = biList().filter((i) => i.sessionId !== sessionId);
  db.brainstormReplies = brList().filter((r) => r.sessionId !== sessionId);
  db.votes = vList().filter((v) => !(v.targetType === 'brainstorm_idea' && ideaIds.has(v.targetId)));
  persist();
  return { ok: true };
}

export function inviteToThinkspace(sessionId: string, actorId: string, targetUserId: string) {
  const session = bsList().find((s) => s.id === sessionId);
  if (!session) throw new Error('Thinkspace session not found.');
  const target = db.users.find((u) => u.id === targetUserId && !u.suspended);
  if (!target) throw new Error('Member not found.');
  if (!Array.isArray(session.invitedUserIds)) session.invitedUserIds = [];
  if (!session.invitedUserIds.includes(targetUserId) && targetUserId !== session.authorId) {
    session.invitedUserIds.push(targetUserId);
    session.updatedAt = new Date().toISOString();
    const actor = db.users.find((u) => u.id === actorId);
    addNotification({
      recipientId: targetUserId,
      actorId,
      type: 'brainstorm',
      targetType: 'brainstorm',
      targetId: session.id,
      message: `${actor?.displayName || 'Someone'} invited you to Thinkspace "${session.title}"`,
    });
    persist();
  }
  return toBrainstormSummary(session, actorId);
}

export function createThinkspacePoll(
  sessionId: string,
  authorId: string,
  input: { question: string; options: string[] }
) {
  const session = bsList().find((s) => s.id === sessionId);
  if (!session) throw new Error('Thinkspace session not found.');
  const question = input.question.trim().slice(0, 200);
  if (question.length < 4) throw new Error('Poll question must be at least 4 characters.');
  const opts = (input.options ?? [])
    .map((o) => String(o).trim().slice(0, 100))
    .filter(Boolean)
    .slice(0, 6);
  if (opts.length < 2) throw new Error('Please provide at least two poll options.');
  const poll: StoredPollItem = {
    id: `tsp-${crypto.randomUUID().slice(0, 8)}`,
    question,
    authorId,
    options: opts.map((text, idx) => ({ id: `opt-${idx + 1}`, text, voterIds: [] })),
    createdAt: new Date().toISOString(),
  };
  if (!Array.isArray(session.polls)) session.polls = [];
  session.polls.unshift(poll);
  session.updatedAt = poll.createdAt;
  persist();
  return toPollDto(poll, authorId);
}

export function voteThinkspacePoll(sessionId: string, pollId: string, optionId: string, userId: string) {
  const session = bsList().find((s) => s.id === sessionId);
  if (!session) throw new Error('Thinkspace session not found.');
  const poll = (session.polls ?? []).find((p) => p.id === pollId);
  if (!poll) throw new Error('Poll not found.');
  const option = poll.options.find((o) => o.id === optionId);
  if (!option) throw new Error('Option not found.');
  for (const o of poll.options) {
    o.voterIds = o.voterIds.filter((id) => id !== userId);
  }
  option.voterIds.push(userId);
  persist();
  return toPollDto(poll, userId);
}

export function togglePinThinkspaceFinding(
  sessionId: string,
  ideaId: string,
  actorId: string,
  isAdmin: boolean
) {
  const session = bsList().find((s) => s.id === sessionId);
  if (!session) throw new Error('Thinkspace session not found.');
  const isInvited = (session.invitedUserIds ?? []).includes(actorId);
  if (session.authorId !== actorId && !isAdmin && !isInvited) {
    throw new Error('Only the session host or invited members can pin findings.');
  }
  const idea = biList().find((i) => i.id === ideaId && i.sessionId === sessionId);
  if (!idea) throw new Error('Idea not found.');
  if (!Array.isArray(session.pinnedIdeaIds)) session.pinnedIdeaIds = [];
  let isPinned = false;
  if (session.pinnedIdeaIds.includes(ideaId)) {
    session.pinnedIdeaIds = session.pinnedIdeaIds.filter((id) => id !== ideaId);
  } else {
    session.pinnedIdeaIds.push(ideaId);
    isPinned = true;
  }
  session.updatedAt = new Date().toISOString();
  persist();
  return { isPinned, pinnedIdeaIds: session.pinnedIdeaIds };
}

export function addBrainstormIdea(
  sessionId: string,
  authorId: string,
  input: { title: string; body: string; approach: BrainstormApproach; attachments?: StoredAttachment[] }
) {
  const session = bsList().find((s) => s.id === sessionId);
  if (!session) throw new Error('Session not found.');
  const title = input.title.trim().slice(0, 120);
  const body = input.body.trim().slice(0, 2000);
  if (title.length < 3 || body.length < 5) {
    throw new Error('Please provide a title and description for your idea.');
  }
  const allowedApproaches: BrainstormApproach[] = ['proposal', 'evidence', 'critique', 'synthesis'];
  const approach = allowedApproaches.includes(input.approach) ? input.approach : 'proposal';
  const attachments = Array.isArray(input.attachments)
    ? input.attachments.filter((a) => a && isSafeAssetUrl(a.url)).slice(0, 5)
    : [];
  const now = new Date().toISOString();
  const idea = {
    id: `bi-${crypto.randomUUID().slice(0, 8)}`,
    sessionId,
    authorId,
    approach,
    title,
    body,
    attachments,
    createdAt: now,
  };
  biList().unshift(idea);
  session.updatedAt = now;
  const actor = db.users.find((u) => u.id === authorId);
  addNotification({
    recipientId: session.authorId,
    actorId: authorId,
    type: 'brainstorm',
    targetType: 'brainstorm',
    targetId: session.id,
    message: `${actor?.displayName || 'Someone'} shared an idea on "${session.title}"`,
  });
  persist();
  return {
    ...idea,
    isPinned: false,
    author: compactUser(actor),
    voteScore: 0,
    userVote: 0,
    replies: [],
  };
}

export function addBrainstormReply(sessionId: string, ideaId: string, authorId: string, bodyRaw: string) {
  const idea = biList().find((i) => i.id === ideaId && i.sessionId === sessionId);
  if (!idea) throw new Error('Idea not found.');
  const body = bodyRaw.trim().slice(0, 600);
  if (!body) throw new Error('Reply cannot be empty.');
  const actor = db.users.find((u) => u.id === authorId);
  const reply = {
    id: `br-${crypto.randomUUID().slice(0, 8)}`,
    ideaId,
    sessionId,
    authorId,
    body,
    createdAt: new Date().toISOString(),
  };
  brList().push(reply);
  addNotification({
    recipientId: idea.authorId,
    actorId: authorId,
    type: 'brainstorm',
    targetType: 'brainstorm',
    targetId: sessionId,
    message: `${actor?.displayName || 'Someone'} replied to your idea "${idea.title}"`,
  });
  persist();
  return { ...reply, author: compactUser(actor) };
}

/* ---------- Subject Communities ---------- */

function toCommunityDto(
  com: NonNullable<DatabaseState['communities']>[number],
  viewerId?: string | null
) {
  const catMap = getCategoryMap();
  const membersCount = cmList().filter((m) => m.communityId === com.id).length;
  const isMember = viewerId
    ? cmList().some((m) => m.communityId === com.id && m.userId === viewerId)
    : false;
  const questionsCount = qList().filter((q) => q.communityId === com.id).length;
  const brainstormsCount = bsList().filter((s) => s.communityId === com.id).length;
  const postsCount = cpList().filter((p) => p.communityId === com.id).length;
  return {
    ...com,
    categoryName: catMap.get(com.categorySlug)?.name ?? com.categorySlug,
    membersCount,
    isMember,
    questionsCount,
    brainstormsCount,
    postsCount,
  };
}

export function listCommunities(viewerId?: string | null, q?: string) {
  const query = (q || '').trim().toLowerCase();
  return cList()
    .filter((com) => {
      if (!query) return true;
      return `${com.name} ${com.description} ${com.categorySlug}`.toLowerCase().includes(query);
    })
    .map((com) => toCommunityDto(com, viewerId));
}

export function getCommunityDetail(slugOrId: string, viewerId?: string | null) {
  const com = cList().find((c) => c.slug === slugOrId || c.id === slugOrId);
  if (!com) return null;
  const userMap = getUserMap();
  const posts = cpList()
    .filter((p) => p.communityId === com.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((p) => ({
      ...p,
      author: compactUser(userMap.get(p.authorId)),
      attachments: p.attachments.filter((att) => isSafeAssetUrl(att.url)),
    }));
  const questions = listQuestions({ communityId: com.id, viewerId });
  const brainstorms = listBrainstormSessions({ communityId: com.id, viewerId });
  const members = cmList()
    .filter((m) => m.communityId === com.id)
    .map((m) => compactUser(userMap.get(m.userId)));
  const announcements = (com.announcements ?? [])
    .slice()
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    })
    .map((a) => ({
      ...a,
      author: compactUser(userMap.get(a.authorId)),
    }));
  const polls = (com.polls ?? [])
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((p) => toPollDto(p, viewerId));

  return {
    community: toCommunityDto(com, viewerId),
    posts,
    questions,
    brainstorms,
    members,
    announcements,
    polls,
  };
}

export function createCommunity(
  creatorId: string,
  input: { name: string; description: string; categorySlug: string; guidelines?: string }
) {
  const name = input.name.trim().slice(0, 80);
  const description = input.description.trim().slice(0, 320);
  if (name.length < 3) throw new Error('Community name must be at least 3 characters.');
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (!slug || cList().some((c) => c.slug === slug)) {
    throw new Error('A community with that name already exists.');
  }
  const cat = db.categories.find((c) => c.slug === input.categorySlug);
  const com = {
    id: `com-${crypto.randomUUID().slice(0, 8)}`,
    slug,
    name,
    description,
    categorySlug: cat ? cat.slug : db.categories[0]?.slug ?? 'architecture',
    creatorId,
    guidelines: (input.guidelines || 'Be constructive, cite sources, and welcome follow-up questions.').trim().slice(0, 300),
    announcements: [],
    polls: [],
    createdAt: new Date().toISOString(),
  };
  cList().push(com);
  cmList().push({ communityId: com.id, userId: creatorId, joinedAt: new Date().toISOString() });
  persist();
  return toCommunityDto(com, creatorId);
}

export function toggleCommunityMembership(communityId: string, userId: string) {
  const com = cList().find((c) => c.id === communityId);
  if (!com) throw new Error('Community not found.');
  const idx = cmList().findIndex((m) => m.communityId === communityId && m.userId === userId);
  let isMember: boolean;
  if (idx >= 0) {
    cmList().splice(idx, 1);
    isMember = false;
  } else {
    cmList().push({ communityId, userId, joinedAt: new Date().toISOString() });
    isMember = true;
  }
  persist();
  return {
    isMember,
    membersCount: cmList().filter((m) => m.communityId === communityId).length,
  };
}

export function createCommunityPost(
  communityId: string,
  authorId: string,
  input: { title: string; body: string; attachments?: StoredAttachment[] }
) {
  const com = cList().find((c) => c.id === communityId);
  if (!com) throw new Error('Community not found.');
  const title = input.title.trim().slice(0, 140);
  const body = input.body.trim().slice(0, 3000);
  if (title.length < 3 || body.length < 5) {
    throw new Error('Title and note body are required.');
  }
  const attachments = Array.isArray(input.attachments)
    ? input.attachments.filter((a) => a && isSafeAssetUrl(a.url)).slice(0, 5)
    : [];
  const post = {
    id: `cp-${crypto.randomUUID().slice(0, 8)}`,
    communityId,
    authorId,
    title,
    body,
    attachments,
    createdAt: new Date().toISOString(),
  };
  cpList().unshift(post);
  if (!cmList().some((m) => m.communityId === communityId && m.userId === authorId)) {
    cmList().push({ communityId, userId: authorId, joinedAt: new Date().toISOString() });
  }
  persist();
  const userMap = getUserMap();
  return { ...post, author: compactUser(userMap.get(authorId)) };
}

export function deleteCommunityPost(communityId: string, postId: string, actorId: string, isAdmin: boolean) {
  const com = cList().find((c) => c.id === communityId);
  if (!com) throw new Error('Community not found.');
  const post = cpList().find((p) => p.id === postId && p.communityId === communityId);
  if (!post) throw new Error('Post not found.');
  if (post.authorId !== actorId && com.creatorId !== actorId && !isAdmin) {
    throw new Error('Not authorized to delete this community post.');
  }
  db.communityPosts = cpList().filter((p) => p.id !== postId);
  persist();
  return { ok: true };
}

export function createCommunityAnnouncement(
  communityId: string,
  authorId: string,
  isAdmin: boolean,
  input: { title: string; body: string; pinned?: boolean }
) {
  const com = cList().find((c) => c.id === communityId);
  if (!com) throw new Error('Community not found.');
  const isMember = cmList().some((m) => m.communityId === communityId && m.userId === authorId);
  if (com.creatorId !== authorId && !isAdmin && !isMember) {
    throw new Error('Join the community to post announcements.');
  }
  const title = input.title.trim().slice(0, 140);
  const body = input.body.trim().slice(0, 1200);
  if (title.length < 3 || body.length < 5) {
    throw new Error('Announcement title and body are required.');
  }
  const item: StoredAnnouncement = {
    id: `ann-${crypto.randomUUID().slice(0, 8)}`,
    authorId,
    title,
    body,
    pinned: Boolean(input.pinned && (com.creatorId === authorId || isAdmin)),
    createdAt: new Date().toISOString(),
  };
  if (!Array.isArray(com.announcements)) com.announcements = [];
  com.announcements.unshift(item);
  persist();
  const userMap = getUserMap();
  return { ...item, author: compactUser(userMap.get(authorId)) };
}

export function createCommunityPoll(
  communityId: string,
  authorId: string,
  input: { question: string; options: string[] }
) {
  const com = cList().find((c) => c.id === communityId);
  if (!com) throw new Error('Community not found.');
  const question = input.question.trim().slice(0, 200);
  if (question.length < 4) throw new Error('Poll question must be at least 4 characters.');
  const opts = (input.options ?? [])
    .map((o) => String(o).trim().slice(0, 100))
    .filter(Boolean)
    .slice(0, 6);
  if (opts.length < 2) throw new Error('Please provide at least two poll options.');
  const poll: StoredPollItem = {
    id: `cmp-${crypto.randomUUID().slice(0, 8)}`,
    question,
    authorId,
    options: opts.map((text, idx) => ({ id: `opt-${idx + 1}`, text, voterIds: [] })),
    createdAt: new Date().toISOString(),
  };
  if (!Array.isArray(com.polls)) com.polls = [];
  com.polls.unshift(poll);
  if (!cmList().some((m) => m.communityId === communityId && m.userId === authorId)) {
    cmList().push({ communityId, userId: authorId, joinedAt: new Date().toISOString() });
  }
  persist();
  return toPollDto(poll, authorId);
}

export function voteCommunityPoll(communityId: string, pollId: string, optionId: string, userId: string) {
  const com = cList().find((c) => c.id === communityId);
  if (!com) throw new Error('Community not found.');
  const poll = (com.polls ?? []).find((p) => p.id === pollId);
  if (!poll) throw new Error('Poll not found.');
  const option = poll.options.find((o) => o.id === optionId);
  if (!option) throw new Error('Option not found.');
  for (const o of poll.options) {
    o.voterIds = o.voterIds.filter((id) => id !== userId);
  }
  option.voterIds.push(userId);
  persist();
  return toPollDto(poll, userId);
}

/* ---------- Collections / Boards (Pins + Learning Items) ---------- */

export function listBoardsForUser(ownerId: string, viewerId?: string | null) {
  return db.boards
    .filter((b) => b.ownerId === ownerId && (b.isPublic || b.ownerId === viewerId))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map(toBoardDto);
}

export function listAllPublicBoards() {
  return db.boards
    .filter((b) => b.isPublic)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map(toBoardDto);
}

export function getBoardDetail(boardId: string, viewerId?: string | null) {
  const board = db.boards.find((b) => b.id === boardId);
  if (!board) return null;
  if (!board.isPublic && board.ownerId !== viewerId) return null;
  const pinMap = new Map(db.pins.map((p) => [p.id, p]));
  const pins = board.pinIds
    .map((id) => pinMap.get(id))
    .filter((p): p is StoredPin => Boolean(p && (p.visibility === 'public' || p.uploaderId === viewerId)))
    .map((p) => toPinDto(p, viewerId));

  const userMap = getUserMap();
  const savedQuestions = (board.savedItems ?? [])
    .filter((s) => s.type === 'question')
    .map((s) => qList().find((q) => q.id === s.itemId))
    .filter((q): q is NonNullable<typeof q> => Boolean(q))
    .map((q) => toQuestionDto(q, viewerId));

  const savedAnswers = (board.savedItems ?? [])
    .filter((s) => s.type === 'answer')
    .map((s) => aList().find((a) => a.id === s.itemId))
    .filter((a): a is NonNullable<typeof a> => Boolean(a))
    .map((a) => {
      const parentQ = qList().find((q) => q.id === a.questionId);
      return {
        id: a.id,
        questionId: a.questionId,
        questionTitle: parentQ?.title ?? 'Question',
        body: a.body,
        author: compactUser(userMap.get(a.authorId)),
        isAccepted: a.isAccepted,
        createdAt: a.createdAt,
      };
    });

  const savedBrainstorms = (board.savedItems ?? [])
    .filter((s) => s.type === 'brainstorm')
    .map((s) => bsList().find((bs) => bs.id === s.itemId))
    .filter((bs): bs is NonNullable<typeof bs> => Boolean(bs))
    .map((bs) => toBrainstormSummary(bs, viewerId));

  const savedThoughts = (board.savedItems ?? [])
    .filter((s) => s.type === 'thought')
    .map((s) => thList().find((t) => t.id === s.itemId))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .map((t) => toThoughtDto(t, viewerId));

  return {
    board: toBoardDto(board),
    pins,
    savedQuestions,
    savedAnswers,
    savedBrainstorms,
    savedThoughts,
  };
}

export function createBoard(
  ownerId: string,
  input: { name: string; description?: string; isPublic?: boolean }
) {
  const name = input.name.trim().slice(0, 80);
  if (name.length < 2) throw new Error('Collection name is required.');
  const now = new Date().toISOString();
  const board: StoredBoard = {
    id: `b-${crypto.randomUUID().slice(0, 8)}`,
    ownerId,
    name,
    description: (input.description || '').trim().slice(0, 300),
    isPublic: input.isPublic !== false,
    pinIds: [],
    savedItems: [],
    createdAt: now,
    updatedAt: now,
  };
  db.boards.unshift(board);
  persist();
  return toBoardDto(board);
}

export function updateBoard(
  boardId: string,
  ownerId: string,
  input: { name?: string; description?: string; isPublic?: boolean }
) {
  const board = db.boards.find((b) => b.id === boardId);
  if (!board) throw new Error('Collection not found.');
  if (board.ownerId !== ownerId) throw new Error('Not authorized to edit this collection.');
  if (typeof input.name === 'string' && input.name.trim().length >= 2) {
    board.name = input.name.trim().slice(0, 80);
  }
  if (typeof input.description === 'string') {
    board.description = input.description.trim().slice(0, 300);
  }
  if (typeof input.isPublic === 'boolean') {
    board.isPublic = input.isPublic;
  }
  board.updatedAt = new Date().toISOString();
  persist();
  return toBoardDto(board);
}

export function deleteBoard(boardId: string, ownerId: string) {
  const board = db.boards.find((b) => b.id === boardId);
  if (!board) throw new Error('Collection not found.');
  if (board.ownerId !== ownerId) throw new Error('Not authorized to delete this collection.');
  db.boards = db.boards.filter((b) => b.id !== boardId);
  persist();
  return { ok: true };
}

export function togglePinInBoard(boardId: string, pinId: string, userId: string) {
  const board = db.boards.find((b) => b.id === boardId);
  if (!board) throw new Error('Collection not found.');
  if (board.ownerId !== userId) throw new Error('Not authorized to update this collection.');
  const pin = db.pins.find((p) => p.id === pinId);
  if (!pin) throw new Error('Photograph not found.');
  const actor = db.users.find((u) => u.id === userId);

  let saved: boolean;
  if (board.pinIds.includes(pinId)) {
    board.pinIds = board.pinIds.filter((id) => id !== pinId);
    saved = false;
  } else {
    board.pinIds.unshift(pinId);
    saved = true;
    addNotification({
      recipientId: pin.uploaderId,
      actorId: userId,
      type: 'save',
      pinId,
      targetType: 'pin',
      targetId: pinId,
      message: `${actor?.displayName || 'Someone'} saved "${pin.title}" to ${board.name}`,
    });
  }
  board.updatedAt = new Date().toISOString();
  persist();
  return { saved, board: toBoardDto(board) };
}

export function toggleItemInBoard(
  boardId: string,
  itemType: 'pin' | 'question' | 'answer' | 'brainstorm' | 'thought',
  itemId: string,
  userId: string
) {
  if (itemType === 'pin') {
    return togglePinInBoard(boardId, itemId, userId);
  }
  const board = db.boards.find((b) => b.id === boardId);
  if (!board) throw new Error('Collection not found.');
  if (board.ownerId !== userId) throw new Error('Not authorized to update this collection.');
  if (!board.savedItems) board.savedItems = [];

  if (itemType === 'question' && !qList().some((q) => q.id === itemId)) {
    throw new Error('Question not found.');
  }
  if (itemType === 'answer' && !aList().some((a) => a.id === itemId)) {
    throw new Error('Answer not found.');
  }
  if (itemType === 'brainstorm' && !bsList().some((s) => s.id === itemId)) {
    throw new Error('Brainstorm session not found.');
  }
  if (itemType === 'thought' && !thList().some((t) => t.id === itemId)) {
    throw new Error('Thought post not found.');
  }

  const idx = board.savedItems.findIndex((s) => s.type === itemType && s.itemId === itemId);
  let saved: boolean;
  if (idx >= 0) {
    board.savedItems.splice(idx, 1);
    saved = false;
  } else {
    board.savedItems.unshift({ type: itemType, itemId, addedAt: new Date().toISOString() });
    saved = true;
  }
  board.updatedAt = new Date().toISOString();
  persist();
  return { saved, board: toBoardDto(board) };
}

/* ---------- Intellectual Thoughts Microblogging ---------- */

function sanitizeTopic(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function validateResourceLink(raw: unknown): StoredThoughtLink | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  const urlStr = typeof candidate.url === 'string' ? candidate.url.trim() : '';
  if (!urlStr) return null;
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    throw new Error('Please enter a valid resource URL starting with https:// or http://.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http and https resource links are allowed.');
  }
  const hostname = parsed.hostname.replace(/^www\./, '');
  const title =
    typeof candidate.title === 'string' && candidate.title.trim()
      ? candidate.title.trim().slice(0, 120)
      : hostname;
  const summary =
    typeof candidate.summary === 'string' && candidate.summary.trim()
      ? candidate.summary.trim().slice(0, 220)
      : undefined;
  return {
    url: parsed.toString(),
    title,
    domain: hostname,
    summary,
  };
}

function countAllReplies(thoughtId: string): number {
  const children = thList().filter((t) => t.parentThoughtId === thoughtId);
  let total = children.length;
  for (const child of children) {
    total += countAllReplies(child.id);
  }
  return total;
}

function toQuotedThoughtPreview(thought: StoredThought) {
  const userMap = getUserMap();
  const catMap = getCategoryMap();
  return {
    id: thought.id,
    author: compactUser(userMap.get(thought.authorId)),
    body: thought.body,
    categorySlug: thought.categorySlug,
    categoryName: catMap.get(thought.categorySlug)?.name ?? thought.categorySlug,
    images: thought.images.filter((img) => isSafeAssetUrl(img.url)).slice(0, 2),
    createdAt: thought.createdAt,
  };
}

export function toThoughtDto(thought: StoredThought, viewerId?: string | null) {
  const userMap = getUserMap();
  const catMap = getCategoryMap();
  const likesCount = thLikeList().filter((l) => l.thoughtId === thought.id).length;
  const repostsCount = thRepostList().filter((r) => r.thoughtId === thought.id).length;
  const quotesCount = thList().filter((t) => t.quotedThoughtId === thought.id).length;
  const repliesCount = countAllReplies(thought.id);
  const bookmarksCount = thBookmarkList().filter((b) => b.thoughtId === thought.id).length;

  const isLiked = viewerId
    ? thLikeList().some((l) => l.thoughtId === thought.id && l.userId === viewerId)
    : false;
  const isReposted = viewerId
    ? thRepostList().some((r) => r.thoughtId === thought.id && r.userId === viewerId)
    : false;
  const isBookmarked = viewerId
    ? thBookmarkList().some((b) => b.thoughtId === thought.id && b.userId === viewerId)
    : false;
  const isFollowingAuthor = viewerId
    ? db.follows.some((f) => f.followerId === viewerId && f.followingId === thought.authorId)
    : false;
  const savedBoardIds = viewerId
    ? db.boards
        .filter(
          (b) =>
            b.ownerId === viewerId &&
            (b.savedItems ?? []).some((s) => s.type === 'thought' && s.itemId === thought.id)
        )
        .map((b) => b.id)
    : [];

  let pollDto: {
    question: string;
    expiresAt: string;
    totalVotes: number;
    userOptionId: string | null;
    isExpired: boolean;
    options: Array<{ id: string; text: string; votesCount: number; percentage: number }>;
  } | null = null;

  if (thought.poll) {
    const votes = pvList().filter((v) => v.thoughtId === thought.id);
    const totalVotes = votes.length;
    const userOptionId = viewerId
      ? votes.find((v) => v.userId === viewerId)?.optionId ?? null
      : null;
    pollDto = {
      question: thought.poll.question,
      expiresAt: thought.poll.expiresAt,
      totalVotes,
      userOptionId,
      isExpired: new Date(thought.poll.expiresAt).getTime() < Date.now(),
      options: thought.poll.options.map((opt) => {
        const count = votes.filter((v) => v.optionId === opt.id).length;
        return {
          id: opt.id,
          text: opt.text,
          votesCount: count,
          percentage: totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0,
        };
      }),
    };
  }

  const quotedRaw = thought.quotedThoughtId
    ? thList().find((t) => t.id === thought.quotedThoughtId)
    : null;
  const safeLink =
    thought.resourceLink &&
    (thought.resourceLink.url.startsWith('https://') || thought.resourceLink.url.startsWith('http://'))
      ? thought.resourceLink
      : null;

  return {
    id: thought.id,
    authorId: thought.authorId,
    author: compactUser(userMap.get(thought.authorId)),
    body: thought.body,
    categorySlug: thought.categorySlug,
    categoryName: catMap.get(thought.categorySlug)?.name ?? thought.categorySlug,
    topics: thought.topics,
    images: thought.images.filter((img) => isSafeAssetUrl(img.url)),
    mathExpression: thought.mathExpression ?? null,
    codeSnippet: thought.codeSnippet ?? null,
    resourceLink: safeLink,
    poll: pollDto,
    quotedThoughtId: thought.quotedThoughtId ?? null,
    quotedThought: quotedRaw ? toQuotedThoughtPreview(quotedRaw) : null,
    parentThoughtId: thought.parentThoughtId ?? null,
    rootThoughtId: thought.rootThoughtId ?? null,
    viewsCount: thought.viewsCount,
    likesCount,
    repostsCount,
    quotesCount,
    repliesCount,
    bookmarksCount,
    isLiked,
    isReposted,
    isBookmarked,
    isFollowingAuthor,
    savedBoardIds,
    isDemo: Boolean(thought.isDemo),
    createdAt: thought.createdAt,
    updatedAt: thought.updatedAt,
  };
}

function thoughtEngagementScore(t: ReturnType<typeof toThoughtDto>): number {
  return t.likesCount * 2 + t.repostsCount * 3 + t.quotesCount * 3 + t.repliesCount * 2.5 + t.bookmarksCount * 2;
}

export function listThoughts(options: {
  feed?: 'for_you' | 'following' | 'trending' | 'latest' | 'bookmarked';
  topic?: string;
  category?: string;
  q?: string;
  authorId?: string;
  viewerId?: string | null;
  includeReplies?: boolean;
  limit?: number;
}) {
  const feed = options.feed ?? 'for_you';
  const followedIds = new Set(
    options.viewerId
      ? db.follows.filter((f) => f.followerId === options.viewerId).map((f) => f.followingId)
      : []
  );
  const followedTopics = new Set(
    options.viewerId
      ? tfList()
          .filter((tf) => tf.userId === options.viewerId)
          .map((tf) => tf.topic.toLowerCase())
      : []
  );
  const repostedByFollowed = new Set(
    thRepostList()
      .filter((r) => followedIds.has(r.userId))
      .map((r) => r.thoughtId)
  );

  let rows = thList().filter((t) => options.includeReplies || !t.parentThoughtId);

  if (options.authorId) {
    rows = rows.filter((t) => t.authorId === options.authorId);
  }
  if (options.category && options.category !== 'all') {
    rows = rows.filter((t) => t.categorySlug === options.category);
  }
  if (options.topic && options.topic.trim()) {
    const targetTopic = sanitizeTopic(options.topic);
    rows = rows.filter((t) => t.topics.some((tp) => sanitizeTopic(tp) === targetTopic));
  }
  if (options.q && options.q.trim()) {
    const needle = options.q.trim().toLowerCase();
    const userMap = getUserMap();
    rows = rows.filter((t) => {
      const author = userMap.get(t.authorId);
      const hay = `${t.body} ${t.topics.join(' ')} ${t.mathExpression ?? ''} ${t.codeSnippet?.code ?? ''} ${t.resourceLink?.title ?? ''} ${author?.username ?? ''} ${author?.displayName ?? ''}`.toLowerCase();
      return hay.includes(needle);
    });
  }

  if (feed === 'bookmarked') {
    if (!options.viewerId) return [];
    const savedSet = new Set(
      thBookmarkList()
        .filter((b) => b.userId === options.viewerId)
        .map((b) => b.thoughtId)
    );
    rows = rows.filter((t) => savedSet.has(t.id));
  }

  if (feed === 'following' && options.viewerId) {
    rows = rows.filter(
      (t) =>
        followedIds.has(t.authorId) ||
        t.authorId === options.viewerId ||
        repostedByFollowed.has(t.id) ||
        t.topics.some((tp) => followedTopics.has(sanitizeTopic(tp)))
    );
  }

  const dtos = rows.map((t) => toThoughtDto(t, options.viewerId));

  if (feed === 'trending') {
    dtos.sort((a, b) => thoughtEngagementScore(b) - thoughtEngagementScore(a));
  } else if (feed === 'for_you') {
    dtos.sort((a, b) => {
      const boostA =
        (followedIds.has(a.authorId) ? 6 : 0) +
        (a.topics.some((tp) => followedTopics.has(sanitizeTopic(tp))) ? 5 : 0);
      const boostB =
        (followedIds.has(b.authorId) ? 6 : 0) +
        (b.topics.some((tp) => followedTopics.has(sanitizeTopic(tp))) ? 5 : 0);
      const recencyA = Math.max(0, 72 - (Date.now() - new Date(a.createdAt).getTime()) / 3_600_000) * 0.12;
      const recencyB = Math.max(0, 72 - (Date.now() - new Date(b.createdAt).getTime()) / 3_600_000) * 0.12;
      return boostB + thoughtEngagementScore(b) + recencyB - (boostA + thoughtEngagementScore(a) + recencyA);
    });
  } else {
    dtos.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  return typeof options.limit === 'number' ? dtos.slice(0, options.limit) : dtos;
}

export interface ThoughtThreadNode {
  thought: ReturnType<typeof toThoughtDto>;
  children: ThoughtThreadNode[];
}

function buildReplyTree(parentId: string, viewerId?: string | null): ThoughtThreadNode[] {
  const direct = thList()
    .filter((t) => t.parentThoughtId === parentId)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  return direct.map((child) => ({
    thought: toThoughtDto(child, viewerId),
    children: buildReplyTree(child.id, viewerId),
  }));
}

export function getThoughtThread(thoughtId: string, viewerId?: string | null) {
  const target = thList().find((t) => t.id === thoughtId);
  if (!target) return null;
  target.viewsCount += 1;
  persist();

  const ancestors: ReturnType<typeof toThoughtDto>[] = [];
  let cursor = target.parentThoughtId
    ? thList().find((t) => t.id === target.parentThoughtId)
    : undefined;
  let guard = 0;
  while (cursor && guard < 12) {
    ancestors.unshift(toThoughtDto(cursor, viewerId));
    cursor = cursor.parentThoughtId
      ? thList().find((t) => t.id === cursor!.parentThoughtId)
      : undefined;
    guard += 1;
  }

  return {
    thought: toThoughtDto(target, viewerId),
    ancestors,
    replies: buildReplyTree(target.id, viewerId),
  };
}

export function createThought(
  authorId: string,
  input: {
    body: string;
    categorySlug?: string;
    topics?: string[];
    images?: StoredThoughtImage[];
    mathExpression?: string | null;
    codeSnippet?: StoredThoughtCode | null;
    resourceLink?: unknown;
    poll?: { question: string; options: string[]; durationDays?: number } | null;
    quotedThoughtId?: string | null;
    parentThoughtId?: string | null;
  }
) {
  const body = (input.body || '').trim().slice(0, 1200);
  if (body.length < 2) throw new Error('Please write a thought before publishing.');

  const validCategory =
    input.categorySlug && db.categories.some((c) => c.slug === input.categorySlug)
      ? input.categorySlug
      : db.categories[0]?.slug || 'technology';

  // Extract inline #hashtags as topics alongside explicit topic list
  const inlineHashtags = Array.from(body.matchAll(/#([a-zA-Z0-9-]{2,28})/g)).map((m) => m[1]);
  const rawTopics = [...(Array.isArray(input.topics) ? input.topics : []), ...inlineHashtags];
  const topics = Array.from(new Set(rawTopics.map(sanitizeTopic).filter(Boolean))).slice(0, 6);

  const images: StoredThoughtImage[] = Array.isArray(input.images)
    ? input.images
        .filter((img) => img && typeof img.url === 'string' && isSafeAssetUrl(img.url))
        .slice(0, 4)
        .map((img) => ({
          url: img.url,
          alt: typeof img.alt === 'string' && img.alt.trim() ? img.alt.trim().slice(0, 140) : 'Attached photograph',
        }))
    : [];

  const mathExpression =
    typeof input.mathExpression === 'string' && input.mathExpression.trim()
      ? input.mathExpression.trim().slice(0, 300)
      : null;

  let codeSnippet: StoredThoughtCode | null = null;
  if (input.codeSnippet && typeof input.codeSnippet.code === 'string' && input.codeSnippet.code.trim()) {
    codeSnippet = {
      language:
        typeof input.codeSnippet.language === 'string' && input.codeSnippet.language.trim()
          ? input.codeSnippet.language.trim().toLowerCase().replace(/[^a-z0-9+-]/g, '').slice(0, 20)
          : 'text',
      code: input.codeSnippet.code.slice(0, 2000),
    };
  }

  const resourceLink = validateResourceLink(input.resourceLink);

  let poll: StoredThought['poll'] = null;
  if (input.poll && Array.isArray(input.poll.options)) {
    const cleanOptions = input.poll.options
      .map((o) => (typeof o === 'string' ? o.trim().slice(0, 80) : ''))
      .filter(Boolean)
      .slice(0, 4);
    if (cleanOptions.length >= 2) {
      const days = Math.min(7, Math.max(1, Number(input.poll.durationDays) || 3));
      poll = {
        question: (input.poll.question || body).trim().slice(0, 140),
        options: cleanOptions.map((text, idx) => ({ id: `opt-${idx + 1}`, text })),
        expiresAt: new Date(Date.now() + days * 86_400_000).toISOString(),
      };
    }
  }

  const quotedThought = input.quotedThoughtId
    ? thList().find((t) => t.id === input.quotedThoughtId)
    : null;
  const parentThought = input.parentThoughtId
    ? thList().find((t) => t.id === input.parentThoughtId)
    : null;

  const now = new Date().toISOString();
  const created: StoredThought = {
    id: `th-${crypto.randomUUID().slice(0, 8)}`,
    authorId,
    body,
    categorySlug: parentThought ? parentThought.categorySlug : validCategory,
    topics: topics.length > 0 ? topics : parentThought ? parentThought.topics.slice(0, 2) : [],
    images,
    mathExpression,
    codeSnippet,
    resourceLink,
    poll,
    quotedThoughtId: quotedThought ? quotedThought.id : null,
    parentThoughtId: parentThought ? parentThought.id : null,
    rootThoughtId: parentThought ? parentThought.rootThoughtId || parentThought.id : null,
    viewsCount: 1,
    createdAt: now,
    updatedAt: now,
  };

  thList().unshift(created);
  const actor = db.users.find((u) => u.id === authorId);
  if (actor) actor.reputation = (actor.reputation ?? 0) + (parentThought ? 2 : 3);

  if (parentThought && parentThought.authorId !== authorId) {
    addNotification({
      recipientId: parentThought.authorId,
      actorId: authorId,
      type: 'reply',
      targetType: 'thought',
      targetId: parentThought.rootThoughtId || parentThought.id,
      message: `${actor?.displayName || 'Someone'} replied to your thought`,
    });
  }
  if (quotedThought && quotedThought.authorId !== authorId) {
    addNotification({
      recipientId: quotedThought.authorId,
      actorId: authorId,
      type: 'quote',
      targetType: 'thought',
      targetId: created.id,
      message: `${actor?.displayName || 'Someone'} quoted your thought`,
    });
  }

  persist();
  return toThoughtDto(created, authorId);
}

export function deleteThought(thoughtId: string, actorId: string, isAdmin: boolean) {
  const target = thList().find((t) => t.id === thoughtId);
  if (!target) throw new Error('Thought post not found.');
  if (target.authorId !== actorId && !isAdmin) {
    throw new Error('You do not have permission to delete this thought.');
  }

  const idsToRemove = new Set<string>([thoughtId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const t of thList()) {
      if (t.parentThoughtId && idsToRemove.has(t.parentThoughtId) && !idsToRemove.has(t.id)) {
        idsToRemove.add(t.id);
        expanded = true;
      }
    }
  }

  db.thoughts = thList().filter((t) => !idsToRemove.has(t.id));
  db.thoughtLikes = thLikeList().filter((l) => !idsToRemove.has(l.thoughtId));
  db.thoughtReposts = thRepostList().filter((r) => !idsToRemove.has(r.thoughtId));
  db.thoughtBookmarks = thBookmarkList().filter((b) => !idsToRemove.has(b.thoughtId));
  db.pollVotes = pvList().filter((v) => !idsToRemove.has(v.thoughtId));
  for (const board of db.boards) {
    if (board.savedItems) {
      board.savedItems = board.savedItems.filter(
        (s) => !(s.type === 'thought' && idsToRemove.has(s.itemId))
      );
    }
  }
  persist();
  return { ok: true };
}

export function toggleThoughtLike(thoughtId: string, userId: string) {
  const target = thList().find((t) => t.id === thoughtId);
  if (!target) throw new Error('Thought post not found.');
  const idx = thLikeList().findIndex((l) => l.thoughtId === thoughtId && l.userId === userId);
  const author = db.users.find((u) => u.id === target.authorId);
  let liked: boolean;
  if (idx >= 0) {
    thLikeList().splice(idx, 1);
    liked = false;
    if (author && author.id !== userId) {
      author.reputation = Math.max(0, (author.reputation ?? 0) - 1);
    }
  } else {
    thLikeList().push({ userId, thoughtId, createdAt: new Date().toISOString() });
    liked = true;
    if (author && author.id !== userId) {
      author.reputation = (author.reputation ?? 0) + 1;
      const actor = db.users.find((u) => u.id === userId);
      addNotification({
        recipientId: target.authorId,
        actorId: userId,
        type: 'thought_like',
        targetType: 'thought',
        targetId: target.rootThoughtId || target.id,
        message: `${actor?.displayName || 'Someone'} liked your thought`,
      });
    }
  }
  persist();
  return {
    liked,
    likesCount: thLikeList().filter((l) => l.thoughtId === thoughtId).length,
  };
}

export function toggleThoughtRepost(thoughtId: string, userId: string) {
  const target = thList().find((t) => t.id === thoughtId);
  if (!target) throw new Error('Thought post not found.');
  const idx = thRepostList().findIndex((r) => r.thoughtId === thoughtId && r.userId === userId);
  const author = db.users.find((u) => u.id === target.authorId);
  let reposted: boolean;
  if (idx >= 0) {
    thRepostList().splice(idx, 1);
    reposted = false;
    if (author && author.id !== userId) {
      author.reputation = Math.max(0, (author.reputation ?? 0) - 2);
    }
  } else {
    thRepostList().push({ userId, thoughtId, createdAt: new Date().toISOString() });
    reposted = true;
    if (author && author.id !== userId) {
      author.reputation = (author.reputation ?? 0) + 2;
      const actor = db.users.find((u) => u.id === userId);
      addNotification({
        recipientId: target.authorId,
        actorId: userId,
        type: 'repost',
        targetType: 'thought',
        targetId: target.rootThoughtId || target.id,
        message: `${actor?.displayName || 'Someone'} reposted your thought`,
      });
    }
  }
  persist();
  return {
    reposted,
    repostsCount: thRepostList().filter((r) => r.thoughtId === thoughtId).length,
  };
}

export function toggleThoughtBookmark(thoughtId: string, userId: string) {
  const target = thList().find((t) => t.id === thoughtId);
  if (!target) throw new Error('Thought post not found.');
  const idx = thBookmarkList().findIndex((b) => b.thoughtId === thoughtId && b.userId === userId);
  let bookmarked: boolean;
  if (idx >= 0) {
    thBookmarkList().splice(idx, 1);
    bookmarked = false;
  } else {
    thBookmarkList().push({ userId, thoughtId, createdAt: new Date().toISOString() });
    bookmarked = true;
  }
  persist();
  return {
    bookmarked,
    bookmarksCount: thBookmarkList().filter((b) => b.thoughtId === thoughtId).length,
  };
}

export function voteOnPoll(thoughtId: string, userId: string, optionId: string) {
  const target = thList().find((t) => t.id === thoughtId);
  if (!target || !target.poll) throw new Error('Poll not found.');
  if (new Date(target.poll.expiresAt).getTime() < Date.now()) {
    throw new Error('This poll has closed.');
  }
  if (!target.poll.options.some((o) => o.id === optionId)) {
    throw new Error('Invalid poll option.');
  }
  const existing = pvList().find((v) => v.thoughtId === thoughtId && v.userId === userId);
  if (existing) {
    existing.optionId = optionId;
    existing.createdAt = new Date().toISOString();
  } else {
    pvList().push({ userId, thoughtId, optionId, createdAt: new Date().toISOString() });
  }
  persist();
  return toThoughtDto(target, userId);
}

export function toggleTopicFollow(userId: string, topicRaw: string) {
  const topic = sanitizeTopic(topicRaw);
  if (!topic) throw new Error('Invalid topic.');
  const idx = tfList().findIndex((tf) => tf.userId === userId && sanitizeTopic(tf.topic) === topic);
  let isFollowing: boolean;
  if (idx >= 0) {
    tfList().splice(idx, 1);
    isFollowing = false;
  } else {
    tfList().push({ userId, topic, createdAt: new Date().toISOString() });
    isFollowing = true;
  }
  persist();
  return {
    topic,
    isFollowing,
    followedTopics: tfList()
      .filter((tf) => tf.userId === userId)
      .map((tf) => tf.topic),
  };
}

export function getFollowedTopics(userId?: string | null): string[] {
  if (!userId) return [];
  return tfList()
    .filter((tf) => tf.userId === userId)
    .map((tf) => tf.topic);
}

export function getTrendingTopics(viewerId?: string | null) {
  const counts = new Map<string, { posts: number; engagement: number }>();
  for (const t of thList()) {
    const likes = thLikeList().filter((l) => l.thoughtId === t.id).length;
    const reposts = thRepostList().filter((r) => r.thoughtId === t.id).length;
    const replies = thList().filter((c) => c.parentThoughtId === t.id).length;
    const score = 1 + likes * 2 + reposts * 3 + replies * 2;
    for (const tp of t.topics) {
      const clean = sanitizeTopic(tp);
      if (!clean) continue;
      const cur = counts.get(clean) ?? { posts: 0, engagement: 0 };
      cur.posts += 1;
      cur.engagement += score;
      counts.set(clean, cur);
    }
  }
  const followed = new Set(getFollowedTopics(viewerId).map(sanitizeTopic));
  return Array.from(counts.entries())
    .map(([topic, data]) => ({
      topic,
      postsCount: data.posts,
      engagementScore: data.engagement,
      isFollowing: followed.has(topic),
    }))
    .sort((a, b) => b.engagementScore - a.engagementScore)
    .slice(0, 8);
}

export function getRecommendedUsers(viewerId?: string | null) {
  const followedIds = new Set(
    viewerId ? db.follows.filter((f) => f.followerId === viewerId).map((f) => f.followingId) : []
  );
  return db.users
    .filter((u) => !u.suspended && u.id !== viewerId)
    .map((u) => {
      const thoughtsCount = thList().filter((t) => t.authorId === u.id).length;
      const pub = toPublicUser(u, viewerId);
      return {
        ...pub,
        thoughtsCount,
        score: (pub.reputation ?? 0) + pub.followersCount * 5 + thoughtsCount * 4,
      };
    })
    .sort((a, b) => {
      if (followedIds.has(a.id) !== followedIds.has(b.id)) {
        return followedIds.has(a.id) ? 1 : -1;
      }
      return b.score - a.score;
    })
    .slice(0, 5);
}

/* ---------- Home Personalized Feed & Unified Search ---------- */

export function getHomeFeed(viewerId?: string | null) {
  const followedIds = new Set(
    viewerId ? db.follows.filter((f) => f.followerId === viewerId).map((f) => f.followingId) : []
  );
  const joinedCommunityIds = new Set(
    viewerId ? cmList().filter((m) => m.userId === viewerId).map((m) => m.communityId) : []
  );
  const followedTopics = getFollowedTopics(viewerId);

  const visualHighlights = listPins({ viewerId, sort: 'trending', limit: 24 }).items;
  const thoughts = listThoughts({ feed: 'for_you', viewerId, limit: 24 });
  const questions = listQuestions({ viewerId, sort: 'popular' })
    .sort((a, b) => {
      const boostA =
        (followedIds.has(a.authorId) ? 5 : 0) +
        (a.communityId && joinedCommunityIds.has(a.communityId) ? 5 : 0);
      const boostB =
        (followedIds.has(b.authorId) ? 5 : 0) +
        (b.communityId && joinedCommunityIds.has(b.communityId) ? 5 : 0);
      return boostB + b.voteScore - (boostA + a.voteScore);
    })
    .slice(0, 12);

  const brainstorms = listBrainstormSessions({ viewerId }).slice(0, 6);
  const communities = listCommunities(viewerId).slice(0, 6);
  const trendingTopics = getTrendingTopics(viewerId);
  const recommendedUsers = getRecommendedUsers(viewerId);

  return {
    visualHighlights,
    thoughts,
    questions,
    brainstorms,
    communities,
    trendingTopics,
    recommendedUsers,
    followedTopics,
    personalized: Boolean(
      viewerId && (followedIds.size > 0 || joinedCommunityIds.size > 0 || followedTopics.length > 0)
    ),
  };
}

export function unifiedSearch(queryRaw: string, viewerId?: string | null) {
  const q = queryRaw.trim().toLowerCase();
  if (!q) {
    return { pins: [], thoughts: [], questions: [], brainstorms: [], communities: [], users: [] };
  }
  const pins = listPins({ q, viewerId, sort: 'trending', limit: 8 }).items;
  const thoughts = listThoughts({ q, feed: 'trending', viewerId, includeReplies: true, limit: 8 });
  const questions = listQuestions({ q, viewerId }).slice(0, 6);
  const brainstorms = listBrainstormSessions({ q, viewerId }).slice(0, 6);
  const communities = listCommunities(viewerId, q).slice(0, 6);
  const users = db.users
    .filter(
      (u) =>
        !u.suspended &&
        `${u.username} ${u.displayName} ${u.bio} ${(u.academicInterests ?? []).join(' ')}`
          .toLowerCase()
          .includes(q)
    )
    .slice(0, 6)
    .map((u) => toPublicUser(u, viewerId));

  return { pins, thoughts, questions, brainstorms, communities, users };
}

/* ---------- Profiles & Follows ---------- */

export function getPublicProfile(usernameRaw: string, viewerId?: string | null) {
  const username = usernameRaw.trim().toLowerCase();
  const user = db.users.find((u) => u.username.toLowerCase() === username);
  if (!user) return null;
  const pins = listPins({
    uploaderId: user.id,
    viewerId,
    includePrivate: viewerId === user.id,
    sort: 'latest',
    limit: 48,
  }).items;
  const boards = listBoardsForUser(user.id, viewerId);
  const questions = listQuestions({ authorId: user.id, viewerId });
  const thoughts = listThoughts({ authorId: user.id, feed: 'latest', viewerId, includeReplies: false });
  const followedTopics = getFollowedTopics(user.id);
  const answers = aList()
    .filter((a) => a.authorId === user.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((a) => {
      const parentQ = qList().find((q) => q.id === a.questionId);
      const votes = voteSummary('answer', a.id, viewerId);
      return {
        id: a.id,
        questionId: a.questionId,
        questionTitle: parentQ?.title ?? 'Question',
        body: a.body,
        isAccepted: a.isAccepted || parentQ?.acceptedAnswerId === a.id,
        voteScore: votes.score,
        createdAt: a.createdAt,
      };
    });
  const brainstorms = bsList()
    .filter((s) => s.authorId === user.id)
    .map((s) => toBrainstormSummary(s, viewerId));

  const joinedCommunityIds = new Set(
    cmList().filter((m) => m.userId === user.id).map((m) => m.communityId)
  );
  const communities = cList()
    .filter((c) => joinedCommunityIds.has(c.id))
    .map((c) => toCommunityDto(c, viewerId));

  const userGames = grList().filter((g) => g.playerIds.includes(user.id));
  const gameWins = userGames.filter((g) => g.winnerId === user.id).length;
  const acceptedCount = answers.filter((a) => a.isAccepted).length;
  const ideasCount = biList().filter((i) => i.authorId === user.id).length;

  const achievements: Array<{ id: string; title: string; description: string; earned: boolean; icon: string }> = [
    {
      id: 'first-voice',
      title: 'Curious Voice',
      description: 'Published visual discoveries or intellectual thoughts',
      earned: pins.length + thoughts.length >= 1,
      icon: 'sparkles',
    },
    {
      id: 'scholar',
      title: 'Scholar',
      description: 'Shared 3+ thoughts, questions, or visual studies',
      earned: pins.length + thoughts.length + questions.length >= 3,
      icon: 'book',
    },
    {
      id: 'problem-solver',
      title: 'Problem Solver',
      description: 'Answered community questions',
      earned: answers.length >= 1,
      icon: 'lightbulb',
    },
    {
      id: 'accepted-mind',
      title: 'Accepted Mind',
      description: 'Earned an accepted answer',
      earned: acceptedCount >= 1,
      icon: 'check',
    },
    {
      id: 'thinkspace-builder',
      title: 'Thinkspace Builder',
      description: 'Hosted or contributed ideas in Thinkspace',
      earned: brainstorms.length + ideasCount >= 1,
      icon: 'compass',
    },
    {
      id: 'community-anchor',
      title: 'Community Anchor',
      description: 'Joined 2+ subject communities',
      earned: communities.length >= 2,
      icon: 'users',
    },
    {
      id: 'strategist',
      title: 'Strategist',
      description: 'Won a match in MINDRA Games',
      earned: gameWins >= 1,
      icon: 'trophy',
    },
  ];

  return {
    user: toPublicUser(user, viewerId),
    pins,
    thoughts,
    followedTopics,
    boards,
    questions,
    answers,
    brainstorms,
    communities,
    achievements,
  };
}

export function toggleFollow(targetUserId: string, followerId: string) {
  if (targetUserId === followerId) throw new Error('You cannot follow yourself.');
  const target = db.users.find((u) => u.id === targetUserId);
  if (!target) throw new Error('Creator not found.');
  const actor = db.users.find((u) => u.id === followerId);

  const idx = db.follows.findIndex(
    (f) => f.followerId === followerId && f.followingId === targetUserId
  );
  let isFollowing: boolean;
  if (idx >= 0) {
    db.follows.splice(idx, 1);
    isFollowing = false;
  } else {
    db.follows.push({
      followerId,
      followingId: targetUserId,
      createdAt: new Date().toISOString(),
    });
    isFollowing = true;
    addNotification({
      recipientId: targetUserId,
      actorId: followerId,
      type: 'follow',
      targetType: 'user',
      targetId: followerId,
      message: `${actor?.displayName || 'Someone'} started following you`,
    });
  }
  persist();
  return {
    isFollowing,
    followersCount: db.follows.filter((f) => f.followingId === targetUserId).length,
  };
}

/* ---------- Notifications ---------- */

export function listNotifications(userId: string) {
  const userMap = getUserMap();
  const pinMap = new Map(db.pins.map((p) => [p.id, p]));
  const items = db.notifications
    .filter((n) => n.recipientId === userId)
    .slice(0, 60)
    .map((n) => {
      const actor = userMap.get(n.actorId);
      const pin = n.pinId ? pinMap.get(n.pinId) : null;
      return {
        ...n,
        actor: compactUser(actor),
        pinTitle: pin?.title ?? null,
        pinImageUrl: pin && isSafeAssetUrl(pin.imageUrl) ? pin.imageUrl : null,
      };
    });
  const unreadCount = db.notifications.filter((n) => n.recipientId === userId && !n.read).length;
  return { items, unreadCount };
}

export function markNotificationsRead(userId: string, id?: string) {
  for (const n of db.notifications) {
    if (n.recipientId === userId && (!id || n.id === id)) {
      n.read = true;
    }
  }
  persist();
  return { ok: true };
}

/* ---------- Admin Queries & Moderation ---------- */

export function getAdminStats() {
  return {
    totalUsers: db.users.length,
    activeUsers: db.users.filter((u) => !u.suspended).length,
    suspendedUsers: db.users.filter((u) => u.suspended).length,
    totalPins: db.pins.length,
    publicPins: db.pins.filter((p) => p.visibility === 'public').length,
    privatePins: db.pins.filter((p) => p.visibility === 'private').length,
    totalLikes: db.likes.length,
    totalComments: db.comments.length + tcList().length,
    totalBoards: db.boards.length,
    totalQuestions: qList().length,
    totalAnswers: aList().length,
    totalBrainstorms: bsList().length,
    totalCommunities: cList().length,
    totalThoughts: thList().length,
    openReports: db.reports.filter((r) => r.status === 'open').length,
    totalCategories: db.categories.length,
  };
}

export function listAllUsersForAdmin() {
  return db.users
    .map((u) => ({ ...toPublicUser(u, u.id), email: u.email }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function updateUserByAdmin(
  userId: string,
  actorId: string,
  input: { suspended?: boolean; role?: 'user' | 'admin' }
) {
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error('User not found.');
  if (typeof input.suspended === 'boolean') {
    if (userId === actorId && input.suspended) {
      throw new Error('You cannot suspend your own account.');
    }
    user.suspended = input.suspended;
    if (input.suspended) {
      db.sessions = db.sessions.filter((s) => s.userId !== userId);
    }
  }
  if (input.role === 'user' || input.role === 'admin') {
    if (userId === actorId && input.role !== 'admin') {
      throw new Error('You cannot remove your own administrator role.');
    }
    user.role = input.role;
  }
  persist();
  return { ...toPublicUser(user, actorId), email: user.email };
}

export function listAllPinsForAdmin() {
  return [...db.pins]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((p) => toPinDto(p, null));
}

export function listReportsForAdmin() {
  const userMap = getUserMap();
  const pinMap = new Map(db.pins.map((p) => [p.id, p]));
  const qMap = new Map(qList().map((q) => [q.id, q]));
  const bsMap = new Map(bsList().map((s) => [s.id, s]));
  const thMap = new Map(thList().map((t) => [t.id, t]));

  return db.reports.map((r) => {
    const type = r.targetType ?? 'pin';
    const tid = r.targetId ?? r.pinId;
    const reporter = userMap.get(r.reporterId);
    if (type === 'thought') {
      const th = thMap.get(tid);
      return {
        id: r.id,
        pinId: r.pinId,
        targetType: type,
        targetId: tid,
        pinTitle: th ? `Thought: ${th.body.slice(0, 72)}` : 'Removed thought',
        pinImageUrl: th?.images?.[0]?.url && isSafeAssetUrl(th.images[0].url) ? th.images[0].url : '/artwork/plate_tech_type.svg',
        reporterId: r.reporterId,
        reporterUsername: reporter?.username ?? 'creator',
        reason: r.reason,
        status: r.status,
        createdAt: r.createdAt,
      };
    }
    if (type === 'question') {
      const q = qMap.get(tid);
      return {
        id: r.id,
        pinId: r.pinId,
        targetType: type,
        targetId: tid,
        pinTitle: q ? `Question: ${q.title}` : 'Removed question',
        pinImageUrl: '/artwork/plate_business.svg',
        reporterId: r.reporterId,
        reporterUsername: reporter?.username ?? 'creator',
        reason: r.reason,
        status: r.status,
        createdAt: r.createdAt,
      };
    }
    if (type === 'brainstorm') {
      const bs = bsMap.get(tid);
      return {
        id: r.id,
        pinId: r.pinId,
        targetType: type,
        targetId: tid,
        pinTitle: bs ? `Brainstorm: ${bs.title}` : 'Removed session',
        pinImageUrl: '/artwork/plate_arch_plan.svg',
        reporterId: r.reporterId,
        reporterUsername: reporter?.username ?? 'creator',
        reason: r.reason,
        status: r.status,
        createdAt: r.createdAt,
      };
    }
    const pin = pinMap.get(tid);
    return {
      id: r.id,
      pinId: r.pinId || tid,
      targetType: type,
      targetId: tid,
      pinTitle: pin?.title ?? 'Removed content',
      pinImageUrl: pin && isSafeAssetUrl(pin.imageUrl) ? pin.imageUrl : '/artwork/plate_art.svg',
      reporterId: r.reporterId,
      reporterUsername: reporter?.username ?? 'creator',
      reason: r.reason,
      status: r.status,
      createdAt: r.createdAt,
    };
  });
}

export function resolveReportByAdmin(reportId: string, action: 'resolve' | 'dismiss' | 'remove_pin') {
  const report = db.reports.find((r) => r.id === reportId);
  if (!report) throw new Error('Report not found.');
  const type = report.targetType ?? 'pin';
  const tid = report.targetId ?? report.pinId;

  if (action === 'remove_pin') {
    if (type === 'pin' && db.pins.some((p) => p.id === tid)) {
      deletePin(tid, 'admin', true);
    } else if (type === 'question' && qList().some((q) => q.id === tid)) {
      deleteQuestion(tid, 'admin', true);
    } else if (type === 'brainstorm' && bsList().some((s) => s.id === tid)) {
      deleteBrainstormSession(tid, 'admin', true);
    } else if (type === 'thought' && thList().some((t) => t.id === tid)) {
      deleteThought(tid, 'admin', true);
    } else if (type === 'answer') {
      db.answers = aList().filter((a) => a.id !== tid);
    }
    report.status = 'resolved';
  } else if (action === 'resolve') {
    report.status = 'resolved';
  } else {
    report.status = 'dismissed';
  }
  persist();
  return { ok: true };
}

/* ---------- Direct Messages & User Directory ---------- */

export function listUsersDirectory(qRaw: string | undefined, viewerId?: string | null) {
  const q = (qRaw || '').trim().toLowerCase();
  return db.users
    .filter((u) => {
      if (u.suspended) return false;
      if (!q) return true;
      return `${u.displayName} ${u.username} ${u.bio} ${(u.academicInterests ?? []).join(' ')}`
        .toLowerCase()
        .includes(q);
    })
    .slice(0, 48)
    .map((u) => toPublicUser(u, viewerId));
}

function toRichMessageDto(
  m: NonNullable<DatabaseState['messages']>[number],
  userMap: Map<string, StoredUser>,
  msgMap: Map<string, NonNullable<DatabaseState['messages']>[number]>
) {
  const replyRaw = m.replyToId ? msgMap.get(m.replyToId) : null;
  const replyAuthor = replyRaw ? userMap.get(replyRaw.senderId) : undefined;
  return {
    id: m.id,
    senderId: m.senderId,
    recipientId: m.recipientId,
    groupId: m.groupId ?? null,
    body: m.body,
    replyToId: m.replyToId ?? null,
    replyToPreview: replyRaw
      ? {
          id: replyRaw.id,
          senderName: replyAuthor?.displayName || 'Member',
          body: replyRaw.audioUrl ? 'Voice message' : replyRaw.body.slice(0, 120),
        }
      : null,
    attachments: (m.attachments ?? []).filter((a) => isSafeAssetUrl(a.url)),
    audioUrl: m.audioUrl && isSafeAssetUrl(m.audioUrl) ? m.audioUrl : null,
    audioDurationSec: m.audioDurationSec ?? null,
    reactions: m.reactions ?? {},
    gameInvite: m.gameInvite ?? null,
    read: m.read,
    createdAt: m.createdAt,
    sender: compactUser(userMap.get(m.senderId)),
  };
}

export function getUnreadMessagesCount(userId: string): number {
  return msgList().filter((m) => !m.groupId && m.recipientId === userId && !m.read).length;
}

export function listConversations(userId: string) {
  const userMap = getUserMap();
  const threads = new Map<
    string,
    {
      partnerId: string;
      lastMessage: { id: string; senderId: string; body: string; createdAt: string };
      unreadCount: number;
    }
  >();

  const mine = msgList()
    .filter((m) => !m.groupId && (m.senderId === userId || m.recipientId === userId))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  for (const m of mine) {
    const partnerId = m.senderId === userId ? m.recipientId : m.senderId;
    const existing = threads.get(partnerId);
    const isUnread = m.recipientId === userId && !m.read;
    const previewBody = m.audioUrl
      ? 'Voice message'
      : m.gameInvite
        ? `Game invite: ${m.gameInvite.title}`
        : m.body || ((m.attachments ?? []).length > 0 ? 'Shared an attachment' : '');
    if (!existing) {
      threads.set(partnerId, {
        partnerId,
        lastMessage: { id: m.id, senderId: m.senderId, body: previewBody, createdAt: m.createdAt },
        unreadCount: isUnread ? 1 : 0,
      });
    } else if (isUnread) {
      existing.unreadCount += 1;
    }
  }

  const items = Array.from(threads.values()).map((t) => ({
    partner: compactUser(userMap.get(t.partnerId)),
    lastMessage: t.lastMessage,
    unreadCount: t.unreadCount,
  }));

  return {
    items,
    unreadTotal: getUnreadMessagesCount(userId),
  };
}

export function getConversationMessages(userId: string, partnerId: string) {
  const partner = db.users.find((u) => u.id === partnerId);
  if (!partner) return null;
  const userMap = getUserMap();
  const msgMap = new Map(msgList().map((x) => [x.id, x]));
  let markedAny = false;
  const messages = msgList()
    .filter(
      (m) =>
        !m.groupId &&
        ((m.senderId === userId && m.recipientId === partnerId) ||
          (m.senderId === partnerId && m.recipientId === userId))
    )
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map((m) => {
      if (m.recipientId === userId && !m.read) {
        m.read = true;
        markedAny = true;
      }
      return toRichMessageDto(m, userMap, msgMap);
    });

  if (markedAny) persist();
  return {
    partner: toPublicUser(partner, userId),
    messages,
  };
}

export function sendDirectMessage(
  senderId: string,
  recipientId: string,
  bodyRaw: string,
  extras?: {
    replyToId?: string | null;
    attachments?: StoredAttachment[];
    audioUrl?: string | null;
    audioDurationSec?: number | null;
    gameInvite?: StoredGameInvite | null;
  }
) {
  if (senderId === recipientId) {
    throw new Error('You cannot message yourself.');
  }
  const recipient = db.users.find((u) => u.id === recipientId && !u.suspended);
  if (!recipient) {
    throw new Error('Recipient not found.');
  }
  const attachments = Array.isArray(extras?.attachments)
    ? extras!.attachments.filter((a) => a && isSafeAssetUrl(a.url)).slice(0, 5)
    : [];
  const audioUrl = extras?.audioUrl && isSafeAssetUrl(extras.audioUrl) ? extras.audioUrl : null;
  const audioDurationSec = audioUrl ? Math.max(1, Math.min(300, Math.round(Number(extras?.audioDurationSec) || 1))) : null;
  const gameInvite = extras?.gameInvite && extras.gameInvite.roomId ? extras.gameInvite : null;
  const body = (bodyRaw || '').trim().slice(0, 1200);
  if (!body && attachments.length === 0 && !audioUrl && !gameInvite) {
    throw new Error('Message cannot be empty.');
  }
  const replyToId =
    extras?.replyToId && msgList().some((m) => m.id === extras.replyToId) ? extras.replyToId : null;
  const message = {
    id: `dm-${crypto.randomUUID().slice(0, 8)}`,
    senderId,
    recipientId,
    groupId: null,
    body,
    replyToId,
    attachments,
    audioUrl,
    audioDurationSec,
    reactions: {},
    gameInvite,
    read: false,
    createdAt: new Date().toISOString(),
  };
  msgList().push(message);
  persist();
  const userMap = getUserMap();
  const msgMap = new Map(msgList().map((x) => [x.id, x]));
  return toRichMessageDto(message, userMap, msgMap);
}

export function getMessageById(messageId: string) {
  return msgList().find((m) => m.id === messageId) ?? null;
}

export function toggleMessageReaction(messageId: string, userId: string, emojiRaw: string) {
  const m = msgList().find((x) => x.id === messageId);
  if (!m) throw new Error('Message not found.');
  if (m.groupId) {
    const grp = gcList().find((g) => g.id === m.groupId);
    if (!grp || !grp.memberIds.includes(userId)) {
      throw new Error('Not authorized to react to this message.');
    }
  } else if (m.senderId !== userId && m.recipientId !== userId) {
    throw new Error('Not authorized to react to this message.');
  }
  const allowedEmojis = new Set(['👍', '❤️', '😂', '🔥', '💡', '👏', '😮', '🎯']);
  const emoji = emojiRaw.trim();
  if (!allowedEmojis.has(emoji)) throw new Error('Unsupported reaction.');
  if (!m.reactions) m.reactions = {};
  const list = Array.isArray(m.reactions[emoji]) ? m.reactions[emoji] : [];
  if (list.includes(userId)) {
    m.reactions[emoji] = list.filter((id) => id !== userId);
    if (m.reactions[emoji].length === 0) delete m.reactions[emoji];
  } else {
    m.reactions[emoji] = [...list, userId];
  }
  persist();
  return { messageId: m.id, groupId: m.groupId ?? null, senderId: m.senderId, recipientId: m.recipientId, reactions: m.reactions };
}

export function searchMessages(userId: string, queryRaw: string) {
  const q = (queryRaw || '').trim().toLowerCase();
  if (!q) return [];
  const userMap = getUserMap();
  const groupIds = new Set(gcList().filter((g) => g.memberIds.includes(userId)).map((g) => g.id));
  const msgMap = new Map(msgList().map((x) => [x.id, x]));
  return msgList()
    .filter((m) => {
      const accessible = m.groupId ? groupIds.has(m.groupId) : m.senderId === userId || m.recipientId === userId;
      if (!accessible) return false;
      return m.body.toLowerCase().includes(q) || (m.gameInvite?.title || '').toLowerCase().includes(q);
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 30)
    .map((m) => {
      const dto = toRichMessageDto(m, userMap, msgMap);
      const partnerId = !m.groupId ? (m.senderId === userId ? m.recipientId : m.senderId) : null;
      const partner = partnerId ? compactUser(userMap.get(partnerId)) : null;
      const grp = m.groupId ? gcList().find((g) => g.id === m.groupId) : null;
      return { ...dto, partner, groupName: grp?.name ?? null };
    });
}

/* ---------- Group Chats ---------- */

function toGroupChatSummary(g: StoredGroupChat, viewerId: string) {
  const userMap = getUserMap();
  const lastRaw = msgList()
    .filter((m) => m.groupId === g.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  return {
    id: g.id,
    name: g.name,
    description: g.description,
    creatorId: g.creatorId,
    memberIds: g.memberIds,
    members: g.memberIds.map((uid) => compactUser(userMap.get(uid))).filter((u) => u.id !== 'deleted'),
    isMember: g.memberIds.includes(viewerId),
    lastMessage: lastRaw
      ? {
          id: lastRaw.id,
          senderId: lastRaw.senderId,
          senderName: userMap.get(lastRaw.senderId)?.displayName || 'Member',
          body: lastRaw.audioUrl
            ? 'Voice message'
            : lastRaw.gameInvite
              ? `Game invite: ${lastRaw.gameInvite.title}`
              : lastRaw.body || 'Attachment',
          createdAt: lastRaw.createdAt,
        }
      : null,
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
  };
}

export function getGroupChatById(groupId: string) {
  return gcList().find((g) => g.id === groupId) ?? null;
}

export function listGroupChats(userId: string) {
  return gcList()
    .filter((g) => g.memberIds.includes(userId))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map((g) => toGroupChatSummary(g, userId));
}

export function createGroupChat(
  creatorId: string,
  input: { name: string; description?: string; memberIds: string[] }
) {
  const name = input.name.trim().slice(0, 80);
  if (name.length < 2) throw new Error('Group name must be at least 2 characters.');
  const description = (input.description || '').trim().slice(0, 240);
  const validUserIds = new Set(db.users.filter((u) => !u.suspended).map((u) => u.id));
  const members = Array.from(
    new Set([creatorId, ...(input.memberIds ?? []).filter((id) => validUserIds.has(id))])
  ).slice(0, 40);
  if (members.length < 2) throw new Error('Add at least one member to create a group chat.');
  const now = new Date().toISOString();
  const group: StoredGroupChat = {
    id: `grp-${crypto.randomUUID().slice(0, 8)}`,
    name,
    description,
    creatorId,
    memberIds: members,
    createdAt: now,
    updatedAt: now,
  };
  gcList().unshift(group);
  persist();
  return toGroupChatSummary(group, creatorId);
}

export function getGroupMessages(userId: string, groupId: string) {
  const group = gcList().find((g) => g.id === groupId);
  if (!group) return null;
  if (!group.memberIds.includes(userId)) {
    throw new Error('You are not a member of this group chat.');
  }
  const userMap = getUserMap();
  const msgMap = new Map(msgList().map((x) => [x.id, x]));
  const messages = msgList()
    .filter((m) => m.groupId === groupId)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map((m) => toRichMessageDto(m, userMap, msgMap));
  return {
    group: toGroupChatSummary(group, userId),
    messages,
  };
}

export function sendGroupMessage(
  senderId: string,
  groupId: string,
  bodyRaw: string,
  extras?: {
    replyToId?: string | null;
    attachments?: StoredAttachment[];
    audioUrl?: string | null;
    audioDurationSec?: number | null;
    gameInvite?: StoredGameInvite | null;
  }
) {
  const group = gcList().find((g) => g.id === groupId);
  if (!group) throw new Error('Group chat not found.');
  if (!group.memberIds.includes(senderId)) {
    throw new Error('You are not a member of this group chat.');
  }
  const attachments = Array.isArray(extras?.attachments)
    ? extras!.attachments.filter((a) => a && isSafeAssetUrl(a.url)).slice(0, 5)
    : [];
  const audioUrl = extras?.audioUrl && isSafeAssetUrl(extras.audioUrl) ? extras.audioUrl : null;
  const audioDurationSec = audioUrl ? Math.max(1, Math.min(300, Math.round(Number(extras?.audioDurationSec) || 1))) : null;
  const gameInvite = extras?.gameInvite && extras.gameInvite.roomId ? extras.gameInvite : null;
  const body = (bodyRaw || '').trim().slice(0, 1200);
  if (!body && attachments.length === 0 && !audioUrl && !gameInvite) {
    throw new Error('Message cannot be empty.');
  }
  const replyToId =
    extras?.replyToId && msgList().some((m) => m.id === extras.replyToId) ? extras.replyToId : null;
  const now = new Date().toISOString();
  const message = {
    id: `gm-${crypto.randomUUID().slice(0, 8)}`,
    senderId,
    recipientId: groupId,
    groupId,
    body,
    replyToId,
    attachments,
    audioUrl,
    audioDurationSec,
    reactions: {},
    gameInvite,
    read: true,
    createdAt: now,
  };
  msgList().push(message);
  group.updatedAt = now;
  persist();
  const userMap = getUserMap();
  const msgMap = new Map(msgList().map((x) => [x.id, x]));
  return { message: toRichMessageDto(message, userMap, msgMap), memberIds: group.memberIds };
}

export function addGroupMember(actorId: string, groupId: string, targetUserId: string) {
  const group = gcList().find((g) => g.id === groupId);
  if (!group) throw new Error('Group chat not found.');
  if (!group.memberIds.includes(actorId)) {
    throw new Error('Only group members can add new participants.');
  }
  const target = db.users.find((u) => u.id === targetUserId && !u.suspended);
  if (!target) throw new Error('User not found.');
  if (!group.memberIds.includes(targetUserId)) {
    group.memberIds.push(targetUserId);
    group.updatedAt = new Date().toISOString();
    persist();
  }
  return toGroupChatSummary(group, actorId);
}

/* ---------- Games History & Leaderboards ---------- */

export function recordGameFinished(record: Omit<StoredGameRecord, 'id' | 'finishedAt'>) {
  const entry: StoredGameRecord = {
    ...record,
    id: `gr-${crypto.randomUUID().slice(0, 8)}`,
    finishedAt: new Date().toISOString(),
  };
  grList().unshift(entry);
  if (grList().length > 500) {
    db.gameRecords = grList().slice(0, 500);
  }
  if (entry.winnerId && !entry.winnerId.startsWith('bot-')) {
    adjustReputation(entry.winnerId, entry.mode === 'multiplayer' ? 12 : 5);
  }
  persist();
  return entry;
}

export function listGameHistory(userId?: string | null, limit = 40) {
  const userMap = getUserMap();
  return grList()
    .filter((g) => !userId || g.playerIds.includes(userId))
    .slice(0, limit)
    .map((g) => ({
      ...g,
      players: g.playerIds.map((pid) =>
        pid.startsWith('bot-')
          ? { id: pid, username: 'mindra-bot', displayName: 'Mindra Bot', avatarUrl: null, reputation: 0, isDemo: false }
          : compactUser(userMap.get(pid))
      ),
      winner:
        !g.winnerId
          ? null
          : g.winnerId.startsWith('bot-')
            ? { id: g.winnerId, username: 'mindra-bot', displayName: 'Mindra Bot', avatarUrl: null, reputation: 0, isDemo: false }
            : compactUser(userMap.get(g.winnerId)),
    }));
}

export function getGamesLeaderboard() {
  const userMap = getUserMap();
  const stats = new Map<
    string,
    {
      userId: string;
      wins: number;
      losses: number;
      draws: number;
      gamesPlayed: number;
      points: number;
      byGame: Record<GameType, number>;
    }
  >();
  const ensure = (uid: string) => {
    let s = stats.get(uid);
    if (!s) {
      s = {
        userId: uid,
        wins: 0,
        losses: 0,
        draws: 0,
        gamesPlayed: 0,
        points: 0,
        byGame: { whot: 0, chess: 0, ludo: 0, checkers: 0, scrabble: 0 },
      };
      stats.set(uid, s);
    }
    return s;
  };
  for (const g of grList()) {
    for (const pid of g.playerIds) {
      if (pid.startsWith('bot-')) continue;
      if (!userMap.has(pid)) continue;
      const s = ensure(pid);
      s.gamesPlayed += 1;
      if (g.winnerId === null) {
        s.draws += 1;
        s.points += 1;
      } else if (g.winnerId === pid) {
        s.wins += 1;
        s.points += g.mode === 'multiplayer' ? 3 : 2;
        s.byGame[g.gameType] = (s.byGame[g.gameType] ?? 0) + 1;
      } else {
        s.losses += 1;
      }
    }
  }
  return Array.from(stats.values())
    .map((s) => ({
      ...s,
      winRate: s.gamesPlayed > 0 ? Math.round((s.wins / s.gamesPlayed) * 100) : 0,
      user: compactUser(userMap.get(s.userId)),
    }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins || b.winRate - a.winRate)
    .slice(0, 25);
}


