import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Flag,
  Gamepad2,
  History,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Trophy,
  Users,
} from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api';
import { realtime } from '../lib/realtime';
import type {
  AppView,
  GameRecord,
  GameRoomDetail,
  GameRoomSummary,
  GameType,
  LeaderboardEntry,
  PublicUser,
} from '../types';
import { WhotBoard } from './games/WhotBoard';
import { ChessBoard } from './games/ChessBoard';
import { CheckersBoard } from './games/CheckersBoard';
import { LudoBoard } from './games/LudoBoard';
import { ScrabbleBoard } from './games/ScrabbleBoard';

interface GamesViewProps {
  user: PublicUser | null;
  initialRoomId?: string;
  initialGameType?: GameType;
  onNavigate: (view: AppView) => void;
  onRequireAuth: () => void;
}

const GAME_CATALOG: Array<{
  type: GameType;
  name: string;
  subtitle: string;
  players: string;
  accent: string;
  symbol: string;
}> = [
  { type: 'whot', name: 'WHOT!', subtitle: 'Classic Nigerian shedding card game with special action cards.', players: '2 players', accent: '#7057F5', symbol: '★' },
  { type: 'chess', name: 'Chess', subtitle: 'Full legal engine, pawn promotion, check detection, and move history.', players: '2 players', accent: '#202124', symbol: '♞' },
  { type: 'ludo', name: 'Ludo', subtitle: 'Race four tokens around the ring, claim safe stars, and reach home.', players: '2–4 players', accent: '#65A30D', symbol: '⚄' },
  { type: 'checkers', name: 'Checkers', subtitle: 'Tactical draughts with forced captures, multi-jumps, and kings.', players: '2 players', accent: '#DC2626', symbol: '⛃' },
  { type: 'scrabble', name: 'Scrabble', subtitle: '15×15 bonus board, dictionary-verified words, blanks, and rack swap.', players: '2 players', accent: '#2563EB', symbol: 'A' },
];

