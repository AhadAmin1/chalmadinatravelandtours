export function IslamicDivider({ className = 'my-12' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex items-center justify-center gap-4 ${className}`}>
      <div className="h-px flex-1 max-w-[140px] bg-gradient-to-r from-transparent via-[#C9A227]/50 to-[#C9A227]/70" />
      <svg
        viewBox="0 0 36 36"
        className="w-6 h-6 text-[#C9A227] shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      >
        <path d="M18 3l3.6 11.4L33 18l-11.4 3.6L18 33l-3.6-11.4L3 18l11.4-3.6z" />
        <rect x="10.5" y="10.5" width="15" height="15" transform="rotate(45 18 18)" strokeOpacity="0.6" />
        <circle cx="18" cy="18" r="2" fill="currentColor" />
      </svg>
      <div className="h-px flex-1 max-w-[140px] bg-gradient-to-l from-transparent via-[#C9A227]/50 to-[#C9A227]/70" />
    </div>
  );
}
