import crypto from 'node:crypto';
import { Chess } from 'chess.js';
import englishWords from 'an-array-of-english-words';
import type { GameType, StoredGameRecord } from './seed.ts';

/* ============================================================================
   SERVER-AUTHORITATIVE GAMES ENGINE
   Supports: WHOT!, Chess, Checkers, Ludo, Scrabble
   Both AI opponents and real-time multiplayer rooms with history & leaderboard.
   ============================================================================ */

export interface GamePlayer {
  id: string; // userId or 'ai-bot' / 'ai-bot-2' ...
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isAi: boolean;
  seat: number;
}

export interface GameRoomInternal {
  id: string;
  code: string;
  gameType: GameType;
  mode: 'ai' | 'multiplayer';
  status: 'waiting' | 'active' | 'finished';
  hostId: string;
  maxPlayers: number;
  players: GamePlayer[];
  turnUserId: string | null;
  winnerId: string | null;
  draw: boolean;
  summary: string;
  movesCount: number;
  state: unknown;
  createdAt: string;
  updatedAt: string;
}

const AI_ID = 'ai-mindra';
const rooms = new Map<string, GameRoomInternal>();
const roomsByCode = new Map<string, string>();
let onRecordFinished: ((record: StoredGameRecord) => void) | null = null;
let onRoomUpdated: ((room: GameRoomInternal) => void) | null = null;

export function configureGamesHooks(hooks: {
  onRecordFinished: (record: StoredGameRecord) => void;
  onRoomUpdated: (room: GameRoomInternal) => void;
}) {
  onRecordFinished = hooks.onRecordFinished;
  onRoomUpdated = hooks.onRoomUpdated;
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return `MN-${out}`;
}

function makeAiPlayer(seat: number, label = 'Mindra Bot'): GamePlayer {
  return {
    id: seat === 1 ? AI_ID : `${AI_ID}-${seat}`,
    username: `mindra.bot.${seat}`,
    displayName: label,
    avatarUrl: null,
    isAi: true,
    seat,
  };
}

function isAiId(id: string | null | undefined): boolean {
  return Boolean(id && id.startsWith(AI_ID));
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* ============================================================================
   1. WHOT! ENGINE
   ============================================================================ */
export type WhotShape = 'circle' | 'triangle' | 'cross' | 'square' | 'star' | 'whot';

export interface WhotCard {
  id: string;
  shape: WhotShape;
  number: number; // 20 for whot wild
}

interface WhotState {
  deck: WhotCard[];
  discard: WhotCard[];
  hands: Record<string, WhotCard[]>;
  calledShape: Exclude<WhotShape, 'whot'> | null;
  pendingPick: number; // accumulated Pick Two / Pick Three
  pendingType: 0 | 2 | 5;
  lastAction: string;
}

function buildWhotDeck(): WhotCard[] {
  const cards: WhotCard[] = [];
  const specs: Array<[Exclude<WhotShape, 'whot'>, number[]]> = [
    ['circle', [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14]],
    ['triangle', [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14]],
    ['cross', [1, 2, 3, 5, 7, 10, 11, 13, 14]],
    ['square', [1, 2, 3, 5, 7, 10, 11, 13, 14]],
    ['star', [1, 2, 3, 4, 5, 7, 8]],
  ];
  let idx = 0;
  for (const [shape, nums] of specs) {
    for (const num of nums) {
      cards.push({ id: `w-${idx++}`, shape, number: num });
    }
  }
  for (let i = 0; i < 5; i++) {
    cards.push({ id: `w-wild-${i}`, shape: 'whot', number: 20 });
  }
  return shuffle(cards);
}

function initWhotState(players: GamePlayer[]): WhotState {
  const deck = buildWhotDeck();
  const hands: Record<string, WhotCard[]> = {};
  for (const p of players) {
    hands[p.id] = deck.splice(0, 6);
  }
  // Pick a non-action starter card if possible
  let starterIdx = deck.findIndex((c) => c.shape !== 'whot' && ![1, 2, 5, 8, 14].includes(c.number));
  if (starterIdx < 0) starterIdx = 0;
  const [starter] = deck.splice(starterIdx, 1);
  return {
    deck,
    discard: [starter],
    hands,
    calledShape: null,
    pendingPick: 0,
    pendingType: 0,
    lastAction: `Opening card: ${starter.shape} ${starter.number}`,
  };
}

function ensureWhotDeck(state: WhotState) {
  if (state.deck.length > 0) return;
  if (state.discard.length <= 1) return;
  const top = state.discard[state.discard.length - 1];
  const rest = state.discard.slice(0, -1);
  state.deck = shuffle(rest);
  state.discard = [top];
}

function whotCanPlay(state: WhotState, card: WhotCard): boolean {
  const top = state.discard[state.discard.length - 1];
  if (!top) return true;
  if (state.pendingPick > 0) {
    if (state.pendingType === 2 && card.number === 2) return true;
    if (state.pendingType === 5 && card.number === 5) return true;
    return false;
  }
  if (card.shape === 'whot') return true;
  if (state.calledShape) {
    return card.shape === state.calledShape;
  }
  return card.shape === top.shape || card.number === top.number;
}

function nextPlayerIndex(players: GamePlayer[], currentId: string, step = 1): number {
  const idx = players.findIndex((p) => p.id === currentId);
  return (idx + step + players.length) % players.length;
}

function applyWhotMove(
  room: GameRoomInternal,
  playerId: string,
  payload: Record<string, unknown>
) {
  const state = room.state as WhotState;
  const hand = state.hands[playerId];
  if (!hand) throw new Error('Invalid player.');
  const action = String(payload.action || '');

  if (action === 'draw') {
    const drawCount = state.pendingPick > 0 ? state.pendingPick : 1;
    const drawn: WhotCard[] = [];
    for (let i = 0; i < drawCount; i++) {
      ensureWhotDeck(state);
      const card = state.deck.shift();
      if (card) {
        hand.push(card);
        drawn.push(card);
      }
    }
    const actor = room.players.find((p) => p.id === playerId)?.displayName ?? 'Player';
    state.lastAction =
      state.pendingPick > 0
        ? `${actor} drew ${drawn.length} penalty cards`
        : `${actor} went to market (drew 1)`;
    state.pendingPick = 0;
    state.pendingType = 0;
    room.turnUserId = room.players[nextPlayerIndex(room.players, playerId, 1)].id;
    room.movesCount += 1;
    return;
  }

  if (action === 'play') {
    const cardId = String(payload.cardId || '');
    const cardIdx = hand.findIndex((c) => c.id === cardId);
    if (cardIdx < 0) throw new Error('Card not in your hand.');
    const card = hand[cardIdx];
    if (!whotCanPlay(state, card)) {
      throw new Error('That card cannot be played on the current pile.');
    }
    hand.splice(cardIdx, 1);
    state.discard.push(card);
    state.calledShape = null;
    const actor = room.players.find((p) => p.id === playerId)?.displayName ?? 'Player';
    room.movesCount += 1;

    if (hand.length === 0) {
      finishRoom(room, playerId, false, `${actor} played ${card.shape} ${card.number} and won WHOT!`);
      return;
    }

    if (card.shape === 'whot') {
      const requested = String(payload.chosenShape || 'circle') as Exclude<WhotShape, 'whot'>;
      const validShapes: Array<Exclude<WhotShape, 'whot'>> = ['circle', 'triangle', 'cross', 'square', 'star'];
      state.calledShape = validShapes.includes(requested) ? requested : 'circle';
      state.lastAction = `${actor} played WHOT! and called ${state.calledShape}`;
      room.turnUserId = room.players[nextPlayerIndex(room.players, playerId, 1)].id;
      return;
    }

    if (card.number === 1) {
      state.lastAction = `${actor} played Hold On (1) — plays again!`;
      room.turnUserId = playerId;
      return;
    }

    if (card.number === 2) {
      state.pendingPick += 2;
      state.pendingType = 2;
      state.lastAction = `${actor} played Pick Two! (+${state.pendingPick})`;
      room.turnUserId = room.players[nextPlayerIndex(room.players, playerId, 1)].id;
      return;
    }

    if (card.number === 5) {
      state.pendingPick += 3;
      state.pendingType = 5;
      state.lastAction = `${actor} played Pick Three! (+${state.pendingPick})`;
      room.turnUserId = room.players[nextPlayerIndex(room.players, playerId, 1)].id;
      return;
    }

    if (card.number === 8) {
      state.lastAction = `${actor} played Suspension (8) — next player skipped!`;
      room.turnUserId = room.players[nextPlayerIndex(room.players, playerId, room.players.length > 2 ? 2 : 0)].id;
      return;
    }

    if (card.number === 14) {
      for (const other of room.players) {
        if (other.id === playerId) continue;
        ensureWhotDeck(state);
        const drawn = state.deck.shift();
        if (drawn) state.hands[other.id].push(drawn);
      }
      state.lastAction = `${actor} played General Market (14) — everyone else draws 1!`;
      room.turnUserId = playerId;
      return;
    }

    state.lastAction = `${actor} played ${card.shape} ${card.number}`;
    room.turnUserId = room.players[nextPlayerIndex(room.players, playerId, 1)].id;
    return;
  }

  throw new Error('Unknown WHOT action.');
}

function runWhotAi(room: GameRoomInternal, aiId: string) {
  const state = room.state as WhotState;
  const hand = state.hands[aiId] || [];
  const playable = hand.filter((c) => whotCanPlay(state, c));
  if (playable.length === 0) {
    applyWhotMove(room, aiId, { action: 'draw' });
    return;
  }
  // Prefer action cards first, save whot wild for last
  const sorted = [...playable].sort((a, b) => {
    const score = (c: WhotCard) =>
      c.shape === 'whot' ? 1 : [2, 5, 1, 8, 14].includes(c.number) ? 3 : 2;
    return score(b) - score(a);
  });
  const pick = sorted[0];
  let chosenShape: Exclude<WhotShape, 'whot'> = 'circle';
  if (pick.shape === 'whot') {
    const counts: Record<Exclude<WhotShape, 'whot'>, number> = {
      circle: 0,
      triangle: 0,
      cross: 0,
      square: 0,
      star: 0,
    };
    for (const c of hand) {
      if (c.shape !== 'whot') counts[c.shape]++;
    }
    chosenShape = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
      'circle') as Exclude<WhotShape, 'whot'>;
  }
  applyWhotMove(room, aiId, { action: 'play', cardId: pick.id, chosenShape });
}

