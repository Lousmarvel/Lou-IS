import { getAuthToken } from './api';

type EventHandler = (data: Record<string, unknown>) => void;

class MindraRealtimeClient {
  private ws: WebSocket | null = null;
  private listeners = new Map<string, Set<EventHandler>>();
  private joinedRooms = new Set<string>();
  private onlineUserIds = new Set<string>();
  private presenceListeners = new Set<(ids: Set<string>) => void>();
  private reconnectTimer: number | null = null;
  private reconnectDelay = 1500;
  private shouldRun = false;

  connect() {
    this.shouldRun = true;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      this.sendAuth();
      return;
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.addEventListener('open', () => {
        this.reconnectDelay = 1500;
        this.sendAuth();
        for (const roomKey of this.joinedRooms) {
          this.sendRaw({ type: 'room:join', room: roomKey });
        }
      });

      ws.addEventListener('message', (event) => {
        try {
          const msg = JSON.parse(String(event.data || '{}')) as {
            event?: string;
            data?: Record<string, unknown>;
          };
          if (!msg.event) return;
          const payload = msg.data ?? {};
          if (msg.event === 'presence:snapshot' && Array.isArray(payload.onlineUserIds)) {
            this.onlineUserIds = new Set(payload.onlineUserIds.map(String));
            this.emitPresence();
          } else if (msg.event === 'presence:update' && typeof payload.userId === 'string') {
            if (payload.online) this.onlineUserIds.add(payload.userId);
            else this.onlineUserIds.delete(payload.userId);
            this.emitPresence();
          }
          const handlers = this.listeners.get(msg.event);
          if (handlers) {
            for (const h of handlers) h(payload);
          }
        } catch {
          // ignore malformed messages
        }
      });

      ws.addEventListener('close', () => {
        this.ws = null;
        if (this.shouldRun) {
          this.scheduleReconnect();
        }
      });

      ws.addEventListener('error', () => {
        try {
          ws.close();
        } catch {
          // ignore
        }
      });
    } catch {
      this.scheduleReconnect();
    }
  }

  disconnect() {
    this.shouldRun = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }

  sendAuth() {
    const token = getAuthToken();
    if (token) {
      this.sendRaw({ type: 'auth', token });
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.shouldRun) this.connect();
    }, this.reconnectDelay);
    this.reconnectDelay = Math.min(12000, this.reconnectDelay * 1.6);
  }

  private sendRaw(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch {
        // ignore
      }
    }
  }

  joinRoom(roomKey: string) {
    this.joinedRooms.add(roomKey);
    this.sendRaw({ type: 'room:join', room: roomKey });
  }

  leaveRoom(roomKey: string) {
    this.joinedRooms.delete(roomKey);
    this.sendRaw({ type: 'room:leave', room: roomKey });
  }

  sendTyping(target: { recipientId?: string; groupId?: string }, isTyping: boolean) {
    this.sendRaw({
      type: isTyping ? 'typing:start' : 'typing:stop',
      recipientId: target.recipientId,
      groupId: target.groupId,
    });
  }

  on(event: string, handler: EventHandler): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  }

  onPresence(listener: (ids: Set<string>) => void): () => void {
    this.presenceListeners.add(listener);
    listener(new Set(this.onlineUserIds));
    return () => {
      this.presenceListeners.delete(listener);
    };
  }

  getOnlineUserIds(): Set<string> {
    return new Set(this.onlineUserIds);
  }

  private emitPresence() {
    const snap = new Set(this.onlineUserIds);
    for (const l of this.presenceListeners) l(snap);
  }
}

export const realtime = new MindraRealtimeClient();
