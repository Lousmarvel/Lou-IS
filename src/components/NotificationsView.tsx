import { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCheck,
  CheckCircle2,
  ChevronUp,
  Heart,
  Lightbulb,
  MessageSquare,
  Quote,
  Repeat2,
  UserPlus,
} from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api';
import type { NotificationItem, PublicUser } from '../types';
import { Avatar } from './Avatar';
import { SafeImage } from './SafeImage';

interface NotificationsViewProps {
  user: PublicUser | null;
  onRequireAuth: () => void;
  onOpenPin: (pinId: string) => void;
  onOpenThought: (thoughtId: string) => void;
  onOpenQuestion: (questionId: string) => void;
  onOpenBrainstorm: (sessionId: string) => void;
  onOpenProfile: (username: string) => void;
  onUnreadChange: (count: number) => void;
}

export function NotificationsView({
  user,
  onRequireAuth,
  onOpenPin,
  onOpenThought,
  onOpenQuestion,
  onOpenBrainstorm,
  onOpenProfile,
  onUnreadChange,
}: NotificationsViewProps) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.listNotifications();
      setItems(res.items);
      onUnreadChange(res.unreadCount);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [user]);

  const markAllRead = async () => {
    await api.markNotificationsRead();
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    onUnreadChange(0);
  };

  const handleOpenItem = async (item: NotificationItem) => {
    if (!item.read) {
      await api.markNotificationsRead(item.id);
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
      onUnreadChange(items.filter((n) => !n.read && n.id !== item.id).length);
    }
    if (item.targetType === 'thought' && item.targetId) {
      onOpenThought(item.targetId);
    } else if (item.targetType === 'question' && item.targetId) {
      onOpenQuestion(item.targetId);
    } else if (item.targetType === 'brainstorm' && item.targetId) {
      onOpenBrainstorm(item.targetId);
    } else if (item.pinId) {
      onOpenPin(item.pinId);
    } else {
      onOpenProfile(item.actor.username);
    }
  };

  if (!user) {
    return (
      <section className="max-w-xl mx-auto py-24 px-4 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#141413]">Activity &amp; Updates</h1>
        <p className="mt-3 text-sm text-[#575753]">
          Sign in to receive notifications for answers, comments, votes, brainstorm replies, likes, and new followers.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] rounded-lg"
        >
          Sign In
        </button>
      </section>
    );
  }

  const renderIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'like':
      case 'thought_like':
        return <Heart className="h-4 w-4 text-[#8F1D1D]" />;
      case 'repost':
        return <Repeat2 className="h-4 w-4 text-[#1B4D3E]" />;
      case 'quote':
        return <Quote className="h-4 w-4 text-[#1B4D3E]" />;
      case 'comment':
      case 'reply':
      case 'answer':
      case 'answer_comment':
        return <MessageSquare className="h-4 w-4 text-[#1B4D3E]" />;
      case 'accepted':
        return <CheckCircle2 className="h-4 w-4 text-[#1B4D3E]" />;
      case 'vote':
        return <ChevronUp className="h-4 w-4 text-[#1B4D3E]" />;
      case 'brainstorm':
        return <Lightbulb className="h-4 w-4 text-[#1B4D3E]" />;
      case 'save':
        return <Bookmark className="h-4 w-4 text-[#1B4D3E]" />;
      case 'follow':
      default:
        return <UserPlus className="h-4 w-4 text-[#141413]" />;
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex items-end justify-between gap-4 pb-5 border-b border-[#E6E6E2]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#141413]">Activity</h1>
          <p className="mt-1 text-sm text-[#575753]">
            Answers, comments, votes, brainstorm responses, likes, and follows.
          </p>
        </div>

        {items.some((i) => !i.read) && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1B4D3E] border border-[#C7DDD4] rounded-lg hover:bg-[#EEF5F2] whitespace-nowrap"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-[#575753] py-10 text-center">Loading notifications...</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-[#575753] py-14 text-center">
          No notifications yet. Activity from your questions, answers, ideas, and uploads will appear here.
        </p>
      ) : (
        <div className="divide-y divide-[#E6E6E2] border border-[#E6E6E2] rounded-2xl overflow-hidden bg-white">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => void handleOpenItem(item)}
              className={`w-full flex items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#F6F6F4] ${
                item.read ? 'bg-white' : 'bg-[#F4F8F6]'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <Avatar src={item.actor.avatarUrl} name={item.actor.displayName} size="md" />
                <div className="min-w-0">
                  <p className="text-sm text-[#141413] leading-snug">{item.message}</p>
                  <div className="mt-1 flex items-center gap-2 text-xs text-[#575753]">
                    {renderIcon(item.type)}
                    <span className="capitalize">{item.type.replace('_', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(item.createdAt)}</span>
                  </div>
                </div>
              </div>

              {item.pinImageUrl && (
                <SafeImage
                  src={item.pinImageUrl}
                  alt={item.pinTitle || 'Photograph'}
                  className="h-12 w-12 rounded-lg object-cover shrink-0 bg-[#F6F6F4]"
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