/* ============================================================================
   2. CHESS ENGINE (chess.js)
   ============================================================================ */
interface ChessState {
  fen: string;
  history: string[];
  lastMove: { from: string; to: string; san: string } | null;
  whiteId: string;
  blackId: string;
}

const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function initChessState(players: GamePlayer[]): ChessState {
  const chess = new Chess();
  return {
    fen: chess.fen(),
    history: [],
    lastMove: null,
    whiteId: players[0].id,
    blackId: players[1].id,
  };
}

function applyChessMove(room: GameRoomInternal, playerId: string, payload: Record<string, unknown>) {
  const state = room.state as ChessState;
  const chess = new Chess(state.fen);
  const expectedColor = chess.turn();
  const expectedPlayerId = expectedColor === 'w' ? state.whiteId : state.blackId;
  if (playerId !== expectedPlayerId) throw new Error('Not your turn.');
  const from = String(payload.from || '').trim().toLowerCase();
  const to = String(payload.to || '').trim().toLowerCase();
  const promotion = typeof payload.promotion === 'string' ? payload.promotion.toLowerCase() : 'q';

  let move;
  try {
    move = chess.move({ from, to, promotion });
  } catch {
    throw new Error('Illegal chess move.');
  }
  if (!move) throw new Error('Illegal chess move.');

  state.fen = chess.fen();
  state.history.push(move.san);
  state.lastMove = { from: move.from, to: move.to, san: move.san };
  room.movesCount += 1;

  if (chess.isCheckmate()) {
    const actor = room.players.find((p) => p.id === playerId)?.displayName ?? 'Player';
    finishRoom(room, playerId, false, `Checkmate! ${actor} wins with ${move.san}.`);
    return;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
    finishRoom(room, null, true, 'Game ended in a draw.');
    return;
  }
  room.turnUserId = chess.turn() === 'w' ? state.whiteId : state.blackId;
}

function evaluateChessBoard(chess: Chess): number {
  const board = chess.board();
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const centerBonus = (r >= 2 && r <= 5 && c >= 2 && c <= 5) ? 0.15 : 0;
      const val = (PIECE_VALUES[p.type] || 0) + centerBonus;
      score += p.color === 'w' ? val : -val;
    }
  }
  return score;
}

