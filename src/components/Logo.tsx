import { Zap } from "lucide-react";
import { Link } from "@tanstack/react-router";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link to="/" className={`inline-flex items-center gap-2 group ${className}`}>
      <span className="grid size-8 place-items-center rounded-2xl bg-electric border border-electric shadow-[0_0_18px_rgba(56,255,176,0.55)] group-hover:shadow-[0_0_28px_rgba(56,255,176,0.8)] transition-shadow">
        <Zap className="size-5 text-deep drop-shadow-[0_0_3px_rgba(4,16,11,0.8)]" strokeWidth={3.5} />
      </span>
      <span className="font-display font-extrabold text-lg tracking-tight uppercase text-foreground">
        Charge<span className="text-electric">Link</span>
      </span>
    </Link>
  );
}
