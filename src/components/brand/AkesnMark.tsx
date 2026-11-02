// AKESN infinity symbol — same path as the app icon.
export function AkesnMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 -5 100 70" className={className} aria-hidden="true" fill="none">
      <path d="M50,30 C60,12 87,12 87,30 C87,48 60,48 50,30 C40,12 13,12 13,30 C13,48 40,48 50,30 Z" stroke="currentColor" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function AkesnBrand() {
  return (
    <span className="opening-akesn" dir="ltr">
      <AkesnMark className="opening-akesn-mark" />
      <span className="opening-brand-name">AKESN</span>
    </span>
  );
}
