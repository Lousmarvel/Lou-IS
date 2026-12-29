import type http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { getUserBySessionToken } from './store.ts';

interface ClientMeta {
  ws: WebSocket;
  userId: string | null;
  username: string | null;
  displayName: string | null;
  rooms: Set<string>;
}

const clients = new Set<ClientMeta>();
const userSockets = new Map<string, Set<ClientMeta>>();
const roomSockets = new Map<string, Set<ClientMeta>>();

function safeSend(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore send errors on closing sockets
    }
  }
}

export function getOnlineUserIds(): string[] {
  return Array.from(userSockets.keys());
}

export function emitToUser(userId: string, event: string, data: unknown) {
  const set = userSockets.get(userId);
  if (!set) return;
  for (const client of set) {
    safeSend(client.ws, { type: event, data });
  }
}

export function emitToUsers(userIds: Iterable<string>, event: string, data: unknown) {
  const seen = new Set<string>();
  for (const id of userIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    emitToUser(id, event, data);
  }
}

export function emitToRoom(roomKey: string, event: string, data: unknown) {
  const set = roomSockets.get(roomKey);
  if (!set) return;
  for (const client of set) {
    safeSend(client.ws, { type: event, data });
  }
}

export function broadcastPresence(userId: string, online: boolean) {
  const payload = { type: 'presence:update', data: { userId, online, onlineUserIds: getOnlineUserIds() } };
  for (const client of clients) {
    safeSend(client.ws, payload);
  }
}

function detachUser(meta: ClientMeta) {
  if (!meta.userId) return;
  const set = userSockets.get(meta.userId);
  if (set) {
    set.delete(meta);
    if (set.size === 0) {
      userSockets.delete(meta.userId);
      broadcastPresence(meta.userId, false);
    }
  }
  meta.userId = null;
  meta.username = null;
  meta.displayName = null;
}

function joinRoom(meta: ClientMeta, roomKey: string) {
  const clean = roomKey.slice(0, 120);
  if (!clean) return;
  meta.rooms.add(clean);
  let set = roomSockets.get(clean);
  if (!set) {
    set = new Set();
    roomSockets.set(clean, set);
  }
  set.add(meta);
}

function leaveRoom(meta: ClientMeta, roomKey: string) {
  meta.rooms.delete(roomKey);
  const set = roomSockets.get(roomKey);
  if (set) {
    set.delete(meta);
    if (set.size === 0) roomSockets.delete(roomKey);
  }
}

export function attachRealtimeServer(server: http.Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const meta: ClientMeta = {
      ws,
      userId: null,
      username: null,
      displayName: null,
      rooms: new Set(),
    };
    clients.add(meta);

    safeSend(ws, {
      type: 'connected',
      data: { onlineUserIds: getOnlineUserIds() },
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'auth') {
        const token = typeof msg.token === 'string' ? msg.token : '';
        if (!token) {
          detachUser(meta);
          safeSend(ws, { type: 'auth:ok', data: { userId: null, onlineUserIds: getOnlineUserIds() } });
          return;
        }
        const user = getUserBySessionToken(token);
        if (!user) {
          detachUser(meta);
          safeSend(ws, { type: 'auth:error', data: { error: 'Invalid session token.' } });
          return;
        }
        if (meta.userId && meta.userId !== user.id) {
          detachUser(meta);
        }
        const wasOffline = !userSockets.has(user.id);
        meta.userId = user.id;
        meta.username = user.username;
        meta.displayName = user.displayName;
        let set = userSockets.get(user.id);
        if (!set) {
          set = new Set();
          userSockets.set(user.id, set);
        }
        set.add(meta);
        safeSend(ws, {
          type: 'auth:ok',
          data: { userId: user.id, onlineUserIds: getOnlineUserIds() },
        });
        if (wasOffline) {
          broadcastPresence(user.id, true);
        }
        return;
      }

      if (type === 'room:join' && typeof msg.room === 'string') {
        joinRoom(meta, msg.room);
        return;
      }

      if (type === 'room:leave' && typeof msg.room === 'string') {
        leaveRoom(meta, msg.room);
        return;
      }

      if (type === 'typing:start' || type === 'typing:stop') {
        if (!meta.userId) return;
        const active = type === 'typing:start';
        const targetUserId = typeof msg.targetUserId === 'string' ? msg.targetUserId : null;
        const groupId = typeof msg.groupId === 'string' ? msg.groupId : null;
        const payload = {
          userId: meta.userId,
          displayName: meta.displayName,
          active,
          groupId,
          conversationUserId: groupId ? null : meta.userId,
        };
        if (groupId) {
          emitToRoom(`group:${groupId}`, 'typing:update', payload);
        } else if (targetUserId) {
          emitToUser(targetUserId, 'typing:update', payload);
        }
        return;
      }

      if (type === 'ping') {
        safeSend(ws, { type: 'pong', data: { t: Date.now() } });
      }
    });

    ws.on('close', () => {
      for (const room of meta.rooms) {
        leaveRoom(meta, room);
      }
      detachUser(meta);
      clients.delete(meta);
    });

    ws.on('error', () => {
      for (const room of meta.rooms) {
        leaveRoom(meta, room);
      }
      detachUser(meta);
      clients.delete(meta);
    });
  });

  // Gentle keepalive ping every 30s
  const heartbeat = setInterval(() => {
    for (const client of clients) {
      if (client.ws.readyState === WebSocket.OPEN) {
        try {
          client.ws.ping();
        } catch {
          // ignore
        }
      }
    }
  }, 30_000);
  heartbeat.unref?.();

  return wss;
}
