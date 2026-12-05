/**
 * 4Vision mark for dark footers: a flat, single-colour rendering of the 4Vision logo
 * (the "4V" inside a ring with an orange arc, wordmark below), drawn to sit beside the
 * AKESN mark at the same size. Source artwork: docs/brand/4vision-logo-source.png.
 */
export function FourVisionMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 102" role="img" aria-label="4Vision" className={className} fill="none">
      <circle cx="60" cy="38" r="31" stroke="currentColor" strokeWidth="2.5" />
      <path d="M86.8 22.5 A31 31 0 0 1 86.8 53.5" stroke="#E8763A" strokeWidth="4" strokeLinecap="round" />
      <circle cx="86.8" cy="22.5" r="2.6" fill="#E8763A" />
      <circle cx="33.2" cy="53.5" r="2.6" fill="currentColor" />
      <text x="60" y="48" textAnchor="middle" fill="currentColor" fontSize="29" fontWeight="700" fontFamily="var(--font-display, sans-serif)" letterSpacing="-0.5">4V</text>
      <text x="60" y="97" textAnchor="middle" fill="currentColor" fontSize="20" fontWeight="600" fontFamily="var(--font-sans, sans-serif)" letterSpacing="0.5">4Vision</text>
    </svg>
  );
}
