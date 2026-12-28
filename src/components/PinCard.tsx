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
        className={`relative w-full ${aspectRatioClass(pin.aspectRatio)} rounded-xl overflow-hidden bg-[#F6F6F4] cursor-pointer`}
        onClick={() => onOpen(pin.id)}
      >
        <SafeImage
          src={pin.imageUrl}
          alt={pin.title}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.025]"
        />

        {/* Hover scrim with quick Save and Like actions */}
        <div className="pointer-events-none opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200 absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/45 flex flex-col justify-between p-3">
          <div className="flex items-center justify-between gap-2">
            {pin.visibility === 'private' ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white bg-black/55 backdrop-blur-xs px-2 py-1 rounded-md">
                <Lock className="h-3 w-3" /> Private
              </span>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenSave(pin);
              }}
              className={`pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'bg-[#141413] text-white'
                  : 'bg-[#1B4D3E] text-white hover:bg-[#143B2F]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
              {isSaved ? 'Saved' : 'Save'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-white/90 truncate">
              {pin.categoryName || pin.categorySlug}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike(pin);
              }}
              aria-label={pin.isLiked ? `Unlike ${pin.title}` : `Like ${pin.title}`}
              className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/95 text-[#141413] text-xs font-medium tabular-nums hover:bg-white transition-colors"
            >
              <Heart
                className={`h-3.5 w-3.5 ${pin.isLiked ? 'text-[#B42318]' : 'text-[#141413]'}`}
                fill={pin.isLiked ? 'currentColor' : 'none'}
              />
              {pin.likesCount}
            </button>
          </div>
        </div>
      </div>

      {/* Clean unboxed editorial caption below image */}
      <div className="mt-2.5 px-0.5">
        <button
          type="button"
          onClick={() => onOpen(pin.id)}
          className="text-left block w-full text-sm font-medium text-[#141413] leading-snug line-clamp-2 hover:text-[#1B4D3E] transition-colors"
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
            <span className="text-xs text-[#575753] truncate group-hover/author:text-[#141413] transition-colors">
              {pin.uploader.displayName}
            </span>
          </button>

          <span className="text-xs text-[#7A7A74] tabular-nums shrink-0">
            {pin.likesCount} {pin.likesCount === 1 ? 'like' : 'likes'}
          </span>
        </div>
      </div>
    </article>
  );
}