function runChessAi(room: GameRoomInternal, aiId: string) {
  const state = room.state as ChessState;
  const chess = new Chess(state.fen);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return;

  const isWhite = chess.turn() === 'w';
  let bestScore = isWhite ? -9999 : 9999;
  let bestMoves = [moves[0]];

  for (const m of moves) {
    chess.move(m);
    let score = evaluateChessBoard(chess);
    if (chess.isCheckmate()) {
      score = isWhite ? 999 : -999;
    } else if (chess.isCheck()) {
      score += isWhite ? 0.4 : -0.4;
    }
    chess.undo();

    if (isWhite) {
      if (score > bestScore + 0.01) {
        bestScore = score;
        bestMoves = [m];
      } else if (Math.abs(score - bestScore) <= 0.01) {
        bestMoves.push(m);
      }
    } else {
      if (score < bestScore - 0.01) {
        bestScore = score;
        bestMoves = [m];
      } else if (Math.abs(score - bestScore) <= 0.01) {
        bestMoves.push(m);
      }
    }
  }
  const chosen = bestMoves[crypto.randomInt(0, bestMoves.length)];
  applyChessMove(room, aiId, { from: chosen.from, to: chosen.to, promotion: chosen.promotion || 'q' });
}

/* ============================================================================
   3. CHECKERS (8x8 Forced-Capture Draughts)
   ============================================================================ */
type CheckerCell = null | 'r' | 'R' | 'b' | 'B'; // r=red(bottom, moves up -1), b=black(top, moves down +1)

interface CheckersState {
  board: CheckerCell[][];
  redId: string;
  blackId: string;
  chainPos: [number, number] | null;
  lastMove: string;
}

interface CheckerMove {
  from: [number, number];
  to: [number, number];
  capture?: [number, number];
}

function initCheckersState(players: GamePlayer[]): CheckersState {
  const board: CheckerCell[][] = Array.from({ length: 8 }, () => Array<CheckerCell>(8).fill(null));
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) board[r][c] = 'b';
    }
  }
  for (let r = 5; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) board[r][c] = 'r';
    }
  }
  return {
    board,
    redId: players[0].id,
    blackId: players[1].id,
    chainPos: null,
    lastMove: 'Red moves first.',
  };
}

function getCheckerMovesForPiece(board: CheckerCell[][], r: number, c: number): CheckerMove[] {
  const cell = board[r][c];
  if (!cell) return [];
  const isRed = cell.toLowerCase() === 'r';
  const isKing = cell === 'R' || cell === 'B';
  const dirs: Array<[number, number]> = [];
  if (isRed || isKing) dirs.push([-1, -1], [-1, 1]);
  if (!isRed || isKing) dirs.push([1, -1], [1, 1]);

  const captures: CheckerMove[] = [];
  const steps: CheckerMove[] = [];
  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
    if (!board[nr][nc]) {
      steps.push({ from: [r, c], to: [nr, nc] });
    } else if (board[nr][nc]!.toLowerCase() !== cell.toLowerCase()) {
      const jr = r + dr * 2;
      const jc = c + dc * 2;
      if (jr >= 0 && jr <= 7 && jc >= 0 && jc <= 7 && !board[jr][jc]) {
        captures.push({ from: [r, c], to: [jr, jc], capture: [nr, nc] });
      }
    }
  }
  return captures.length > 0 ? captures : steps;
}

function getLegalCheckerMoves(state: CheckersState, color: 'r' | 'b'): CheckerMove[] {
  if (state.chainPos) {
    const [r, c] = state.chainPos;
    return getCheckerMovesForPiece(state.board, r, c).filter((m) => Boolean(m.capture));
  }
  const allCaptures: CheckerMove[] = [];
  const allSteps: CheckerMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = state.board[r][c];
      if (!cell || cell.toLowerCase() !== color) continue;
      for (const m of getCheckerMovesForPiece(state.board, r, c)) {
        if (m.capture) allCaptures.push(m);
        else allSteps.push(m);
      }
    }
  }
  return allCaptures.length > 0 ? allCaptures : allSteps;
}

function applyCheckersMove(room: GameRoomInternal, playerId: string, payload: Record<string, unknown>) {
  const state = room.state as CheckersState;
  const color: 'r' | 'b' = playerId === state.redId ? 'r' : 'b';
  const legal = getLegalCheckerMoves(state, color);
  const fromR = Number(payload.fromR);
  const fromC = Number(payload.fromC);
  const toR = Number(payload.toR);
  const toC = Number(payload.toC);
  const move = legal.find(
    (m) => m.from[0] === fromR && m.from[1] === fromC && m.to[0] === toR && m.to[1] === toC
  );
  if (!move) throw new Error('Illegal checkers move (captures are mandatory).');

  let piece = state.board[fromR][fromC]!;
  state.board[fromR][fromC] = null;
  if (move.capture) {
    state.board[move.capture[0]][move.capture[1]] = null;
  }
  let promoted = false;
  if (piece === 'r' && toR === 0) {
    piece = 'R';
    promoted = true;
  } else if (piece === 'b' && toR === 7) {
    piece = 'B';
    promoted = true;
  }
  state.board[toR][toC] = piece;
  room.movesCount += 1;

  // Check multi-jump chain
  if (move.capture && !promoted) {
    const followUps = getCheckerMovesForPiece(state.board, toR, toC).filter((m) => Boolean(m.capture));
    if (followUps.length > 0) {
      state.chainPos = [toR, toC];
      state.lastMove = `${color === 'r' ? 'Red' : 'Black'} captured and can jump again!`;
      room.turnUserId = playerId;
      return;
    }
  }
  state.chainPos = null;
  const nextColor: 'r' | 'b' = color === 'r' ? 'b' : 'r';
  const nextId = nextColor === 'r' ? state.redId : state.blackId;
  const nextMoves = getLegalCheckerMoves(state, nextColor);
  if (nextMoves.length === 0) {
    const actor = room.players.find((p) => p.id === playerId)?.displayName ?? 'Player';
    finishRoom(room, playerId, false, `${actor} wins Checkers!`);
    return;
  }
  state.lastMove = move.capture
    ? `${color === 'r' ? 'Red' : 'Black'} captured a piece${promoted ? ' & crowned a king' : ''}.`
    : `${color === 'r' ? 'Red' : 'Black'} moved${promoted ? ' & crowned a king' : ''}.`;
  room.turnUserId = nextId;
}