export const GamesView: React.FC<GamesViewProps> = ({
  user,
  initialRoomId,
  onNavigate,
  onRequireAuth,
}) => {
  const [tab, setTab] = useState<'lobby' | 'history' | 'leaderboard'>('lobby');
  const [rooms, setRooms] = useState<GameRoomSummary[]>([]);
  const [history, setHistory] = useState<GameRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [activeRoom, setActiveRoom] = useState<GameRoomDetail | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [ludoSeats, setLudoSeats] = useState(2);
  const [loading, setLoading] = useState(false);
  const [moving, setMoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showInvitePicker, setShowInvitePicker] = useState(false);
  const [membersList, setMembersList] = useState<PublicUser[]>([]);
  const [inviteSentTo, setInviteSentTo] = useState<string | null>(null);

  const loadLobby = useCallback(async () => {
    try {
      const [rRes, hRes, lRes] = await Promise.all([
        api.listGameRooms(),
        api.gameHistory(false),
        api.gamesLeaderboard(),
      ]);
      setRooms(rRes.items);
      setHistory(hRes.items);
      setLeaderboard(lRes.items);
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    loadLobby();
  }, [loadLobby]);

  useEffect(() => {
    if (initialRoomId) {
      setLoading(true);
      api
        .getGameRoom(initialRoomId)
        .then((res) => setActiveRoom(res.room))
        .catch((err) => setError(err instanceof Error ? err.message : 'Room not found.'))
        .finally(() => setLoading(false));
    }
  }, [initialRoomId]);

  // Realtime updates for active room
  useEffect(() => {
    if (!activeRoom) return;
    const key = `game:${activeRoom.id}`;
    realtime.joinRoom(key);
    const offState = realtime.on('game:state', (data) => {
      const incoming = data.room as GameRoomDetail | undefined;
      if (incoming && incoming.id === activeRoom.id) {
        setActiveRoom(incoming);
        if (incoming.status === 'finished') loadLobby();
      }
    });
    const offUpdated = realtime.on('game:updated', (data) => {
      if (data.roomId === activeRoom.id) {
        api.getGameRoom(activeRoom.id).then((res) => setActiveRoom(res.room)).catch(() => {});
      }
    });
    return () => {
      offState();
      offUpdated();
      realtime.leaveRoom(key);
    };
  }, [activeRoom?.id, loadLobby]);

  const handleCreate = async (gameType: GameType, mode: 'ai' | 'multiplayer') => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.createGameRoom({
        gameType,
        mode,
        maxPlayers: gameType === 'ludo' ? ludoSeats : 2,
      });
      setActiveRoom(res.room);
      loadLobby();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create game room.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (roomIdOrCode: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!roomIdOrCode.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.joinGameRoom(roomIdOrCode.trim());
      setActiveRoom(res.room);
      setJoinCode('');
      loadLobby();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join game room.');
    } finally {
      setLoading(false);
    }
  };

  const handleMove = async (payload: Record<string, unknown>) => {
    if (!activeRoom) return;
    setMoving(true);
    setError(null);
    try {
      const res = await api.submitGameMove(activeRoom.id, payload);
      setActiveRoom(res.room);
      if (res.room.status === 'finished') loadLobby();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid move.');
    } finally {
      setMoving(false);
    }
  };

  const handleResign = async () => {
    if (!activeRoom) return;
    try {
      const res = await api.resignGameRoom(activeRoom.id);
      setActiveRoom(res.room);
      loadLobby();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resign.');
    }
  };

  const handleCopyCode = async () => {
    if (!activeRoom) return;
    try {
      await navigator.clipboard.writeText(activeRoom.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore
    }
  };

  const openInvitePicker = async () => {
    setShowInvitePicker((v) => !v);
    if (membersList.length === 0) {
      try {
        const res = await api.listUsers();
        setMembersList(res.items.filter((u) => u.id !== user?.id));
      } catch {
        // ignore
      }
    }
  };

  const sendChatInvite = async (targetUser: PublicUser) => {
    if (!activeRoom) return;
    const gameName = GAME_CATALOG.find((g) => g.type === activeRoom.gameType)?.name || activeRoom.gameType;
    try {
      await api.sendDirectMessage(targetUser.id, `Join my ${gameName} room (${activeRoom.code})!`, {
        gameInvite: {
          roomId: activeRoom.id,
          gameType: activeRoom.gameType,
          code: activeRoom.code,
          title: `${gameName} match`,
        },
      });
      setInviteSentTo(targetUser.id);
      setTimeout(() => setInviteSentTo(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send invite.');
    }
  };

  /* ---------- Active Room View ---------- */
  if (activeRoom) {
    const gameMeta = GAME_CATALOG.find((g) => g.type === activeRoom.gameType);
    const turnPlayer = activeRoom.players.find((p) => p.id === activeRoom.turnUserId);
    const winnerPlayer = activeRoom.players.find((p) => p.id === activeRoom.winnerId);

    return (
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveRoom(null);
              setError(null);
              loadLobby();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white border border-[#E6E4DB] text-[13px] font-medium text-[#202124] hover:border-[#7057F5]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Games
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F2F1EB] border border-[#E6E4DB] text-[12.5px] font-mono font-bold text-[#202124]"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {activeRoom.code}
            </button>

            {activeRoom.status === 'active' && user && activeRoom.players.some((p) => p.id === user.id) && (
              <button
                type="button"
                onClick={handleResign}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E4DB] hover:border-red-400 text-[12.5px] text-red-600 font-medium"
              >
                <Flag className="w-3.5 h-3.5" />
                Resign
              </button>
            )}
          </div>
        </div>

        <div className="rounded-3xl bg-white border border-[#E6E4DB] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E6E4DB]">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[22px] font-extrabold text-[#202124]">{gameMeta?.name}</h1>
                <span className="px-2.5 py-0.5 rounded-xl bg-[#7057F5]/12 text-[#7057F5] text-[11.5px] font-semibold uppercase">
                  {activeRoom.mode === 'ai' ? 'vs Mindra Bot' : 'Multiplayer'}
                </span>
              </div>
              <p className="text-[13px] text-[#7A7A74] mt-0.5">
                {activeRoom.status === 'waiting'
                  ? 'Waiting for players to join...'
                  : activeRoom.status === 'finished'
                    ? activeRoom.summary || 'Match finished'
                    : turnPlayer?.id === user?.id
                      ? 'Your turn!'
                      : `${turnPlayer?.displayName || 'Opponent'}'s turn`}
              </p>
            </div>

            {activeRoom.status === 'finished' && (
              <button
                type="button"
                onClick={() => handleCreate(activeRoom.gameType, activeRoom.mode)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#7057F5] hover:bg-[#5A40E6] text-white text-[13px] font-semibold"
              >
                <RotateCcw className="w-4 h-4" />
                Rematch
              </button>
            )}
          </div>

          {error && (
            <div className="px-4 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-[13px] text-red-600">
              {error}
            </div>
          )}

          {activeRoom.status === 'finished' && (
            <div className="rounded-2xl bg-[#C7F36B]/25 border border-[#65A30D]/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#202124] font-semibold text-[14px]">
                <Trophy className="w-5 h-5 text-[#7057F5]" />
                {activeRoom.draw ? 'Match ended in a draw!' : `${winnerPlayer?.displayName || 'Player'} wins!`}
              </div>
              <span className="text-[12.5px] text-[#5C5F66]">{activeRoom.movesCount} moves played</span>
            </div>
          )}

          {activeRoom.status === 'waiting' ? (
            <div className="py-8 text-center space-y-5">
              <div className="space-y-1">
                <div className="text-[13px] text-[#7A7A74]">Share this room code with friends</div>
                <div className="text-[36px] font-mono font-extrabold tracking-widest text-[#7057F5]">
                  {activeRoom.code}
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {activeRoom.players.map((p) => (
                  <div key={p.id} className="px-3.5 py-2 rounded-2xl bg-[#F2F1EB] border border-[#E6E4DB] text-[13px] font-medium text-[#202124]">
                    {p.displayName} {p.id === activeRoom.hostId ? '(Host)' : ''}
                  </div>
                ))}
                {Array.from({ length: Math.max(0, activeRoom.maxPlayers - activeRoom.players.length) }).map((_, i) => (
                  <div key={i} className="px-3.5 py-2 rounded-2xl border border-dashed border-[#E6E4DB] text-[13px] text-[#7A7A74]">
                    Open seat
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap justify-center gap-2.5">
                {user && (
                  <button
                    type="button"
                    onClick={openInvitePicker}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-[#E6E4DB] hover:border-[#7057F5] text-[13px] font-semibold text-[#202124]"
                  >
                    <Send className="w-4 h-4 text-[#7057F5]" />
                    Invite friend via DM
                  </button>
                )}
                {user && activeRoom.hostId === user.id && (
                  <button
                    type="button"
                    onClick={() => api.startGameRoom(activeRoom.id).then((r) => setActiveRoom(r.room)).catch((e) => setError(e.message))}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#7057F5] hover:bg-[#5A40E6] text-white text-[13px] font-semibold"
                  >
                    <Play className="w-4 h-4" />
                    {activeRoom.players.length < 2 ? 'Start now with Mindra Bot' : 'Start match'}
                  </button>
                )}
              </div>

              {showInvitePicker && (
                <div className="max-w-md mx-auto rounded-2xl bg-[#FAFAF7] border border-[#E6E4DB] p-3 text-left max-h-56 overflow-y-auto space-y-1.5">
                  {membersList.slice(0, 20).map((m) => (
                    <div key={m.id} className="flex items-center justify-between px-2.5 py-1.5 rounded-xl hover:bg-white">
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-[#202124] truncate">{m.displayName}</div>
                        <div className="text-[11.5px] text-[#7A7A74]">@{m.username}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => sendChatInvite(m)}
                        className="px-3 py-1 rounded-xl bg-[#7057F5] text-white text-[12px] font-medium"
                      >
                        {inviteSentTo === m.id ? 'Sent!' : 'Invite'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activeRoom.gameType === 'whot' ? (
            <WhotBoard room={activeRoom} currentUserId={user?.id ?? null} onMove={handleMove} disabled={moving} />
          ) : activeRoom.gameType === 'chess' ? (
            <ChessBoard room={activeRoom} currentUserId={user?.id ?? null} onMove={handleMove} disabled={moving} />
          ) : activeRoom.gameType === 'checkers' ? (
            <CheckersBoard room={activeRoom} currentUserId={user?.id ?? null} onMove={handleMove} disabled={moving} />
          ) : activeRoom.gameType === 'ludo' ? (
            <LudoBoard room={activeRoom} currentUserId={user?.id ?? null} onMove={handleMove} disabled={moving} />
          ) : (
            <ScrabbleBoard room={activeRoom} currentUserId={user?.id ?? null} onMove={handleMove} disabled={moving} />
          )}
        </div>
      </div>
    );
  }

  /* ---------- Lobby / History / Leaderboard ---------- */
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[#7057F5] text-[12.5px] font-bold uppercase tracking-wider mb-1">
            <Gamepad2 className="w-4 h-4" />
            Play Pillar
          </div>
          <h1 className="text-[28px] sm:text-[32px] font-extrabold tracking-tight text-[#202124]">
            MINDRA Games
          </h1>
          <p className="text-[14px] text-[#5C5F66]">
            Challenge friends in private rooms or sharpen your mind against Mindra Bot.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleJoin(joinCode);
          }}
          className="flex items-center gap-2"
        >
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Room code (e.g. MN-ABCD)"
            className="px-3.5 py-2 rounded-2xl bg-white border border-[#E6E4DB] text-[13px] font-mono text-[#202124] w-48 focus:outline-none focus:border-[#7057F5]"
          />
          <button
            type="submit"
            disabled={loading || !joinCode.trim()}
            className="px-4 py-2 rounded-2xl bg-[#202124] text-white text-[13px] font-semibold disabled:opacity-40"
          >
            Join
          </button>
        </form>
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-[13px] text-red-600">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-b border-[#E6E4DB] pb-3">
        {[
          { id: 'lobby', label: 'Games Arcade', icon: <Gamepad2 className="w-4 h-4" /> },
          { id: 'leaderboard', label: 'Leaderboard', icon: <Trophy className="w-4 h-4" /> },
          { id: 'history', label: 'Match History', icon: <History className="w-4 h-4" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-[13.5px] font-semibold transition-colors ${
              tab === t.id
                ? 'bg-[#7057F5] text-white'
                : 'bg-white border border-[#E6E4DB] text-[#5C5F66] hover:text-[#202124]'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'lobby' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {GAME_CATALOG.map((g) => (
              <div
                key={g.type}
                className="rounded-3xl bg-white border border-[#E6E4DB] p-5 flex flex-col justify-between gap-4 hover:border-[#7057F5]/50 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className="w-12 h-12 rounded-2xl text-white text-[22px] font-extrabold flex items-center justify-center shadow-sm"
                      style={{ backgroundColor: g.accent }}
                    >
                      {g.symbol}
                    </div>
                    <span className="text-[12px] font-medium text-[#7A7A74]">{g.players}</span>
                  </div>
                  <div>
                    <h2 className="text-[18px] font-bold text-[#202124]">{g.name}</h2>
                    <p className="text-[13px] text-[#5C5F66] mt-1">{g.subtitle}</p>
                  </div>
                  {g.type === 'ludo' && (
                    <div className="flex items-center gap-2 text-[12px] text-[#5C5F66]">
                      <span>Seats:</span>
                      {[2, 3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setLudoSeats(n)}
                          className={`px-2.5 py-1 rounded-xl border font-semibold ${
                            ludoSeats === n
                              ? 'bg-[#7057F5] text-white border-[#7057F5]'
                              : 'bg-[#FAFAF7] border-[#E6E4DB] text-[#202124]'
                          }`}
                        >
                          {n}P
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleCreate(g.type, 'ai')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-[#7057F5] hover:bg-[#5A40E6] text-white text-[12.5px] font-semibold transition-colors"
                  >
                    {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
                    Play Bot
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleCreate(g.type, 'multiplayer')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-[#F2F1EB] hover:bg-[#E6E4DB] text-[#202124] text-[12.5px] font-semibold transition-colors"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Private Room
                  </button>
                </div>
              </div>
            ))}
          </div>

          {rooms.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-[16px] font-bold text-[#202124]">Active Rooms</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {rooms.map((r) => {
                  const meta = GAME_CATALOG.find((g) => g.type === r.gameType);
                  const isMine = user && r.players.some((p) => p.id === user.id);
                  return (
                    <div
                      key={r.id}
                      className="rounded-2xl bg-white border border-[#E6E4DB] p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[14px] text-[#202124]">{meta?.name || r.gameType}</span>
                          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#F2F1EB] text-[#5C5F66]">
                            {r.code}
                          </span>
                        </div>
                        <div className="text-[12px] text-[#7A7A74] truncate mt-0.5">
                          {r.players.map((p) => p.displayName).join(' vs ')} · {r.status}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => (isMine ? api.getGameRoom(r.id).then((res) => setActiveRoom(res.room)) : handleJoin(r.id))}
                        className="px-3 py-1.5 rounded-xl bg-[#7057F5] text-white text-[12px] font-semibold shrink-0"
                      >
                        {isMine ? 'Resume' : r.status === 'waiting' ? 'Join' : 'Watch'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'leaderboard' && (
        <div className="rounded-3xl bg-white border border-[#E6E4DB] overflow-hidden">
          {leaderboard.length === 0 ? (
            <div className="p-10 text-center text-[14px] text-[#7A7A74]">
              No completed matches yet. Finish a game to claim the top spot!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead className="bg-[#F2F1EB] text-[#7A7A74] text-[12px] uppercase">
                  <tr>
                    <th className="px-5 py-3">Rank</th>
                    <th className="px-5 py-3">Player</th>
                    <th className="px-5 py-3">Points</th>
                    <th className="px-5 py-3">W / L / D</th>
                    <th className="px-5 py-3">Win Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E4DB]">
                  {leaderboard.map((entry, idx) => (
                    <tr key={entry.userId} className="hover:bg-[#FAFAF7]">
                      <td className="px-5 py-3 font-extrabold text-[#7057F5]">#{idx + 1}</td>
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => onNavigate({ kind: 'profile', username: entry.user.username })}
                          className="font-semibold text-[#202124] hover:text-[#7057F5]"
                        >
                          {entry.user.displayName} <span className="text-[#7A7A74] font-normal">@{entry.user.username}</span>
                        </button>
                      </td>
                      <td className="px-5 py-3 font-bold text-[#202124]">{entry.points}</td>
                      <td className="px-5 py-3 text-[#5C5F66]">
                        {entry.wins} / {entry.losses} / {entry.draws}
                      </td>
                      <td className="px-5 py-3 font-medium text-[#202124]">{entry.winRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-2.5">
          {history.length === 0 ? (
            <div className="rounded-3xl bg-white border border-[#E6E4DB] p-10 text-center text-[14px] text-[#7A7A74]">
              No matches recorded yet. Start a game above!
            </div>
          ) : (
            history.map((rec) => {
              const meta = GAME_CATALOG.find((g) => g.type === rec.gameType);
              return (
                <div
                  key={rec.id}
                  className="rounded-2xl bg-white border border-[#E6E4DB] p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[14px] text-[#202124]">{meta?.name || rec.gameType}</span>
                      <span className="text-[11.5px] px-2 py-0.5 rounded-lg bg-[#F2F1EB] text-[#5C5F66]">
                        {rec.mode === 'ai' ? 'vs Bot' : 'Multiplayer'}
                      </span>
                    </div>
                    <div className="text-[12.5px] text-[#5C5F66] mt-0.5">{rec.summary}</div>
                  </div>
                  <div className="text-right text-[12px] text-[#7A7A74]">
                    <div>{rec.winner ? `Winner: ${rec.winner.displayName}` : 'Draw'}</div>
                    <div>{formatRelativeTime(rec.finishedAt)}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
