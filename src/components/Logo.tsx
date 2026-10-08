import { Zap } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { APP_NAME } from "@/lib/brand";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link to="/" className={`inline-flex items-center gap-2 group ${className}`}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent">
        <Zap className="size-5 text-accent-foreground" strokeWidth={3} />
      </span>
      <span className="flex flex-col text-start">
        <span className="font-display text-lg font-bold leading-tight text-foreground">{APP_NAME}</span>
        <span className="text-[10px] font-medium leading-tight text-muted-foreground">by AKESN</span>
      </span>
    </Link>
  );
}