function runCheckersAi(room: GameRoomInternal, aiId: string) {
  const state = room.state as CheckersState;
  const color: 'r' | 'b' = aiId === state.redId ? 'r' : 'b';
  const moves = getLegalCheckerMoves(state, color);
  if (moves.length === 0) return;
  const scored = moves.map((m) => {
    let score = 0;
    if (m.capture) score += 10;
    if (color === 'b' && m.to[0] === 7) score += 6;
    if (color === 'r' && m.to[0] === 0) score += 6;
    if (m.to[1] === 0 || m.to[1] === 7) score += 1;
    score += Math.random() * 0.5;
    return { m, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const pick = scored[0].m;
  applyCheckersMove(room, aiId, {
    fromR: pick.from[0],
    fromC: pick.from[1],
    toR: pick.to[0],
    toC: pick.to[1],
  });
}

/* ============================================================================
   4. LUDO ENGINE (2–4 players, 52-square ring + 6-square home stretch)
   ============================================================================ */
interface LudoState {
  // positions: -1 = yard, 0..50 = steps along personal path, 51..56 = home stretch (56 = finished)
  tokens: Record<string, number[]>;
  offsets: Record<string, number>; // start index on shared 52-square ring
  dice: number | null;
  mustMove: boolean;
  lastAction: string;
}

const LUDO_SAFE_GLOBALS = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const LUDO_OFFSETS = [0, 13, 26, 39];

function initLudoState(players: GamePlayer[]): LudoState {
  const tokens: Record<string, number[]> = {};
  const offsets: Record<string, number> = {};
  players.forEach((p, idx) => {
    tokens[p.id] = [-1, -1, -1, -1];
    // For 2 players, place them opposite (0 and 26)
    offsets[p.id] = players.length === 2 ? (idx === 0 ? 0 : 26) : LUDO_OFFSETS[idx % 4];
  });
  return {
    tokens,
    offsets,
    dice: null,
    mustMove: false,
    lastAction: 'Roll the die to begin.',
  };
}

function ludoGlobalPos(state: LudoState, playerId: string, relStep: number): number | null {
  if (relStep < 0 || relStep > 50) return null;
  return (state.offsets[playerId] + relStep) % 52;
}

function ludoCanMoveToken(relStep: number, roll: number): boolean {
  if (relStep === 56) return false;
  if (relStep === -1) return roll === 6;
  return relStep + roll <= 56;
}

function applyLudoMove(room: GameRoomInternal, playerId: string, payload: Record<string, unknown>) {
  const state = room.state as LudoState;
  const action = String(payload.action || '');
  const actor = room.players.find((p) => p.id === playerId)?.displayName ?? 'Player';

  if (action === 'roll') {
    if (state.mustMove) throw new Error('Move a token before rolling again.');
    const roll = crypto.randomInt(1, 7);
    state.dice = roll;
    room.movesCount += 1;
    const myTokens = state.tokens[playerId] || [];
    const movable = myTokens.some((pos) => ludoCanMoveToken(pos, roll));
    if (!movable) {
      state.lastAction = `${actor} rolled ${roll} — no legal moves.`;
      state.mustMove = false;
      state.dice = null;
      room.turnUserId = room.players[nextPlayerIndex(room.players, playerId, 1)].id;
      return;
    }
    state.mustMove = true;
    state.lastAction = `${actor} rolled a ${roll}. Choose a token.`;
    return;
  }

  if (action === 'move') {
    if (!state.mustMove || state.dice === null) throw new Error('Roll the die first.');
    const tokenIdx = Number(payload.tokenIdx);
    const myTokens = state.tokens[playerId];
    if (!myTokens || tokenIdx < 0 || tokenIdx > 3) throw new Error('Invalid token.');
    const roll = state.dice;
    const cur = myTokens[tokenIdx];
    if (!ludoCanMoveToken(cur, roll)) throw new Error('That token cannot move with this roll.');

    const nextPos = cur === -1 ? 0 : cur + roll;
    myTokens[tokenIdx] = nextPos;
    let bonusTurn = roll === 6 || nextPos === 56;
    let captureText = '';

    // Check capture on shared ring
    const glob = ludoGlobalPos(state, playerId, nextPos);
    if (glob !== null && !LUDO_SAFE_GLOBALS.has(glob)) {
      for (const other of room.players) {
        if (other.id === playerId) continue;
        const oTokens = state.tokens[other.id];
        for (let i = 0; i < 4; i++) {
          const oGlob = ludoGlobalPos(state, other.id, oTokens[i]);
          if (oGlob === glob) {
            oTokens[i] = -1;
            bonusTurn = true;
            captureText = ` and sent ${other.displayName}'s token home!`;
          }
        }
      }
    }

    state.dice = null;
    state.mustMove = false;
    room.movesCount += 1;

    if (myTokens.every((t) => t === 56)) {
      finishRoom(room, playerId, false, `${actor} brought all 4 tokens home and won Ludo!`);
      return;
    }

    state.lastAction =
      nextPos === 56
        ? `${actor} brought a token home! Bonus roll.`
        : cur === -1
          ? `${actor} brought a token onto the board${captureText}`
          : `${actor} moved ${roll} spaces${captureText}`;

    if (!bonusTurn) {
      room.turnUserId = room.players[nextPlayerIndex(room.players, playerId, 1)].id;
    }
    return;
  }

  throw new Error('Unknown Ludo action.');
}

function runLudoAi(room: GameRoomInternal, aiId: string) {
  const state = room.state as LudoState;
  if (!state.mustMove) {
    applyLudoMove(room, aiId, { action: 'roll' });
  }
  if (room.turnUserId === aiId && state.mustMove && state.dice !== null) {
    const roll = state.dice;
    const myTokens = state.tokens[aiId];
    const choices = [0, 1, 2, 3].filter((idx) => ludoCanMoveToken(myTokens[idx], roll));
    if (choices.length > 0) {
      // Score: capture > finish > exit yard > advance furthest token
      let best = choices[0];
      let bestScore = -1;
      for (const idx of choices) {
        const cur = myTokens[idx];
        const nextPos = cur === -1 ? 0 : cur + roll;
        let score = nextPos;
        if (nextPos === 56) score += 200;
        if (cur === -1) score += 80;
        const glob = ludoGlobalPos(state, aiId, nextPos);
        if (glob !== null && !LUDO_SAFE_GLOBALS.has(glob)) {
          for (const other of room.players) {
            if (other.id === aiId) continue;
            if (state.tokens[other.id].some((ot) => ludoGlobalPos(state, other.id, ot) === glob)) {
              score += 150;
            }
          }
        }
        if (score > bestScore) {
          bestScore = score;
          best = idx;
        }
      }
      applyLudoMove(room, aiId, { action: 'move', tokenIdx: best });
    }
  }
}

/* ============================================================================
   5. SCRABBLE ENGINE (15x15 board, real dictionary, full bonus scoring)
   ============================================================================ */
const SCRABBLE_DICT = new Set<string>(
  (englishWords as string[]).filter((w) => w.length >= 2 && w.length <= 15).map((w) => w.toUpperCase())
);

const SCRABBLE_POINTS: Record<string, number> = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
  _: 0,
};

const SCRABBLE_DIST: Array<[string, number]> = [
  ['A', 9], ['B', 2], ['C', 2], ['D', 4], ['E', 12], ['F', 2], ['G', 3], ['H', 2],
  ['I', 9], ['J', 1], ['K', 1], ['L', 4], ['M', 2], ['N', 6], ['O', 8], ['P', 2],
  ['Q', 1], ['R', 6], ['S', 4], ['T', 6], ['U', 4], ['V', 2], ['W', 2], ['X', 1],
  ['Y', 2], ['Z', 1], ['_', 2],
];

type BonusType = '' | 'DL' | 'TL' | 'DW' | 'TW' | 'ST';

function buildScrabbleBonusGrid(): BonusType[][] {
  const g: BonusType[][] = Array.from({ length: 15 }, () => Array<BonusType>(15).fill(''));
  const tw = [[0,0],[0,7],[0,14],[7,0],[7,14],[14,0],[14,7],[14,14]];
  const dw = [[1,1],[2,2],[3,3],[4,4],[1,13],[2,12],[3,11],[4,10],[13,1],[12,2],[11,3],[10,4],[13,13],[12,12],[11,11],[10,10]];
  const tl = [[1,5],[1,9],[5,1],[5,5],[5,9],[5,13],[9,1],[9,5],[9,9],[9,13],[13,5],[13,9]];
  const dl = [[0,3],[0,11],[2,6],[2,8],[3,0],[3,7],[3,14],[6,2],[6,6],[6,8],[6,12],[7,3],[7,11],[8,2],[8,6],[8,8],[8,12],[11,0],[11,7],[11,14],[12,6],[12,8],[14,3],[14,11]];
  tw.forEach(([r, c]) => (g[r][c] = 'TW'));
  dw.forEach(([r, c]) => (g[r][c] = 'DW'));
  tl.forEach(([r, c]) => (g[r][c] = 'TL'));
  dl.forEach(([r, c]) => (g[r][c] = 'DL'));
  g[7][7] = 'ST';
  return g;
}

const BONUS_GRID = buildScrabbleBonusGrid();

interface ScrabbleTile {
  id: string;
  letter: string; // 'A'..'Z' or '_'
  points: number;
}

interface PlacedCell {
  letter: string;
  points: number;
}

interface ScrabbleState {
  board: Array<Array<PlacedCell | null>>;
  bag: ScrabbleTile[];
  racks: Record<string, ScrabbleTile[]>;
  scores: Record<string, number>;
  consecutivePasses: number;
  lastAction: string;
}

function buildScrabbleBag(): ScrabbleTile[] {
  const bag: ScrabbleTile[] = [];
  let idx = 0;
  for (const [letter, count] of SCRABBLE_DIST) {
    for (let i = 0; i < count; i++) {
      bag.push({ id: `t-${idx++}`, letter, points: SCRABBLE_POINTS[letter] });
    }
  }
  return shuffle(bag);
}

function refillRack(state: ScrabbleState, playerId: string) {
  const rack = state.racks[playerId];
  while (rack.length < 7 && state.bag.length > 0) {
    rack.push(state.bag.pop()!);
  }
}

function initScrabbleState(players: GamePlayer[]): ScrabbleState {
  const bag = buildScrabbleBag();
  const state: ScrabbleState = {
    board: Array.from({ length: 15 }, () => Array<PlacedCell | null>(15).fill(null)),
    bag,
    racks: {},
    scores: {},
    consecutivePasses: 0,
    lastAction: 'First word must cover the center star (H8).',
  };
  for (const p of players) {
    state.racks[p.id] = [];
    state.scores[p.id] = 0;
    refillRack(state, p.id);
  }
  return state;
}

function boardIsEmpty(board: Array<Array<PlacedCell | null>>): boolean {
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      if (board[r][c]) return false;
    }
  }
  return true;
}

