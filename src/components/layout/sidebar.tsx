"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAgora } from "@/lib/store";
import { NAV_CONFIG, PERSONA_META } from "@/lib/nav";
import { Wordmark } from "./wordmark";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { persona } = useAgora();

  const items = NAV_CONFIG[persona];

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4">
        <Wordmark />
      </div>

      <nav aria-label="Primary" className="flex-1 overflow-y-auto px-2.5 py-3">
        <p className="px-2 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
          {persona === "myself" ? PERSONA_META[persona].label : `${PERSONA_META[persona].label} space`}
        </p>
        <ul className="flex flex-col gap-0.5">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "group flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors outline-none",
                    active
                      ? "bg-accent text-white shadow-sm"
                      : "text-ink-soft hover:bg-sunken hover:text-ink",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0 transition-colors",
                      active ? "text-white" : "text-ink-faint group-hover:text-ink-soft",
                    )}
                  />
                  <span className="flex-1">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-line p-3">
        <div className="rounded-lg bg-sunken px-3 py-2.5">
          <p className="text-[11px] font-semibold text-ink">Interactive demo</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-ink-faint">
            Sample data from the fictional University of Maritime Studies.
          </p>
        </div>
      </div>
    </div>
  );
}
