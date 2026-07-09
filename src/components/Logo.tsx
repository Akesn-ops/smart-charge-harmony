import { Zap } from "lucide-react";
import { Link } from "@tanstack/react-router";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link to="/" className={`inline-flex items-center gap-2 group ${className}`}>
      <span className="grid size-8 place-items-center bg-electric border-2 border-ink shadow-[3px_3px_0_0_#0A0A0A] group-hover:translate-x-[-1px] group-hover:translate-y-[-1px] transition-transform">
        <Zap className="size-4 text-ink" strokeWidth={3} />
      </span>
      <span className="font-display font-extrabold text-lg tracking-tight uppercase">ChargeLink</span>
    </Link>
  );
}
