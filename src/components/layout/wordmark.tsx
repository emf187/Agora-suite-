"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

export function Wordmark({ link = true, className }: { link?: boolean; className?: string }) {
  const mark = (
    <span className="flex items-center gap-2.5 select-none">
      <span
        aria-hidden
        className="flex size-8 items-center justify-center rounded-[10px] bg-accent text-white shadow-[inset_0_-2px_0_var(--color-brown)]"
      >
        {/* stylised "A" — agora pavilion mark */}
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
          <path
            d="M4 20 12 4.5 20 20"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M8.5 14.5h7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-[15px] font-bold tracking-[0.02em] text-ink">AGORA</span>
        <span className="mt-0.5 text-[9.5px] font-medium uppercase tracking-[0.14em] text-brown">
          Students · Staff · Dept
        </span>
      </span>
    </span>
  );
  if (!link) return <div className={className}>{mark}</div>;
  return (
    <Link href="/dashboard" className={cn("outline-none", className)} aria-label="Agora home">
      {mark}
    </Link>
  );
}