function applyScrabbleMove(room: GameRoomInternal, playerId: string, payload: Record<string, unknown>) {
  const state = room.state as ScrabbleState;
  const actor = room.players.find((p) => p.id === playerId)?.displayName ?? 'Player';
  const action = String(payload.action || '');

  if (action === 'pass') {
    state.consecutivePasses += 1;
    state.lastAction = `${actor} passed.`;
    room.movesCount += 1;
    if (state.consecutivePasses >= room.players.length * 2) {
      finishScrabble(room);
      return;
    }
    room.turnUserId = room.players[nextPlayerIndex(room.players, playerId, 1)].id;
    return;
  }

  if (action === 'exchange') {
    const tileIds = Array.isArray(payload.tileIds) ? payload.tileIds.map(String) : [];
    if (tileIds.length === 0) throw new Error('Select tiles to exchange.');
    if (state.bag.length < tileIds.length) throw new Error('Not enough tiles left in the bag.');
    const rack = state.racks[playerId];
    const kept: ScrabbleTile[] = [];
    const returned: ScrabbleTile[] = [];
    for (const t of rack) {
      if (tileIds.includes(t.id)) returned.push(t);
      else kept.push(t);
    }
    if (returned.length !== tileIds.length) throw new Error('Invalid tile selection.');
    state.bag.push(...returned);
    state.bag = shuffle(state.bag);
    state.racks[playerId] = kept;
    refillRack(state, playerId);
    state.consecutivePasses = 0;
    state.lastAction = `${actor} exchanged ${returned.length} tiles.`;
    room.movesCount += 1;
    room.turnUserId = room.players[nextPlayerIndex(room.players, playerId, 1)].id;
    return;
  }

  if (action === 'play') {
    const placements = Array.isArray(payload.placements) ? payload.placements : [];
    if (placements.length === 0) throw new Error('Place at least one tile on the board.');

    const rack = state.racks[playerId];
    const usedIds = new Set<string>();
    const placed: Array<{ r: number; c: number; tile: ScrabbleTile; letter: string }> = [];

    for (const raw of placements) {
      const p = raw as Record<string, unknown>;
      const r = Number(p.r);
      const c = Number(p.c);
      const tileId = String(p.tileId || '');
      if (r < 0 || r > 14 || c < 0 || c > 14) throw new Error('Tile out of bounds.');
      if (state.board[r][c]) throw new Error('That square is already occupied.');
      if (placed.some((x) => x.r === r && x.c === c)) throw new Error('Duplicate square placement.');
      const tile = rack.find((t) => t.id === tileId && !usedIds.has(t.id));
      if (!tile) throw new Error('Tile not found in your rack.');
      usedIds.add(tile.id);
      const letter =
        tile.letter === '_'
          ? String(p.blankLetter || 'E').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1) || 'E'
          : tile.letter;
      placed.push({ r, c, tile, letter });
    }

    const sameRow = placed.every((p) => p.r === placed[0].r);
    const sameCol = placed.every((p) => p.c === placed[0].c);
    if (!sameRow && !sameCol) throw new Error('Tiles must lie in a single row or column.');

    const empty = boardIsEmpty(state.board);
    if (empty) {
      if (!placed.some((p) => p.r === 7 && p.c === 7)) {
        throw new Error('First word must cover the center star (H8).');
      }
      if (placed.length < 2) {
        throw new Error('First word must be at least 2 letters long.');
      }
    }

    // Build tentative board
    const temp = state.board.map((row) => [...row]);
    const placedMap = new Map<string, { r: number; c: number; tile: ScrabbleTile; letter: string }>();
    for (const p of placed) {
      temp[p.r][p.c] = { letter: p.letter, points: p.tile.points };
      placedMap.set(`${p.r},${p.c}`, p);
    }

    // Contiguity check
    if (sameRow) {
      const r = placed[0].r;
      const minC = Math.min(...placed.map((p) => p.c));
      const maxC = Math.max(...placed.map((p) => p.c));
      for (let c = minC; c <= maxC; c++) {
        if (!temp[r][c]) throw new Error('Placed tiles cannot have empty gaps between them.');
      }
    } else {
      const c = placed[0].c;
      const minR = Math.min(...placed.map((p) => p.r));
      const maxR = Math.max(...placed.map((p) => p.r));
      for (let r = minR; r <= maxR; r++) {
        if (!temp[r][c]) throw new Error('Placed tiles cannot have empty gaps between them.');
      }
    }

    // Must connect to existing board tile if not first move
    if (!empty) {
      const connects = placed.some(({ r, c }) =>
        [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(
          ([nr, nc]) => nr >= 0 && nr <= 14 && nc >= 0 && nc <= 14 && Boolean(state.board[nr][nc])
        )
      );
      if (!connects) throw new Error('New tiles must connect to an existing word.');
    }

    // Extract all formed words & compute score
    const wordsFound: Array<{ word: string; score: number }> = [];
    const seenSpan = new Set<string>();

    const scanLine = (r0: number, c0: number, dr: number, dc: number) => {
      let r = r0;
      let c = c0;
      while (r - dr >= 0 && r - dr <= 14 && c - dc >= 0 && c - dc <= 14 && temp[r - dr][c - dc]) {
        r -= dr;
        c -= dc;
      }
      const cells: Array<{ r: number; c: number; cell: PlacedCell }> = [];
      let cr = r;
      let cc = c;
      while (cr >= 0 && cr <= 14 && cc >= 0 && cc <= 14 && temp[cr][cc]) {
        cells.push({ r: cr, c: cc, cell: temp[cr][cc]! });
        cr += dr;
        cc += dc;
      }
      if (cells.length < 2) return;
      const key = `${cells[0].r},${cells[0].c}:${dr},${dc}`;
      if (seenSpan.has(key)) return;
      seenSpan.add(key);

      const word = cells.map((x) => x.cell.letter).join('');
      let wordSum = 0;
      let mult = 1;
      for (const x of cells) {
        let pts = x.cell.points;
        if (placedMap.has(`${x.r},${x.c}`)) {
          const b = BONUS_GRID[x.r][x.c];
          if (b === 'DL') pts *= 2;
          else if (b === 'TL') pts *= 3;
          else if (b === 'DW' || b === 'ST') mult *= 2;
          else if (b === 'TW') mult *= 3;
        }
        wordSum += pts;
      }
      wordsFound.push({ word, score: wordSum * mult });
    };

    for (const p of placed) {
      scanLine(p.r, p.c, 0, 1);
      scanLine(p.r, p.c, 1, 0);
    }

    if (wordsFound.length === 0) throw new Error('Must form at least one 2+ letter word.');
    for (const wf of wordsFound) {
      if (!SCRABBLE_DICT.has(wf.word)) {
        throw new Error(`"${wf.word}" is not in the English dictionary.`);
      }
    }

    let gained = wordsFound.reduce((s, w) => s + w.score, 0);
    if (placed.length === 7) gained += 50; // Bingo!

    state.board = temp;
    state.racks[playerId] = rack.filter((t) => !usedIds.has(t.id));
    refillRack(state, playerId);
    state.scores[playerId] = (state.scores[playerId] || 0) + gained;
    state.consecutivePasses = 0;
    room.movesCount += 1;
    state.lastAction = `${actor} played ${wordsFound.map((w) => w.word).join(', ')} (+${gained} pts)${placed.length === 7 ? ' BINGO!' : ''}`;

    if (state.racks[playerId].length === 0 && state.bag.length === 0) {
      finishScrabble(room);
      return;
    }
    room.turnUserId = room.players[nextPlayerIndex(room.players, playerId, 1)].id;
    return;
  }

  throw new Error('Unknown Scrabble action.');
}

