import { PawPrint, UserRound } from 'lucide-react';
import { useState } from 'react';

interface SafeImageProps {
  src?: string;
  alt: string;
  kind?: 'vet' | 'pet' | 'clinic';
  className?: string;
}

export function SafeImage({ src, alt, kind = 'vet', className = '' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const initials = alt
      .replace(/^(Dra?\.\s*)/i, '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase())
      .join('');

    return (
      <div
        className={`flex items-center justify-center bg-[#E7F2EF] text-[#00796B] select-none ${className}`}
        aria-label={alt}
      >
        {kind === 'pet' ? (
          <PawPrint className="w-1/3 h-1/3 max-w-8 max-h-8 opacity-80" />
        ) : initials ? (
          <span className="font-display font-bold text-sm sm:text-base tracking-tight">{initials}</span>
        ) : (
          <UserRound className="w-1/3 h-1/3 max-w-8 max-h-8 opacity-80" />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
