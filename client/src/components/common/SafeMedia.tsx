import { useState } from 'react';
import { getFallbackAssetForHint, resolveMediaUrl } from '../../lib/api';

interface SafeMediaProps {
  src?: string;
  alt: string;
  hint?: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function SafeMedia({
  src,
  alt,
  hint = '',
  className = 'w-full h-full object-cover',
  loading = 'lazy',
}: SafeMediaProps) {
  const initialSrc = resolveMediaUrl(src, `${hint} ${alt}`);
  const [imgSrc, setImgSrc] = useState(initialSrc);
  const [failedTwice, setFailedTwice] = useState(false);

  if (failedTwice) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-gradient-to-br from-[#0F5132] via-[#0B2D24] to-[#0B1736] text-[#F5EAD2] p-6 text-center ${className}`}
      >
        <div>
          <svg
            aria-hidden="true"
            viewBox="0 0 64 64"
            className="w-10 h-10 mx-auto mb-2 text-[#C9A227]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M12 52h40M18 52V28l14-14 14 14v24M28 52V38h8v14" />
            <circle cx="32" cy="10" r="2.5" fill="currentColor" />
          </svg>
          <p className="font-serif-display text-sm tracking-wide">{alt}</p>
        </div>
      </div>
    );
  }

  return (
    <img
      src={imgSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        const fallback = getFallbackAssetForHint(`${hint} ${alt}`);
        if (imgSrc !== fallback) {
          setImgSrc(fallback);
        } else {
          setFailedTwice(true);
        }
      }}
    />
  );
}
