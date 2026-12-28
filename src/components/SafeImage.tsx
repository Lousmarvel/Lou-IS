import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { isSafeImageUrl } from '../lib/api';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function SafeImage({ src, alt, className = '', loading = 'lazy' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!isSafeImageUrl(src) || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-[#F2F1ED] text-[#6B6A64] p-6 text-center ${className}`}
      >
        <ImageIcon className="h-6 w-6 opacity-50" strokeWidth={1.5} />
        <span className="text-xs leading-snug max-w-[18ch] line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
