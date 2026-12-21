export function MandalaGeometryMark({
  className = 'w-20 h-20',
  stroke = '#9E712F',
}: {
  className?: string;
  stroke?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="60" cy="60" r="54" stroke={stroke} strokeWidth="1.25" strokeOpacity="0.9" />
      <circle cx="60" cy="60" r="44" stroke={stroke} strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.85" />
      <rect
        x="22"
        y="22"
        width="76"
        height="76"
        stroke={stroke}
        strokeWidth="1.15"
        strokeOpacity="0.9"
      />
      <rect
        x="22"
        y="22"
        width="76"
        height="76"
        transform="rotate(45 60 60)"
        stroke={stroke}
        strokeWidth="1.15"
        strokeOpacity="0.9"
      />
      <circle cx="60" cy="60" r="22" stroke="#7E1D1B" strokeWidth="1.25" strokeOpacity="0.9" />
      <path
        d="M60 32 L66 54 L88 60 L66 66 L60 88 L54 66 L32 60 L54 54 Z"
        stroke={stroke}
        strokeWidth="1.15"
      />
      <circle cx="60" cy="60" r="4.5" fill="#B5492B" />
    </svg>
  );
}

export function DhakaDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-4 my-2 ${className}`} aria-hidden="true">
      <span className="h-px flex-1 bg-[#B88A44]/35" />
      <svg width="76" height="14" viewBox="0 0 76 14" fill="none">
        <path
          d="M2 7 L10 2 L18 7 L10 12 Z M22 7 L30 2 L38 7 L30 12 Z M42 7 L50 2 L58 7 L50 12 Z M62 7 L68 3 L74 7 L68 11 Z"
          stroke="#B5492B"
          strokeWidth="1"
          fill="none"
        />
        <circle cx="10" cy="7" r="1.3" fill="#B88A44" />
        <circle cx="30" cy="7" r="1.3" fill="#7E1D1B" />
        <circle cx="50" cy="7" r="1.3" fill="#B88A44" />
      </svg>
      <span className="h-px flex-1 bg-[#B88A44]/35" />
    </div>
  );
}

export function AankhijhyalCorner({ className = '' }: { className?: string }) {
  return (
    <svg
      width="44"
      height="44"
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path d="M1 43 V1 H43" stroke="#B88A44" strokeWidth="1.1" />
      <path d="M7 37 V7 H37" stroke="#7E1D1B" strokeWidth="0.8" strokeOpacity="0.55" />
      <path d="M7 17 H17 V7" stroke="#B88A44" strokeWidth="0.8" />
      <rect x="10" y="10" width="4" height="4" transform="rotate(45 12 12)" stroke="#B5492B" strokeWidth="0.8" />
    </svg>
  );
}
