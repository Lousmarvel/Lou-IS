import {
  ArrowLeft,
  FileText,
  Gamepad2,
  MessageCircle,
  Mic,
  Paperclip,
  Plus,
  Reply,
  Search,
  Send,
  Square,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, fileToDataUrl, formatBytes, formatRelativeTime } from '../lib/api';
import { realtime } from '../lib/realtime';
import type {
  Attachment,
  ConversationSummary,
  DirectMessage,
  GameType,
  GroupChatSummary,
  PublicUser,
} from '../types';
import { Avatar } from './Avatar';
import { SafeImage } from './SafeImage';

interface MessagesViewProps {
  user: PublicUser | null;
  initialPartnerId?: string;
  initialGroupId?: string;
  onlineUserIds: Set<string>;
  onNavigateProfile: (username: string) => void;
  onOpenGame: (roomId: string) => void;
  onRequireAuth: () => void;
  onUnreadChange: (count: number) => void;
  onToast: (message: string) => void;
}

const REACTION_EMOJIS = ['👍', '❤️', '😂', '🔥', '💡', '👏', '🎯'];
const GAME_INVITE_OPTIONS: Array<{ type: GameType; label: string }> = [
  { type: 'whot', label: 'WHOT!' },
  { type: 'chess', label: 'Chess' },
  { type: 'ludo', label: 'Ludo' },
  { type: 'checkers', label: 'Checkers' },
  { type: 'scrabble', label: 'Scrabble' },
];

