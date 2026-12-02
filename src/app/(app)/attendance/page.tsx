"use client";

import React, { useState } from "react";
import { ClipboardCheck, Download, Lock, Radio } from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import {
  ATTENDANCE_THRESHOLD,
  averageAttendance,
  buildRegister,
  classRoster,
} from "@/lib/attendance";
import { downloadAttendanceExcel, type AttendanceExportRow } from "@/lib/excel";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeading,
  Progress,
} from "@/components/ui/core";
import { cn, todayISO } from "@/lib/utils";

export default function Page() {
  return (
    <Ready>
      <AttendanceView />
    </Ready>
  );
}

function AttendanceView() {
  const {
    viewer,
    role,
    state,
    person,
    course,
    openAttendance,
    closeAttendance,
    lecturesCoursesOf,
    enrolledCoursesOf,
  } = useAgora();

  const isLecturer = role === "lecturer";
  const myCourses = isLecturer ? lecturesCoursesOf(viewer.id) : enrolledCoursesOf(viewer.id);
  const [courseId, setCourseId] = useState(myCourses[0]?.id ?? "");

  const openSession = state.attendanceSessions.find(
    (s) => s.courseId === courseId && s.status === "open",
  );

  // Full class roster → per-student register (classes held, present, %, at-risk).
  const fullRegister = buildRegister(
    classRoster(),
    state.attendanceSessions,
    courseId,
    ATTENDANCE_THRESHOLD,
  );
  const register = isLecturer
    ? fullRegister
    : fullRegister.filter((r) => r.studentId === viewer.id);
  const classes = fullRegister[0]?.classes ?? 0;
  const avg = averageAttendance(fullRegister);
  const atRisk = fullRegister.filter((r) => r.atRisk);

  const rosterCount = classRoster().length;

  const start = () => {
    if (!courseId) return;
    openAttendance(courseId, todayISO());
    toast.success("You're marked in class — students alerted", {
      description: "Presence counts after 20 minutes in-room (ClassPulse).",
    });
  };

  const close = () => {
    if (!openSession) return;
    const code = course(courseId)?.code ?? "Course";
    const rows: AttendanceExportRow[] = fullRegister.map((r) => {
      const p = person(r.studentId);
      const present = openSession.presentIds.includes(r.studentId);
      return {
        date: openSession.date,
        matric: p?.matric ?? r.studentId,
        name: p?.name ?? r.studentId,
        status: present ? "Present" : "Absent",
        pct: r.pct,
      };
    });
    downloadAttendanceExcel(code, openSession.date, rows);
    closeAttendance(openSession.id);
    toast.success("Class ended — attendance exported to Excel", {
      description: `${rows.length} students · date + matric included.`,
    });
  };

  const exportExcelNow = () => {
    const code = course(courseId)?.code ?? "Course";
    const rows: AttendanceExportRow[] = fullRegister.map((r) => {
      const p = person(r.studentId);
      const present = openSession ? openSession.presentIds.includes(r.studentId) : !r.atRisk;
      return {
        date: openSession?.date ?? new Date().toISOString(),
        matric: p?.matric ?? r.studentId,
        name: p?.name ?? r.studentId,
        status: openSession ? (present ? "Present" : "Absent") : r.atRisk ? "AT RISK" : "OK",
        pct: r.pct,
      };
    });
    downloadAttendanceExcel(code, openSession?.date ?? new Date().toISOString(), rows);
    toast.success("Excel workbook downloaded");
  };

  const exportCsv = () => {
    const rows = ["#,Matric,Student,Classes,Present,Attendance %,Status"];
    register.forEach((r, i) => {
      const p = person(r.studentId);
      rows.push(
        [
          i + 1,
          (p?.matric ?? r.studentId).replace(/,/g, ""),
          (p?.name ?? r.studentId).replace(/,/g, ""),
          r.classes,
          r.present,
          r.pct.toFixed(1) + "%",
          r.atRisk ? "AT RISK" : "OK",
        ].join(","),
      );
    });
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(course(courseId)?.code ?? "class").replace(/\s+/g, "")}_attendance.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Register exported");
  };

  if (myCourses.length === 0) {
    return (
      <div>
        <PageHeading title="Attendance" description="Semester register and verified check-in." />
        <Card className="p-5">
          <EmptyState
            className="border-0 bg-sunken/40"
            icon={ClipboardCheck}
            title="No courses"
            description="Register for (or assign yourself) a course to see its attendance register."
          />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeading
        title="Attendance"
        description="Semester register with a 75% threshold. Presence is verified by the ClassPulse geolocator: a student must be in class for at least 20 minutes."
      />

      {/* Controls */}
      <Card className="mb-5 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="att-course" className="text-[12px] font-semibold text-ink-soft">
              Course
            </label>
            <select
              id="att-course"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-lg border border-line-strong bg-surface px-2.5 text-[13px] text-ink focus:border-accent focus:outline-none sm:w-72"
            >
              {myCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
          </div>

          {isLecturer ? (
            openSession ? (
              <Button variant="secondary" onClick={close}>
                <Lock className="size-4" /> End class
              </Button>
            ) : (
              <Button onClick={start}>
                <Radio className="size-4" /> I&apos;m in class — alert students
              </Button>
            )
          ) : null}

          <Button variant="secondary" onClick={exportExcelNow}>
            <Download className="size-4" /> Download Excel
          </Button>
          <Button variant="ghost" onClick={exportCsv}>
            CSV
          </Button>
        </div>
        <p className="mt-3 text-[11.5px] leading-relaxed text-ink-faint">
          {isLecturer
            ? "You control attendance: marking yourself in class alerts students. ClassPulse marks a student present only after 20 continuous minutes within range."
            : "You appear as present only after 20 continuous minutes in class. Open the Locator to verify your presence."}
        </p>
      </Card>

      {/* Summary */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Classes held" value={classes} />
        <Stat label="Average attendance" value={`${avg.toFixed(1)}%`} tone={avg >= ATTENDANCE_THRESHOLD ? "success" : "warn"} />
        <Stat label="At risk" value={atRisk.length} tone={atRisk.length ? "danger" : "neutral"} />
        <Stat label="Roster" value={rosterCount} />
      </div>

      {openSession ? (
        <div className="mb-5 flex items-center gap-2 rounded-[10px] border border-success/25 bg-success-soft/40 px-4 py-3 text-[13px] text-success">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-success" />
          </span>
          Check-in is live — {openSession.presentIds.length} verified present so far.
        </div>
      ) : null}

      {/* Register table — mirrors the reference portal */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-ink">
            {course(courseId)?.code ?? "Course"} — Attendance (Semester 1)
          </h2>
          <Badge variant="warn">Threshold {ATTENDANCE_THRESHOLD}%</Badge>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-faint">
                <th className="py-2 pr-3 font-semibold">#</th>
                <th className="py-2 pr-3 font-semibold">Matric</th>
                <th className="py-2 pr-3 font-semibold">Student</th>
                <th className="py-2 pr-3 font-semibold">Classes</th>
                <th className="py-2 pr-3 font-semibold">Present</th>
                <th className="py-2 pr-3 font-semibold">Attendance %</th>
                <th className="py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {register.map((r, i) => {
                const p = person(r.studentId);
                return (
                  <tr
                    key={r.studentId}
                    className={cn(
                      "border-b border-line/60",
                      r.atRisk && "bg-danger-soft/40",
                      r.studentId === viewer.id && "font-medium",
                    )}
                  >
                    <td className="py-2 pr-3 tabular-nums text-ink-faint">{i + 1}</td>
                    <td className="py-2 pr-3 tabular-nums text-ink-soft">
                      {p?.matric ?? r.studentId}
                    </td>
                    <td className="py-2 pr-3 text-ink">{p?.name ?? r.studentId}</td>
                    <td className="py-2 pr-3 tabular-nums text-ink-soft">{r.classes}</td>
                    <td className="py-2 pr-3 tabular-nums text-ink-soft">{r.present}</td>
                    <td className="py-2 pr-3 tabular-nums text-ink-soft">
                      {r.pct.toFixed(1)}%
                    </td>
                    <td className="py-2">
                      <Badge variant={r.atRisk ? "danger" : "success"}>
                        {r.atRisk ? "AT RISK" : "OK"}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
              {register.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-4 text-center text-[12px] text-ink-faint">
                    No classes recorded yet for this course.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <Progress
          value={avg}
          tone={avg >= ATTENDANCE_THRESHOLD ? "success" : avg >= 40 ? "accent" : "danger"}
          className="mt-4"
        />
        <p className="mt-2 text-[11.5px] text-ink-faint">
          Average attendance {avg.toFixed(1)}% · {atRisk.length} student
          {atRisk.length === 1 ? "" : "s"} below the {ATTENDANCE_THRESHOLD}% threshold.
        </p>
      </Card>
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number | string;
  tone?: "neutral" | "accent" | "success" | "warn" | "danger";
}) {
  const toneClass =
    tone === "accent"
      ? "text-accent"
      : tone === "success"
        ? "text-success"
        : tone === "warn"
          ? "text-warn-ink"
          : tone === "danger"
            ? "text-danger"
            : "text-ink";
  return (
    <div className="rounded-[10px] border border-line bg-surface p-3">
      <p className={cn("text-[20px] font-semibold tabular-nums leading-none", toneClass)}>{value}</p>
      <p className="mt-1.5 text-[11px] leading-snug text-ink-faint">{label}</p>
    </div>
  );
}