function finishScrabble(room: GameRoomInternal) {
  const state = room.state as ScrabbleState;
  const sorted = [...room.players].sort((a, b) => (state.scores[b.id] || 0) - (state.scores[a.id] || 0));
  const topScore = state.scores[sorted[0].id] || 0;
  const tied = sorted.length > 1 && (state.scores[sorted[1].id] || 0) === topScore;
  if (tied) {
    finishRoom(room, null, true, `Scrabble ended in a ${topScore}–${topScore} tie!`);
  } else {
    finishRoom(room, sorted[0].id, false, `${sorted[0].displayName} wins Scrabble with ${topScore} points!`);
  }
}

function runScrabbleAi(room: GameRoomInternal, aiId: string) {
  const state = room.state as ScrabbleState;
  const rack = state.racks[aiId] || [];
  const letters = rack.map((t) => (t.letter === '_' ? 'E' : t.letter));

  // Helper to check if a word can be built from available letters
  const canSpell = (word: string, pool: string[]) => {
    const counts = new Map<string, number>();
    for (const ch of pool) counts.set(ch, (counts.get(ch) || 0) + 1);
    for (const ch of word) {
      const rem = counts.get(ch) || 0;
      if (rem <= 0) return false;
      counts.set(ch, rem - 1);
    }
    return true;
  };

  if (boardIsEmpty(state.board)) {
    // Search short-to-medium words from rack
    const candidates: string[] = [];
    for (const w of SCRABBLE_DICT) {
      if (w.length >= 2 && w.length <= 7 && canSpell(w, letters)) {
        candidates.push(w);
        if (candidates.length > 40) break;
      }
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => b.length - a.length);
      const word = candidates[0];
      const used = new Set<string>();
      const placements = word.split('').map((ch, i) => {
        const tile = rack.find((t) => !used.has(t.id) && (t.letter === ch || t.letter === '_'))!;
        used.add(tile.id);
        return { r: 7, c: 7 - Math.floor(word.length / 2) + i, tileId: tile.id, blankLetter: ch };
      });
      try {
        applyScrabbleMove(room, aiId, { action: 'play', placements });
        return;
      } catch {
        // Fallback to pass
      }
    }
    applyScrabbleMove(room, aiId, { action: 'pass' });
    return;
  }

  // Try hooking onto an existing letter horizontally or vertically
  const anchors: Array<{ r: number; c: number; ch: string }> = [];
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      if (state.board[r][c]) anchors.push({ r, c, ch: state.board[r][c]!.letter });
    }
  }
  const shuffledAnchors = shuffle(anchors).slice(0, 12);
  for (const anchor of shuffledAnchors) {
    const pool = [...letters, anchor.ch];
    let tries = 0;
    for (const word of SCRABBLE_DICT) {
      if (word.length < 2 || word.length > 6 || !word.includes(anchor.ch)) continue;
      if (!canSpell(word, pool)) continue;
      const idx = word.indexOf(anchor.ch);
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const placements: Array<{ r: number; c: number; tileId: string; blankLetter: string }> = [];
        const used = new Set<string>();
        let valid = true;
        for (let i = 0; i < word.length; i++) {
          if (i === idx) continue;
          const rr = anchor.r + dr * (i - idx);
          const cc = anchor.c + dc * (i - idx);
          if (rr < 0 || rr > 14 || cc < 0 || cc > 14 || state.board[rr][cc]) {
            valid = false;
            break;
          }
          const tile = rack.find((t) => !used.has(t.id) && (t.letter === word[i] || t.letter === '_'));
          if (!tile) {
            valid = false;
            break;
          }
          used.add(tile.id);
          placements.push({ r: rr, c: cc, tileId: tile.id, blankLetter: word[i] });
        }
        if (valid && placements.length > 0) {
          try {
            applyScrabbleMove(room, aiId, { action: 'play', placements });
            return;
          } catch {
            // Try next word
          }
        }
      }
      tries++;
      if (tries > 25) break;
    }
  }

  applyScrabbleMove(room, aiId, { action: 'pass' });
}

