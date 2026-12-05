/**
 * 4Vision mark for dark footers: a flat, single-colour rendering of the 4Vision logo
 * (the "4V" inside a ring with an orange arc, wordmark below), drawn to sit beside the
 * AKESN mark at the same size. Source artwork: docs/brand/4vision-logo-source.png.
 */
export function FourVisionMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 108" role="img" aria-label="4Vision" className={className} fill="none">
      <circle cx="60" cy="40" r="37" stroke="currentColor" strokeWidth="3" />
      <path d="M92 21.5 A37 37 0 0 1 92 58.5" stroke="#E8763A" strokeWidth="5" strokeLinecap="round" />
      <circle cx="92" cy="21.5" r="3.2" fill="#E8763A" />
      <circle cx="28" cy="58.5" r="3.2" fill="currentColor" />
      <text x="60" y="52" textAnchor="middle" fill="currentColor" fontSize="32" fontWeight="700" fontFamily="var(--font-display, sans-serif)" letterSpacing="-0.5">4V</text>
      <text x="60" y="104" textAnchor="middle" fill="currentColor" fontSize="21" fontWeight="700" fontFamily="var(--font-sans, sans-serif)" letterSpacing="0.3">4Vision</text>
    </svg>
  );
}
