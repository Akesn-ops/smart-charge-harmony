export function WaslaMark({ className = "", size }: { className?: string; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      width={size}
      height={size}
      aria-hidden="true"
    >
      <path d="M6 18C6 11 18 13 18 6" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="6" cy="18" r="3.1" fill="#FF6F59" />
      <circle cx="18" cy="6" r="3.1" fill="currentColor" />
    </svg>
  );
}