export function MessagesView({
  user,
  initialPartnerId,
  initialGroupId,
  onlineUserIds,
  onNavigateProfile,
  onOpenGame,
  onRequireAuth,
  onUnreadChange,
  onToast,
}: MessagesViewProps) {
  const [sidebarTab, setSidebarTab] = useState<'direct' | 'groups'>(initialGroupId ? 'groups' : 'direct');
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [groups, setGroups] = useState<GroupChatSummary[]>([]);
  const [directory, setDirectory] = useState<PublicUser[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<DirectMessage[]>([]);

  const [activePartnerId, setActivePartnerId] = useState<string | null>(initialGroupId ? null : initialPartnerId || null);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(initialGroupId || null);

  const [partnerProfile, setPartnerProfile] = useState<PublicUser | null>(null);
  const [activeGroup, setActiveGroup] = useState<GroupChatSummary | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<DirectMessage | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);

  const [loadingList, setLoadingList] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [typingLabel, setTypingLabel] = useState<string | null>(null);
  const [showReactionFor, setShowReactionFor] = useState<string | null>(null);
  const [showGamePicker, setShowGamePicker] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadSidebar = useCallback(async () => {
    if (!user) return;
    setLoadingList(true);
    try {
      const [cRes, gRes] = await Promise.all([api.listConversations(), api.listGroupChats()]);
      setConversations(cRes.items);
      setGroups(gRes.items);
      onUnreadChange(cRes.unreadTotal);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not load messages.');
    } finally {
      setLoadingList(false);
    }
  }, [user, onUnreadChange, onToast]);

  useEffect(() => {
    if (!user) return;
    void loadSidebar();
    api
      .listUsers()
      .then((res) => setDirectory(res.items.filter((u) => u.id !== user.id)))
      .catch(() => {});
  }, [user?.id, loadSidebar]);

  useEffect(() => {
    if (initialGroupId) {
      setSidebarTab('groups');
      setActivePartnerId(null);
      setActiveGroupId(initialGroupId);
    } else if (initialPartnerId && user && initialPartnerId !== user.id) {
      setSidebarTab('direct');
      setActiveGroupId(null);
      setActivePartnerId(initialPartnerId);
    }
  }, [initialPartnerId, initialGroupId, user?.id]);

  // Load active DM or Group thread
  useEffect(() => {
    if (!user) return;
    if (activeGroupId) {
      setLoadingThread(true);
      setPartnerProfile(null);
      api
        .getGroupMessages(activeGroupId)
        .then((res) => {
          setActiveGroup(res.group);
          setMessages(res.messages);
          setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
        })
        .catch((err) => onToast(err instanceof Error ? err.message : 'Could not load group chat.'))
        .finally(() => setLoadingThread(false));
      return;
    }
    if (activePartnerId) {
      setLoadingThread(true);
      setActiveGroup(null);
      api
        .getConversationMessages(activePartnerId)
        .then((res) => {
          setPartnerProfile(res.partner);
          setMessages(res.messages);
          void loadSidebar();
          setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
        })
        .catch((err) => onToast(err instanceof Error ? err.message : 'Could not load thread.'))
        .finally(() => setLoadingThread(false));
      return;
    }
    setPartnerProfile(null);
    setActiveGroup(null);
    setMessages([]);
  }, [activePartnerId, activeGroupId, user?.id]);

  // Search messages live
  useEffect(() => {
    const q = searchQuery.trim();
    if (!user || q.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      api.searchMessages(q).then((res) => setSearchResults(res.items)).catch(() => {});
    }, 260);
    return () => window.clearTimeout(timer);
  }, [searchQuery, user?.id]);

  // WebSocket live listeners
  useEffect(() => {
    if (!user) return;
    const offMsg = realtime.on('message:new', (data) => {
      const msg = data.message as DirectMessage | undefined;
      const groupId = (data.groupId as string | null) ?? null;
      if (!msg) return;
      const matchesGroup = activeGroupId && groupId === activeGroupId;
      const matchesDm =
        activePartnerId &&
        !groupId &&
        ((msg.senderId === activePartnerId && msg.recipientId === user.id) ||
          (msg.senderId === user.id && msg.recipientId === activePartnerId));
      if (matchesGroup || matchesDm) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
      }
      void loadSidebar();
    });
    const offReaction = realtime.on('message:reaction', (data) => {
      const messageId = data.messageId as string | undefined;
      const reactions = data.reactions as Record<string, string[]> | undefined;
      if (messageId && reactions) {
        setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, reactions } : m)));
      }
    });
    const offTyping = realtime.on('typing:update', (data) => {
      const fromUserId = data.userId as string | undefined;
      const isTyping = Boolean(data.isTyping);
      const groupId = data.groupId as string | undefined;
      if (!fromUserId || fromUserId === user.id) return;
      if ((activeGroupId && groupId === activeGroupId) || (!groupId && activePartnerId === fromUserId)) {
        if (isTyping) {
          const u = directory.find((x) => x.id === fromUserId);
          setTypingLabel(`${u?.displayName || 'Someone'} is typing...`);
        } else {
          setTypingLabel(null);
        }
      }
    });
    const offGroup = realtime.on('group:created', () => void loadSidebar());
    const offGroupUpd = realtime.on('group:updated', () => void loadSidebar());
    return () => {
      offMsg();
      offReaction();
      offTyping();
      offGroup();
      offGroupUpd();
    };
  }, [user, activePartnerId, activeGroupId, directory, loadSidebar]);

  const emitTyping = (val: string) => {
    setDraft(val);
    const target = activeGroupId ? { groupId: activeGroupId } : activePartnerId ? { recipientId: activePartnerId } : null;
    if (!target) return;
    realtime.sendTyping(target, val.trim().length > 0);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      realtime.sendTyping(target, false);
    }, 2000);
  };

  const sendMessage = async (extras?: {
    body?: string;
    audioUrl?: string | null;
    audioDurationSec?: number | null;
    gameInvite?: { roomId: string; gameType: GameType; code: string; title: string } | null;
  }) => {
    if (!user || (!activePartnerId && !activeGroupId) || sending) return;
    const text = (extras?.body ?? draft).trim();
    if (!text && pendingAttachments.length === 0 && !extras?.audioUrl && !extras?.gameInvite) return;
    setSending(true);
    try {
      const payload = {
        replyToId: replyTo?.id ?? null,
        attachments: pendingAttachments,
        audioUrl: extras?.audioUrl ?? null,
        audioDurationSec: extras?.audioDurationSec ?? null,
        gameInvite: extras?.gameInvite ?? null,
      };
      const res = activeGroupId
        ? await api.sendGroupMessage(activeGroupId, text, payload)
        : await api.sendDirectMessage(activePartnerId!, text, payload);
      setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
      setDraft('');
      setReplyTo(null);
      setPendingAttachments([]);
      void loadSidebar();
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await api.uploadAttachment(dataUrl, file.name);
      setPendingAttachments((prev) => [...prev, res.attachment].slice(0, 5));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not upload file.');
    } finally {
      setUploading(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      setRecordSeconds(0);
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const duration = recordSeconds || 1;
        const mime = mr.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        if (blob.size < 100) return;
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const dataUrl = String(reader.result || '');
            const uploaded = await api.uploadAudio(dataUrl, duration);
            await sendMessage({ body: '', audioUrl: uploaded.url, audioDurationSec: uploaded.durationSec });
          } catch (err) {
            onToast(err instanceof Error ? err.message : 'Could not send voice message.');
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      onToast('Microphone permission is needed to record voice messages.');
    }
  };

  const stopRecording = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const handleReact = async (messageId: string, emoji: string) => {
    setShowReactionFor(null);
    try {
      const res = await api.reactToMessage(messageId, emoji);
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, reactions: res.reactions } : m)));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not react.');
    }
  };

  const handleInviteGame = async (gameType: GameType, label: string) => {
    setShowGamePicker(false);
    try {
      const res = await api.createGameRoom({ gameType, mode: 'multiplayer', maxPlayers: 2 });
      await sendMessage({
        body: `Let's play ${label}! Join room ${res.room.code}`,
        gameInvite: {
          roomId: res.room.id,
          gameType,
          code: res.room.code,
          title: `${label} match`,
        },
      });
      onToast(`${label} invite sent! Room ${res.room.code}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create game invite.');
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.createGroupChat({
        name: groupName,
        description: groupDesc,
        memberIds: selectedMemberIds,
      });
      setGroups((prev) => [res.group, ...prev]);
      setShowNewGroup(false);
      setGroupName('');
      setGroupDesc('');
      setSelectedMemberIds([]);
      setSidebarTab('groups');
      setActivePartnerId(null);
      setActiveGroupId(res.group.id);
      onToast(`Created group "${res.group.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create group.');
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#B9D8FF]/45 text-[#202124] flex items-center justify-center">
          <MessageCircle className="w-6 h-6" />
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#202124]">Messages</h1>
        <p className="text-sm text-[#5C5F66]">
          Sign in for direct chats, group study circles, voice messages, and live game invitations.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="inline-flex items-center justify-center h-10 px-6 rounded-xl bg-[#7057F5] hover:bg-[#5A40E6] text-white text-sm font-semibold transition-colors"
        >
          Sign in to message
        </button>
      </div>
    );
  }

  const trimmedQ = searchQuery.trim().toLowerCase();
  const filteredDirectory = directory
    .filter((u) =>
      !trimmedQ
        ? true
        : `${u.displayName} ${u.username} ${(u.academicInterests ?? []).join(' ')}`.toLowerCase().includes(trimmedQ)
    )
    .slice(0, 14);
  const hasThreadOpen = Boolean(activePartnerId || activeGroupId);

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-7">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#202124]">Messages</h1>
          <p className="text-xs text-[#5C5F66] mt-0.5">
            Direct chats, group circles, voice notes, files, and game invites.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewGroup((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7057F5] hover:bg-[#5A40E6] text-white text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          New Group
        </button>
      </div>

      {showNewGroup && (
        <form
          onSubmit={handleCreateGroup}
          className="mb-4 p-4 rounded-2xl bg-white border border-[#E6E4DB] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#202124]">Create a Group Chat</h2>
            <button type="button" onClick={() => setShowNewGroup(false)} className="text-[#7A7A74]">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              required
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name (e.g. Quantum Study Group)"
              className="px-3 py-2 rounded-xl bg-[#FAFAF7] border border-[#E6E4DB] text-sm text-[#202124]"
            />
            <input
              value={groupDesc}
              onChange={(e) => setGroupDesc(e.target.value)}
              placeholder="Short topic or description"
              className="px-3 py-2 rounded-xl bg-[#FAFAF7] border border-[#E6E4DB] text-sm text-[#202124]"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
            {directory.slice(0, 24).map((m) => {
              const picked = selectedMemberIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    setSelectedMemberIds((prev) =>
                      prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                    )
                  }
                  className={`px-2.5 py-1 rounded-xl text-xs border transition-colors ${
                    picked
                      ? 'bg-[#7057F5] text-white border-[#7057F5]'
                      : 'bg-[#FAFAF7] text-[#202124] border-[#E6E4DB]'
                  }`}
                >
                  {m.displayName}
                </button>
              );
            })}
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!groupName.trim() || selectedMemberIds.length === 0}
              className="px-4 py-2 rounded-xl bg-[#202124] text-white text-xs font-semibold disabled:opacity-40"
            >
              Create Group ({selectedMemberIds.length})
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E6E4DB] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-[330px_1fr] min-h-[600px] max-h-[calc(100vh-185px)]">
        {/* Left sidebar */}
        <div className={`border-r border-[#E6E4DB] flex flex-col min-h-0 ${hasThreadOpen ? 'hidden md:flex' : 'flex'}`}>
          <div className="p-3 border-b border-[#E6E4DB] space-y-2.5">
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F1EB] rounded-xl">
              <button
                type="button"
                onClick={() => setSidebarTab('direct')}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  sidebarTab === 'direct' ? 'bg-white text-[#202124] shadow-xs' : 'text-[#5C5F66]'
                }`}
              >
                Direct
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('groups')}
                className={`py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1 ${
                  sidebarTab === 'groups' ? 'bg-white text-[#202124] shadow-xs' : 'text-[#5C5F66]'
                }`}
              >
                <Users className="w-3 h-3" />
                Groups ({groups.length})
              </button>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-[#5C5F66] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search people or messages..."
                className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#FAFAF7] border border-[#E6E4DB] text-xs text-[#202124] placeholder:text-[#5C5F66] focus:outline-none focus:border-[#7057F5]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#F2F1EB]">
            {trimmedQ && searchResults.length > 0 && (
              <div>
                <p className="px-3 pt-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-wide text-[#7057F5]">
                  Matching messages
                </p>
                {searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      if (res.groupId) {
                        setSidebarTab('groups');
                        setActivePartnerId(null);
                        setActiveGroupId(res.groupId);
                      } else if (res.partner) {
                        setSidebarTab('direct');
                        setActiveGroupId(null);
                        setActivePartnerId(res.partner.id);
                      }
                    }}
                    className="w-full px-3 py-2.5 text-left hover:bg-[#FAFAF7]"
                  >
                    <p className="text-xs font-semibold text-[#202124] truncate">
                      {res.groupName || res.partner?.displayName || res.sender.displayName}
                    </p>
                    <p className="text-[11.5px] text-[#5C5F66] truncate">{res.body}</p>
                  </button>
                ))}
              </div>
            )}

            {sidebarTab === 'groups' ? (
              groups.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#7A7A74]">
                  No group chats yet. Click <strong>New Group</strong> above to start one.
                </div>
              ) : (
                groups.map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => {
                      setActivePartnerId(null);
                      setActiveGroupId(grp.id);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-3 text-left transition-colors ${
                      activeGroupId === grp.id ? 'bg-[#7057F5]/10' : 'hover:bg-[#FAFAF7]'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-[#7057F5]/15 text-[#7057F5] font-bold flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#202124] truncate">{grp.name}</p>
                      <p className="text-xs text-[#5C5F66] truncate">
                        {grp.lastMessage ? `${grp.lastMessage.senderName}: ${grp.lastMessage.body}` : `${grp.members.length} members`}
                      </p>
                    </div>
                  </button>
                ))
              )
            ) : (
              <>
                {loadingList && conversations.length === 0 ? (
                  <div className="p-4 space-y-3">
                    {[1, 2, 3].map((i) => <div key={i} className="h-12 rounded-xl skeleton-shimmer" />)}
                  </div>
                ) : conversations.length > 0 && !trimmedQ ? (
                  <div>
                    <p className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[#5C5F66]">
                      Conversations
                    </p>
                    {conversations.map((conv) => {
                      const online = onlineUserIds.has(conv.partner.id);
                      const selected = conv.partner.id === activePartnerId && !activeGroupId;
                      return (
                        <button
                          key={conv.partner.id}
                          type="button"
                          onClick={() => {
                            setActiveGroupId(null);
                            setActivePartnerId(conv.partner.id);
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-3 text-left transition-colors ${
                            selected ? 'bg-[#7057F5]/10' : 'hover:bg-[#FAFAF7]'
                          }`}
                        >
                          <div className="relative shrink-0">
                            <Avatar name={conv.partner.displayName} src={conv.partner.avatarUrl} size="md" />
                            {online && (
                              <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-[#202124] truncate">{conv.partner.displayName}</p>
                              <span className="text-[11px] text-[#5C5F66] shrink-0">
                                {formatRelativeTime(conv.lastMessage.createdAt)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-0.5">
                              <p className="text-xs text-[#5C5F66] truncate">{conv.lastMessage.body}</p>
                              {conv.unreadCount > 0 && (
                                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#7057F5] text-white text-[10px] font-bold flex items-center justify-center">
                                  {conv.unreadCount}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                <div>
                  <p className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[#5C5F66]">
                    {trimmedQ ? 'Matching people' : 'Start a conversation'}
                  </p>
                  {filteredDirectory.map((person) => {
                    const online = onlineUserIds.has(person.id);
                    return (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => {
                          setActiveGroupId(null);
                          setActivePartnerId(person.id);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                          person.id === activePartnerId && !activeGroupId ? 'bg-[#7057F5]/10' : 'hover:bg-[#FAFAF7]'
                        }`}
                      >
                        <div className="relative shrink-0">
                          <Avatar name={person.displayName} src={person.avatarUrl} size="sm" />
                          {online && (
                            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold text-[#202124] truncate">{person.displayName}</p>
                          <p className="text-[11px] text-[#5C5F66] truncate">
                            @{person.username}{person.isDemo ? ' · Sample' : ''}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Active thread pane */}
        <div className={`flex flex-col min-h-0 ${!hasThreadOpen ? 'hidden md:flex' : 'flex'}`}>
          {!hasThreadOpen ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-11 h-11 rounded-2xl bg-[#F2F1EB] text-[#5C5F66] flex items-center justify-center mb-3">
                <MessageCircle className="w-5 h-5" />
              </div>
              <p className="font-display text-base font-bold text-[#202124]">Select a conversation</p>
              <p className="text-xs text-[#5C5F66] mt-1 max-w-xs">
                Pick a direct thread or group circle to chat, share files, record voice notes, or start a game.
              </p>
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-[#E6E4DB] flex items-center justify-between gap-3 bg-[#FAFAF7]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActivePartnerId(null);
                      setActiveGroupId(null);
                    }}
                    className="md:hidden p-1.5 -ml-1 rounded-lg hover:bg-[#F2F1EB] text-[#202124]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  {activeGroup ? (
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[#7057F5]/15 text-[#7057F5] flex items-center justify-center">
                        <Users className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#202124] truncate">{activeGroup.name}</p>
                        <p className="text-[11px] text-[#5C5F66] truncate">
                          {activeGroup.members.length} members {typingLabel ? `· ${typingLabel}` : ''}
                        </p>
                      </div>
                    </div>
                  ) : partnerProfile ? (
                    <button
                      type="button"
                      onClick={() => onNavigateProfile(partnerProfile.username)}
                      className="flex items-center gap-2.5 text-left min-w-0"
                    >
                      <div className="relative">
                        <Avatar name={partnerProfile.displayName} src={partnerProfile.avatarUrl} size="sm" />
                        {onlineUserIds.has(partnerProfile.id) && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#202124] truncate hover:text-[#7057F5]">
                          {partnerProfile.displayName}
                        </p>
                        <p className="text-[11px] text-[#5C5F66] truncate">
                          {typingLabel
                            ? typingLabel
                            : `${onlineUserIds.has(partnerProfile.id) ? 'Online' : `@${partnerProfile.username}`}${partnerProfile.isDemo ? ' · Sample profile' : ''}`}
                        </p>
                      </div>
                    </button>
                  ) : null}
                </div>

                {/* Invite to Game */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowGamePicker((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E6E4DB] hover:border-[#7057F5] text-xs font-semibold text-[#202124]"
                  >
                    <Gamepad2 className="w-3.5 h-3.5 text-[#7057F5]" />
                    <span className="hidden sm:inline">Play Game</span>
                  </button>
                  {showGamePicker && (
                    <div className="absolute right-0 mt-1.5 w-44 rounded-2xl bg-white border border-[#E6E4DB] shadow-xl p-1.5 z-20">
                      {GAME_INVITE_OPTIONS.map((g) => (
                        <button
                          key={g.type}
                          type="button"
                          onClick={() => handleInviteGame(g.type, g.label)}
                          className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-[#202124] hover:bg-[#F2F1EB]"
                        >
                          Invite to {g.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Message list */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAFAF7]/50">
                {loadingThread ? (
                  <div className="space-y-2.5">
                    <div className="h-10 w-2/3 rounded-2xl skeleton-shimmer" />
                    <div className="h-10 w-1/2 ml-auto rounded-2xl skeleton-shimmer" />
                  </div>
                ) : messages.length === 0 ? (
                  <p className="text-xs text-center text-[#5C5F66] py-12">
                    No messages yet — say hello, share a file, or send a game invite.
                  </p>
                ) : (
                  messages.map((msg) => {
                    const mine = msg.senderId === user.id;
                    const reactions = Object.entries(msg.reactions ?? {}).filter(([, ids]) => ids.length > 0);
                    return (
                      <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'} group`}>
                        <div className="flex items-end gap-1.5 max-w-[82%]">
                          {!mine && activeGroup && (
                            <Avatar name={msg.sender.displayName} src={msg.sender.avatarUrl} size="xs" />
                          )}
                          <div
                            className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed space-y-2 ${
                              mine
                                ? 'bg-[#7057F5] text-white rounded-br-md'
                                : 'bg-white border border-[#E6E4DB] text-[#202124] rounded-bl-md'
                            }`}
                          >
                            {!mine && activeGroup && (
                              <div className="text-[10.5px] font-semibold text-[#7057F5]">{msg.sender.displayName}</div>
                            )}

                            {msg.replyToPreview && (
                              <div
                                className={`text-[11px] px-2.5 py-1.5 rounded-xl border-l-2 ${
                                  mine
                                    ? 'bg-white/15 border-white/60 text-white/90'
                                    : 'bg-[#F2F1EB] border-[#7057F5] text-[#5C5F66]'
                                }`}
                              >
                                <span className="font-semibold">{msg.replyToPreview.senderName}: </span>
                                {msg.replyToPreview.body}
                              </div>
                            )}

                            {msg.body && <p className="whitespace-pre-wrap break-words">{msg.body}</p>}

                            {msg.audioUrl && (
                              <div className="space-y-1">
                                <audio controls src={msg.audioUrl} className="h-8 max-w-[240px]" />
                                {msg.audioDurationSec && (
                                  <div className={`text-[10px] ${mine ? 'text-white/75' : 'text-[#7A7A74]'}`}>
                                    Voice message · {msg.audioDurationSec}s
                                  </div>
                                )}
                              </div>
                            )}

                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="space-y-1.5">
                                {msg.attachments.map((att) =>
                                  att.kind === 'image' ? (
                                    <SafeImage
                                      key={att.id}
                                      src={att.url}
                                      alt={att.name}
                                      className="max-h-56 rounded-xl border border-black/10 object-contain"
                                    />
                                  ) : (
                                    <a
                                      key={att.id}
                                      href={att.url}
                                      download={att.name}
                                      className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-medium ${
                                        mine ? 'bg-white/20 text-white' : 'bg-[#F2F1EB] text-[#202124]'
                                      }`}
                                    >
                                      <FileText className="w-3.5 h-3.5" />
                                      {att.name} ({formatBytes(att.sizeBytes)})
                                    </a>
                                  )
                                )}
                              </div>
                            )}

                            {msg.gameInvite && (
                              <button
                                type="button"
                                onClick={() => onOpenGame(msg.gameInvite!.roomId)}
                                className={`w-full text-left px-3 py-2.5 rounded-xl border flex items-center justify-between gap-3 ${
                                  mine
                                    ? 'bg-white/15 border-white/30 text-white hover:bg-white/25'
                                    : 'bg-[#7057F5]/10 border-[#7057F5]/30 text-[#202124] hover:bg-[#7057F5]/18'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <Gamepad2 className="w-4 h-4 shrink-0" />
                                  <div>
                                    <div className="text-xs font-bold">{msg.gameInvite.title}</div>
                                    <div className="text-[10.5px] opacity-80 font-mono">Room {msg.gameInvite.code}</div>
                                  </div>
                                </div>
                                <span className="text-[11px] font-bold underline">Join</span>
                              </button>
                            )}

                            <p className={`text-[10px] ${mine ? 'text-white/75 text-right' : 'text-[#5C5F66]'}`}>
                              {formatRelativeTime(msg.createdAt)}
                            </p>
                          </div>
                        </div>

                        {/* Reactions + hover actions */}
                        <div className="flex items-center gap-1 mt-1 px-1">
                          {reactions.map(([emoji, ids]) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => handleReact(msg.id, emoji)}
                              className={`px-1.5 py-0.5 rounded-lg text-[11px] border ${
                                ids.includes(user.id)
                                  ? 'bg-[#7057F5]/15 border-[#7057F5]/40 text-[#202124]'
                                  : 'bg-white border-[#E6E4DB] text-[#5C5F66]'
                              }`}
                            >
                              {emoji} {ids.length}
                            </button>
                          ))}
                          <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              onClick={() => setReplyTo(msg)}
                              className="p-1 rounded-lg hover:bg-[#F2F1EB] text-[#7A7A74]"
                              title="Reply"
                            >
                              <Reply className="w-3 h-3" />
                            </button>
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setShowReactionFor(showReactionFor === msg.id ? null : msg.id)}
                                className="px-1.5 py-0.5 rounded-lg hover:bg-[#F2F1EB] text-[11px] text-[#7A7A74]"
                                title="React"
                              >
                                +
                              </button>
                              {showReactionFor === msg.id && (
                                <div className="absolute bottom-full left-0 mb-1 flex items-center gap-0.5 bg-white border border-[#E6E4DB] rounded-xl shadow-lg p-1 z-20">
                                  {REACTION_EMOJIS.map((em) => (
                                    <button
                                      key={em}
                                      type="button"
                                      onClick={() => handleReact(msg.id, em)}
                                      className="p-1 hover:bg-[#F2F1EB] rounded-lg text-sm"
                                    >
                                      {em}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              {/* Reply/attachment preview strip */}
              {(replyTo || pendingAttachments.length > 0) && (
                <div className="px-3 pt-2 bg-white border-t border-[#E6E4DB] flex flex-wrap items-center gap-2">
                  {replyTo && (
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl bg-[#F2F1EB] text-xs text-[#202124]">
                      <Reply className="w-3 h-3 text-[#7057F5]" />
                      <span className="max-w-[200px] truncate">
                        Replying to {replyTo.sender.displayName}: {replyTo.body || 'Attachment'}
                      </span>
                      <button type="button" onClick={() => setReplyTo(null)}>
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  {pendingAttachments.map((att) => (
                    <div key={att.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#B9D8FF]/30 text-xs text-[#202124]">
                      <Paperclip className="w-3 h-3" />
                      <span className="max-w-[140px] truncate">{att.name}</span>
                      <button
                        type="button"
                        onClick={() => setPendingAttachments((p) => p.filter((x) => x.id !== att.id))}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage();
                }}
                className="p-3 border-t border-[#E6E4DB] bg-white flex items-center gap-2"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf,.txt,.md,.csv"
                  onChange={handleFilePick}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading || recording}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-10 w-10 rounded-xl bg-[#F2F1EB] hover:bg-[#E6E4DB] text-[#5C5F66] flex items-center justify-center shrink-0"
                  title="Attach image or document"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                {recording ? (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="flex-1 h-10 px-4 rounded-xl bg-red-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Stop &amp; send voice note ({recordSeconds}s)
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={startRecording}
                      className="h-10 w-10 rounded-xl bg-[#F2F1EB] hover:bg-[#E6E4DB] text-[#5C5F66] flex items-center justify-center shrink-0"
                      title="Record voice message"
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => emitTyping(e.target.value)}
                      maxLength={1200}
                      placeholder={activeGroup ? `Message ${activeGroup.name}...` : 'Write a message...'}
                      className="flex-1 h-10 px-4 rounded-xl bg-[#FAFAF7] border border-[#E6E4DB] text-sm text-[#202124] placeholder:text-[#5C5F66] focus:outline-none focus:border-[#7057F5]"
                    />
                    <button
                      type="submit"
                      disabled={(!draft.trim() && pendingAttachments.length === 0) || sending}
                      className="h-10 px-4 rounded-xl bg-[#202124] hover:bg-[#32343A] disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </>
                )}
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