/* ============================================================================
   ROOM LIFECYCLE & PUBLIC PROJECTIONS
   ============================================================================ */
function initStateForGame(gameType: GameType, players: GamePlayer[]): unknown {
  if (gameType === 'whot') return initWhotState(players);
  if (gameType === 'chess') return initChessState(players);
  if (gameType === 'checkers') return initCheckersState(players);
  if (gameType === 'ludo') return initLudoState(players);
  return initScrabbleState(players);
}

function finishRoom(room: GameRoomInternal, winnerId: string | null, draw: boolean, summary: string) {
  room.status = 'finished';
  room.winnerId = winnerId;
  room.draw = draw;
  room.turnUserId = null;
  room.summary = summary;
  room.updatedAt = new Date().toISOString();
  onRecordFinished?.({
    id: `gr-${crypto.randomUUID().slice(0, 8)}`,
    roomId: room.id,
    gameType: room.gameType,
    mode: room.mode,
    playerIds: room.players.filter((p) => !p.isAi).map((p) => p.id),
    winnerId: draw ? null : winnerId,
    movesCount: room.movesCount,
    summary,
    finishedAt: room.updatedAt,
  });
}

export function serializeRoomForViewer(room: GameRoomInternal, viewerId?: string | null) {
  let stateView: unknown = room.state;

  if (room.gameType === 'whot') {
    const s = room.state as WhotState;
    const handCounts: Record<string, number> = {};
    for (const [uid, h] of Object.entries(s.hands)) handCounts[uid] = h.length;
    stateView = {
      topCard: s.discard[s.discard.length - 1] ?? null,
      discardCount: s.discard.length,
      deckCount: s.deck.length,
      calledShape: s.calledShape,
      pendingPick: s.pendingPick,
      pendingType: s.pendingType,
      lastAction: s.lastAction,
      handCounts,
      myHand: viewerId && s.hands[viewerId] ? s.hands[viewerId] : [],
    };
  } else if (room.gameType === 'scrabble') {
    const s = room.state as ScrabbleState;
    const rackCounts: Record<string, number> = {};
    for (const [uid, r] of Object.entries(s.racks)) rackCounts[uid] = r.length;
    stateView = {
      board: s.board,
      bonusGrid: BONUS_GRID,
      bagCount: s.bag.length,
      scores: s.scores,
      rackCounts,
      myRack: viewerId && s.racks[viewerId] ? s.racks[viewerId] : [],
      lastAction: s.lastAction,
      consecutivePasses: s.consecutivePasses,
    };
  }

  return {
    id: room.id,
    code: room.code,
    gameType: room.gameType,
    mode: room.mode,
    status: room.status,
    hostId: room.hostId,
    maxPlayers: room.maxPlayers,
    players: room.players,
    turnUserId: room.turnUserId,
    winnerId: room.winnerId,
    draw: room.draw,
    summary: room.summary,
    movesCount: room.movesCount,
    state: stateView,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

export function createGameRoom(input: {
  gameType: GameType;
  mode: 'ai' | 'multiplayer';
  host: { id: string; username: string; displayName: string; avatarUrl: string | null };
  maxPlayers?: number;
}): GameRoomInternal {
  const maxPlayers = input.gameType === 'ludo' ? Math.min(4, Math.max(2, input.maxPlayers || 2)) : 2;
  const hostPlayer: GamePlayer = { ...input.host, isAi: false, seat: 0 };
  const players: GamePlayer[] = [hostPlayer];
  if (input.mode === 'ai') {
    for (let seat = 1; seat < maxPlayers; seat++) {
      players.push(makeAiPlayer(seat, maxPlayers > 2 ? `Mindra Bot ${seat}` : 'Mindra Bot'));
    }
  }
  const now = new Date().toISOString();
  let code = generateRoomCode();
  while (roomsByCode.has(code)) code = generateRoomCode();
  const room: GameRoomInternal = {
    id: `gm-${crypto.randomUUID().slice(0, 8)}`,
    code,
    gameType: input.gameType,
    mode: input.mode,
    status: input.mode === 'ai' ? 'active' : 'waiting',
    hostId: input.host.id,
    maxPlayers,
    players,
    turnUserId: input.mode === 'ai' ? hostPlayer.id : null,
    winnerId: null,
    draw: false,
    summary: '',
    movesCount: 0,
    state: input.mode === 'ai' ? initStateForGame(input.gameType, players) : null,
    createdAt: now,
    updatedAt: now,
  };
  rooms.set(room.id, room);
  roomsByCode.set(room.code, room.id);
  onRoomUpdated?.(room);
  return room;
}

export function listActiveRooms(viewerId?: string | null) {
  return Array.from(rooms.values())
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 30)
    .filter((r) => r.status !== 'finished' || r.players.some((p) => p.id === viewerId))
    .map((r) => ({
      id: r.id,
      code: r.code,
      gameType: r.gameType,
      mode: r.mode,
      status: r.status,
      hostId: r.hostId,
      maxPlayers: r.maxPlayers,
      players: r.players,
      turnUserId: r.turnUserId,
      winnerId: r.winnerId,
      draw: r.draw,
      summary: r.summary,
      movesCount: r.movesCount,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
}

export function getGameRoom(roomIdOrCode: string): GameRoomInternal | null {
  const clean = roomIdOrCode.trim();
  const direct = rooms.get(clean);
  if (direct) return direct;
  const byCode = roomsByCode.get(clean.toUpperCase());
  return byCode ? rooms.get(byCode) ?? null : null;
}

export function joinGameRoom(
  roomIdOrCode: string,
  user: { id: string; username: string; displayName: string; avatarUrl: string | null }
): GameRoomInternal {
  const room = getGameRoom(roomIdOrCode);
  if (!room) throw new Error('Game room not found.');
  if (room.players.some((p) => p.id === user.id)) {
    return room;
  }
  if (room.status !== 'waiting') throw new Error('This game has already started.');
  if (room.players.length >= room.maxPlayers) throw new Error('This room is full.');

  room.players.push({ ...user, isAi: false, seat: room.players.length });
  room.updatedAt = new Date().toISOString();

  if (room.players.length >= 2 && room.players.length === room.maxPlayers) {
    room.status = 'active';
    room.turnUserId = room.players[0].id;
    room.state = initStateForGame(room.gameType, room.players);
  }
  onRoomUpdated?.(room);
  return room;
}

export function startGameRoomEarly(roomId: string, requesterId: string): GameRoomInternal {
  const room = getGameRoom(roomId);
  if (!room) throw new Error('Game room not found.');
  if (room.hostId !== requesterId) throw new Error('Only the host can start the game.');
  if (room.status !== 'waiting') throw new Error('Game already started.');
  if (room.players.length < 2) {
    // Allow host to fill remaining seat with AI
    room.players.push(makeAiPlayer(room.players.length, 'Mindra Bot'));
    room.mode = 'ai';
  }
  room.status = 'active';
  room.turnUserId = room.players[0].id;
  room.state = initStateForGame(room.gameType, room.players);
  room.updatedAt = new Date().toISOString();
  onRoomUpdated?.(room);
  return room;
}

export function submitGameMove(
  roomId: string,
  playerId: string,
  payload: Record<string, unknown>
): GameRoomInternal {
  const room = getGameRoom(roomId);
  if (!room) throw new Error('Game room not found.');
  if (room.status !== 'active') throw new Error('This game is not active.');
  if (room.turnUserId !== playerId) throw new Error('Wait for your turn.');

  if (room.gameType === 'whot') applyWhotMove(room, playerId, payload);
  else if (room.gameType === 'chess') applyChessMove(room, playerId, payload);
  else if (room.gameType === 'checkers') applyCheckersMove(room, playerId, payload);
  else if (room.gameType === 'ludo') applyLudoMove(room, playerId, payload);
  else applyScrabbleMove(room, playerId, payload);

  room.updatedAt = new Date().toISOString();

  // Execute AI turns immediately (capped to prevent runaway loops on extra-turn chains)
  let safety = 0;
  while (room.status === 'active' && isAiId(room.turnUserId) && safety < 8) {
    const aiId = room.turnUserId!;
    if (room.gameType === 'whot') runWhotAi(room, aiId);
    else if (room.gameType === 'chess') runChessAi(room, aiId);
    else if (room.gameType === 'checkers') runCheckersAi(room, aiId);
    else if (room.gameType === 'ludo') runLudoAi(room, aiId);
    else runScrabbleAi(room, aiId);
    room.updatedAt = new Date().toISOString();
    safety++;
  }

  onRoomUpdated?.(room);
  return room;
}

export function resignGameRoom(roomId: string, playerId: string): GameRoomInternal {
  const room = getGameRoom(roomId);
  if (!room) throw new Error('Game room not found.');
  if (room.status !== 'active') throw new Error('Game is not active.');
  const leaver = room.players.find((p) => p.id === playerId);
  if (!leaver) throw new Error('Not a participant in this room.');
  const other = room.players.find((p) => p.id !== playerId) ?? null;
  finishRoom(room, other?.id ?? null, !other, `${leaver.displayName} resigned.`);
  onRoomUpdated?.(room);
  return room;
}

export function checkDictionaryWord(word: string): boolean {
  const clean = word.trim().toUpperCase();
  return clean.length >= 2 && clean.length <= 15 && SCRABBLE_DICT.has(clean);
}
