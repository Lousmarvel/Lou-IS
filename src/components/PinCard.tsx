import { Bookmark, Heart, Lock } from 'lucide-react';
import { aspectRatioClass } from '../lib/api';
import type { Pin } from '../types';
import { Avatar } from './Avatar';
import { SafeImage } from './SafeImage';

interface PinCardProps {
  pin: Pin;
  onOpen: (pinId: string) => void;
  onToggleLike: (pin: Pin) => void;
  onOpenSave: (pin: Pin) => void;
  onOpenProfile: (username: string) => void;
}

export function PinCard({ pin, onOpen, onToggleLike, onOpenSave, onOpenProfile }: PinCardProps) {
  const isSaved = pin.savedBoardIds.length > 0;

  return (
    <article className="group break-inside-avoid mb-5">
      <div
        className={`relative w-full ${aspectRatioClass(pin.aspectRatio)} rounded-2xl overflow-hidden bg-[#F2F1EB] border border-[#E6E4DB] cursor-pointer transition-all duration-200 group-hover:border-[#CFCBB9] group-hover:shadow-[0_12px_28px_-16px_rgba(32,33,36,0.2)]`}
        onClick={() => onOpen(pin.id)}
      >
        <SafeImage
          src={pin.imageUrl}
          alt={pin.title}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />

        {/* Hover scrim with quick Save and Like actions */}
        <div className="pointer-events-none opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200 absolute inset-0 bg-gradient-to-b from-[#202124]/45 via-transparent to-[#202124]/50 flex flex-col justify-between p-3">
          <div className="flex items-center justify-between gap-2">
            {pin.visibility === 'private' ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white bg-[#202124]/70 backdrop-blur-xs px-2 py-1 rounded-lg">
                <Lock className="h-3 w-3" /> Private
              </span>
            ) : (
              <span className="inline-flex items-center text-[11px] font-semibold text-[#202124] bg-[#C7F36B] px-2 py-0.5 rounded-md">
                {pin.categoryName || pin.categorySlug}
              </span>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenSave(pin);
              }}
              className={`pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'bg-[#202124] text-[#FAFAF7]'
                  : 'bg-[#7057F5] text-white hover:bg-[#5A40E6]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
              {isSaved ? 'Saved' : 'Save'}
            </button>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike(pin);
              }}
              aria-label={pin.isLiked ? `Unlike ${pin.title}` : `Like ${pin.title}`}
              className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/95 text-[#202124] text-xs font-semibold tabular-nums hover:bg-white transition-colors"
            >
              <Heart
                className={`h-3.5 w-3.5 ${pin.isLiked ? 'text-[#7057F5]' : 'text-[#202124]'}`}
                fill={pin.isLiked ? 'currentColor' : 'none'}
              />
              {pin.likesCount}
            </button>
          </div>
        </div>
      </div>

      {/* Clean unboxed caption beneath visual */}
      <div className="mt-2 px-0.5">
        <button
          type="button"
          onClick={() => onOpen(pin.id)}
          className="text-left block w-full text-[13.5px] font-semibold text-[#202124] leading-snug line-clamp-2 hover:text-[#7057F5] transition-colors"
        >
          {pin.title}
        </button>

        <div className="mt-1.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenProfile(pin.uploader.username)}
            className="flex items-center gap-1.5 min-w-0 group/author"
          >
            <Avatar src={pin.uploader.avatarUrl} name={pin.uploader.displayName} size="xs" />
            <span className="text-[12px] text-[#5C5F66] truncate group-hover/author:text-[#202124] transition-colors">
              {pin.uploader.displayName}
            </span>
          </button>

          <span className="text-[11px] text-[#5C5F66] tabular-nums shrink-0">
            {pin.likesCount}
            {pin.isDemo ? ' · Sample' : ''}
          </span>
        </div>
      </div>
    </article>
  );
}
