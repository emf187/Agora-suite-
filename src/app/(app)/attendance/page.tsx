"use client";

import React, { useState } from "react";
import {
  Check,
  ClipboardCheck,
  Download,
  History,
  Lock,
  Radio,
} from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import * as seed from "@/lib/seed";
import type { AttendanceSession, Course } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeading,
  Progress,
} from "@/components/ui/core";
import { cn, formatDate, timeAgo, todayISO } from "@/lib/utils";

export default function Page() {
  return (
    <Ready>
      <AttendanceView />
    </Ready>
  );
}

/** Student ids enrolled in a course (seed roster + demo additions). */
function rosterIds(courseId: string, extra: { studentId: string; courseId: string }[]): string[] {
  const ids = new Set<string>();
  for (const e of seed.enrollments) if (e.courseId === courseId) ids.add(e.studentId);
  for (const e of extra) if (e.courseId === courseId) ids.add(e.studentId);
  return [...ids];
}

function AttendanceView() {
  const { viewer, state, course, person, openAttendance, closeAttendance, lecturesCoursesOf, now } =
    useAgora();

  const myCourses = lecturesCoursesOf(viewer.id);
  const myIds = new Set(myCourses.map((c) => c.id));

  const [courseId, setCourseId] = useState(myCourses[0]?.id ?? "");

  const sessions = React.useMemo(
    () =>
      state.attendanceSessions
        .filter((s) => myIds.has(s.courseId))
        .sort((a, b) => new Date(b.openedAt ?? b.date).getTime() - new Date(a.openedAt ?? a.date).getTime()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.attendanceSessions, viewer.id],
  );

  const live = sessions.filter((s) => s.status === "open");
  const history = sessions.filter((s) => s.status === "closed");

  const chosen = course(courseId);
  const alreadyOpen = live.some((s) => s.courseId === courseId);

  const start = () => {
    if (!chosen || !courseId) {
      toast.error("Pick a course first");
      return;
    }
    if (alreadyOpen) {
      toast.error(`${chosen.code} already has a live check-in — close it first`);
      return;
    }
    openAttendance(courseId, todayISO());
    toast.success(`Check-in window open for ${chosen.code}`, {
      description: "Students confirm presence from the course page — one tap.",
    });
  };

  const close = (s: AttendanceSession) => {
    const c = course(s.courseId);
    closeAttendance(s.id);
    toast.success(`Check-in closed — ${s.presentIds.length} present in ${c?.code ?? "class"}`);
  };

  return (
    <div>
      <PageHeading
        title="Attendance"
        description="Open a live check-in window for a class; students confirm presence from the course page in one tap, and you can export any register as CSV."
      />

      {/* ---------- Open a new window ---------- */}
      {myCourses.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            className="border-0 bg-sunken/40"
            icon={ClipboardCheck}
            title="No courses assigned"
            description="Assign yourself to a course in Profile before opening check-ins."
          />
        </Card>
      ) : (
        <Card className="mb-5 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="att-course"
                className="text-[12px] font-semibold text-ink-soft"
              >
                Course
              </label>
              <select
                id="att-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-lg border border-line-strong bg-surface px-2.5 text-[13px] text-ink focus:border-accent focus:outline-none sm:w-64"
              >
                {myCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.title}
                  </option>
                ))}
              </select>
            </div>
            <Button onClick={start} disabled={alreadyOpen || !courseId} className="sm:w-auto">
              {alreadyOpen ? (
                <>
                  <Radio className="size-4 text-success" /> Window already live
                </>
              ) : (
                <>
                  <Radio className="size-4" /> Start check-in
                </>
              )}
            </Button>
          </div>
          <p className="mt-3 text-[11.5px] leading-relaxed text-ink-faint">
            Demo note: the window auto-expires after 10 minutes and everyone marked present is
            downloaded as CSV later. Students find the banner on the course page — nothing is sent
            to a real device.
          </p>
        </Card>
      )}

      {/* ---------- Live windows ---------- */}
      {live.length > 0 ? (
        <section className="mb-5">
          <h2 className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-ink-faint">
            <Radio className="size-3.5 text-success" /> Live now
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {live.map((s) => (
              <LiveCard
                key={s.id}
                s={s}
                onClose={() => close(s)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* ---------- History ---------- */}
      <section>
        <h2 className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-ink-faint">
          <History className="size-3.5" /> Taken registers
        </h2>
        {history.length === 0 ? (
          <Card className="p-5">
            <EmptyState
              className="border-0 bg-sunken/40"
              icon={ClipboardCheck}
              title="No closed registers yet"
              description="Close a check-in window (or let it expire) and the register lands here, ready to export."
            />
          </Card>
        ) : (
          <div className="grid gap-3">
            {history.map((s) => {
              const c = course(s.courseId);
              const roster = rosterIds(s.courseId, state.extraEnrollments);
              const pct = roster.length
                ? Math.round((s.presentIds.length / roster.length) * 100)
                : 0;
              return (
                <Card key={s.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="accent">{c?.code}</Badge>
                        <span className="text-[13px] font-medium text-ink">
                          {formatDate(s.date, { weekday: "short", day: "numeric", month: "short" })}
                        </span>
                        <Badge variant="neutral">closed</Badge>
                      </div>
                      <p className="mt-2 text-[12px] text-ink-faint">
                        {s.presentIds.length} of {roster.length} students present
                        {s.openedAt ? ` · opened ${timeAgo(s.openedAt, now)}` : ""}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => exportCsv(s, c, person, state.extraEnrollments)}
                    >
                      <Download className="size-3.5" /> Export CSV
                    </Button>
                  </div>
                  <Progress value={pct} tone={pct >= 75 ? "success" : pct >= 40 ? "accent" : "danger"} className="mt-3" />
                  {s.presentIds.length > 0 ? (
                    <p className="mt-2.5 line-clamp-2 text-[12px] text-ink-soft">
                      Present:{" "}
                      {s.presentIds
                        .map((id) => person(id)?.name ?? id)
                        .slice(0, 8)
                        .join(", ")}
                      {s.presentIds.length > 8 ? "…" : ""}
                    </p>
                  ) : (
                    <p className="mt-2.5 text-[12px] text-ink-faint">
                      Nobody checked in before the window closed.
                    </p>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

/* ---------- Live session card ---------- */

function LiveCard({ s, onClose }: { s: AttendanceSession; onClose: () => void }) {
  const { state, course, person, now } = useAgora();
  const c = course(s.courseId);
  const roster = rosterIds(s.courseId, state.extraEnrollments);
  const pct = roster.length ? Math.round((s.presentIds.length / roster.length) * 100) : 0;

  /* Window countdown from the store clock (60 s tick). */
  const elapsedMin = React.useMemo(() => {
    if (!s.openedAt) return null;
    return Math.max(0, Math.round((now - new Date(s.openedAt).getTime()) / 60_000));
  }, [s.openedAt, now]);
  const remaining = s.expiryMinutes ? Math.max(0, (s.expiryMinutes ?? 0) - (elapsedMin ?? 0)) : null;

  return (
    <Card className="border-success/25 bg-success-soft/30 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            <Badge variant="accent">{c?.code}</Badge>
            <span className="text-[13px] font-medium text-ink">Checking in…</span>
          </div>
          <p className="mt-2 text-[12px] tabular-nums text-ink-soft">
            {s.presentIds.length} of {roster.length} students present
            {remaining !== null ? ` · window closes in ~${remaining} min` : ""}
          </p>
        </div>
        <Button size="sm" onClick={onClose}>
          <Lock className="size-3.5" /> Close window
        </Button>
      </div>
      <Progress value={pct} tone="success" className="mt-3" />
      {s.presentIds.length === 0 ? (
        <p className="mt-2.5 text-[12px] text-ink-faint">
          No check-ins yet — students see the banner on the course page.
        </p>
      ) : (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {s.presentIds.map((id) => (
            <span
              key={id}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] text-ink-soft",
              )}
            >
              <Check className="size-3 text-success" />
              {person(id)?.name ?? id}
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ---------- CSV export ---------- */

function exportCsv(
  s: AttendanceSession,
  c: Course | undefined,
  person: (id: string) => { name?: string; matric?: string } | undefined,
  extraEnrollments: { studentId: string; courseId: string }[],
) {
  try {
    const rows = ["Course,Date,Status,Student,Matric,Mark"];
    for (const id of rosterIds(s.courseId, extraEnrollments)) {
      const p = person(id);
      const present = s.presentIds.includes(id);
      rows.push(
        [
          c?.code ?? s.courseId,
          s.date,
          s.status,
          (p?.name ?? id).replace(/,/g, ""),
          (p?.matric ?? "").replace(/,/g, ""),
          present ? "Present" : "Absent",
        ].join(","),
      );
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(c?.code ?? "class").replace(/\s+/g, "")}_attendance_${s.date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Register exported", {
      description: "A demo CSV — opens in any spreadsheet app.",
    });
  } catch {
    toast.error("Export failed in this browser");
  }
}
