"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, ExternalLink } from "lucide-react";
import { useAgora } from "@/lib/store";
import { Badge, Button, Card } from "@/components/ui/core";

const OFFICE_URL = process.env.NEXT_PUBLIC_OFFICE_URL ?? "http://localhost:5173";

export default function OfficePage() {
  const { viewer, role } = useAgora();
  const isLecturer = role === "lecturer";

  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-2xl">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink-soft hover:text-accent"
          >
            <ArrowLeft className="size-3.5" /> Dashboard
          </Link>
          <Badge variant="accent">Lecturer-only</Badge>
        </div>

        <h1 className="mt-8 text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
          Office Suite
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
          Documents, sheets and slides. Create lecture notes, spreadsheets and presentations, then
          publish them to a course.
        </p>

        <Card className="mt-5 p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-md bg-accent-soft text-accent">
              <BookOpen className="size-4.5" />
            </span>
            <div>
              <p className="text-[13.5px] font-semibold text-ink">
                {viewer?.name ? `${viewer.name} · Office` : "Office workspace"}
              </p>
              <p className="text-[12px] text-ink-faint">
                Word processor · Spreadsheet · Presentation
              </p>
            </div>
          </div>

          {!isLecturer ? (
            <p className="mt-4 rounded-[8px] bg-warn-soft px-3 py-2 text-[12px] text-warn-ink">
              The Office Suite is available to lecturer accounts only. You are currently viewing as
              a student.
            </p>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                onClick={() => window.open(OFFICE_URL, "_blank", "noopener")}
                aria-label="Open the Office Suite"
              >
                Open Office Suite <ExternalLink className="size-4" />
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  void navigator.clipboard?.writeText(OFFICE_URL);
                }}
              >
                Copy suite URL
              </Button>
            </div>
          )}

          <p className="mt-4 text-[11.5px] leading-relaxed text-ink-faint">
            The suite runs as a separate app at{" "}
            <span className="font-mono text-ink-soft">{OFFICE_URL}</span>. Set{" "}
            <span className="font-mono text-ink-soft">NEXT_PUBLIC_OFFICE_URL</span> to point at your
            deployment. Documents are stored locally in the demo; with the API configured they sync
            to <span className="font-mono text-ink-soft">/api/v1/office/files</span>.
          </p>
        </Card>
      </div>
    </main>
  );
}
