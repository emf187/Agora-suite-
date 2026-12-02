"use client";

import React from "react";
import { Check, MapPin, Navigation, Play, RefreshCw, Square } from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import { classRoster } from "@/lib/attendance";
import {
  DistanceEstimator,
  classify,
  inRoomCount,
  nearCount,
  outCount,
  presentEligible,
  REQUIRED_DWELL_MS,
  ROOM_RADIUS_M,
  STATUS_META,
  type PeerStatus,
} from "@/lib/classpulse";
import { Badge, Button, Card, EmptyState, PageHeading, Progress } from "@/components/ui/core";
import { cn, todayISO } from "@/lib/utils";

export default function Page() {
  return (
    <Ready>
      <LocatorView />
    </Ready>
  );
}

function LocatorView() {
  const { role } = useAgora();
  const isLecturer = role === "lecturer";
  return (
    <div>
      <PageHeading
        title="Geolocator"
        description="ClassPulse proximity — BLE distance ranging with NEAR / IN ROOM / EDGE / OUT OF BOUNDS. Used to verify attendance at the lecture hall."
      />
      {isLecturer ? <LecturerRadar /> : <StudentPresence />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Simulation hook                                                     */
/* ------------------------------------------------------------------ */

interface SimPeer {
  id: string;
  name: string;
  self?: boolean;
  rssi: number;
  distanceM: number | null;
  steps: number;
  lastSeenMs: number;
  status: PeerStatus;
  /** continuous in-room time, milliseconds (simulated) */
  dwellMs: number;
}

function useSim(
  people: { id: string; name: string }[],
  running: boolean,
  opts?: { selfId?: string; walkOutIndex?: number; fastForward?: boolean },
) {
  const estimators = React.useRef(new Map<string, DistanceEstimator>());
  const startedAt = React.useRef<number>(Date.now());
  const [peers, setPeers] = React.useState<SimPeer[]>(() => seedPeers(people, opts?.selfId));

  const key = people.map((p) => p.id).join(",") + "|" + (opts?.selfId ?? "");

  // reset when the people list changes
  React.useEffect(() => {
    startedAt.current = Date.now();
    estimators.current = new Map();
    setPeers(seedPeers(people, opts?.selfId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  React.useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      const now = Date.now();
      const elapsed = (now - startedAt.current) / 1000;
      const simDelta = opts?.fastForward ? 60_000 : 1_000; // 1 real s = 1 min when fast-forwarding
      setPeers((prev) =>
        prev.map((p, idx) => {
          if (p.self) {
            return { ...p, distanceM: 0, lastSeenMs: now, status: "NEAR" as PeerStatus, dwellMs: p.dwellMs + simDelta };
          }
          const walkedOut = opts?.walkOutIndex === idx && elapsed > 26;
          if (walkedOut) {
            return { ...p, status: classify(p.distanceM, now - p.lastSeenMs), dwellMs: 0 };
          }
          let est = estimators.current.get(p.id);
          if (!est) {
            est = new DistanceEstimator();
            estimators.current.set(p.id, est);
          }
          const rssi = Math.max(-95, Math.min(-45, p.rssi + (Math.random() * 4 - 2)));
          const distanceM = est.update(rssi, true);
          const status = classify(distanceM, 0);
          const inRoom = status === "NEAR" || status === "IN_ROOM";
          return {
            ...p,
            rssi,
            distanceM,
            steps: p.steps + (Math.random() > 0.65 ? 1 : 0),
            lastSeenMs: now,
            status,
            // dwell only accumulates while continuously in-room; reset when they leave
            dwellMs: inRoom ? p.dwellMs + simDelta : 0,
          };
        }),
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [running, opts?.walkOutIndex, opts?.fastForward]);

  return peers;
}

function seedPeers(people: { id: string; name: string }[], selfId?: string): SimPeer[] {
  return people.map((p) => ({
    id: p.id,
    name: p.name,
    self: p.id === selfId,
    rssi: -58,
    distanceM: p.id === selfId ? 0 : null,
    steps: 0,
    lastSeenMs: Date.now(),
    status: p.id === selfId ? "NEAR" : "IN_ROOM",
    dwellMs: 0,
  }));
}

function statusBadge(status: PeerStatus) {
  const meta = STATUS_META[status];
  return <Badge variant={meta.chip as "success" | "accent" | "warn" | "danger"}>{meta.label}</Badge>;
}

function statusOrder(s: PeerStatus): number {
  return { NEAR: 0, IN_ROOM: 1, EDGE: 2, OUT_OF_BOUNDS: 3 }[s];
}

function fmtDwell(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return m > 0 ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
}

/* ------------------------------------------------------------------ */
/* Lecturer — class radar                                              */
/* ------------------------------------------------------------------ */

function LecturerRadar() {
  const {
    viewer,
    state,
    person,
    course,
    lecturesCoursesOf,
    openAttendance,
    closeAttendance,
    checkAttendance,
  } = useAgora();
  const myCourses = lecturesCoursesOf(viewer.id);
  const [courseId, setCourseId] = React.useState(myCourses[0]?.id ?? "");
  const [running, setRunning] = React.useState(false);
  const [fastForward, setFastForward] = React.useState(true);

  const named = classRoster().map((id) => ({ id, name: person(id)?.name ?? id }));
  const peers = useSim(named, running, { walkOutIndex: 4, fastForward });

  const openSession = state.attendanceSessions.find(
    (s) => s.courseId === courseId && s.status === "open",
  );

  const inRoom = inRoomCount(peers);
  const near = nearCount(peers);
  const out = outCount(peers);
  const eligible = peers.filter((p) => presentEligible(p.status, p.dwellMs)).length;
  const pct = peers.length ? Math.round((inRoom / peers.length) * 100) : 0;

  const startWindow = () => {
    if (!courseId) return;
    openAttendance(courseId, todayISO());
    toast.success("You're marked in class — students alerted", {
      description: "Check-in opened. Presence is verified by 20 min in-room via ClassPulse.",
    });
  };

  const endClass = () => {
    if (!openSession) return;
    closeAttendance(openSession.id);
    toast("Class ended", { description: "Check-in closed and the register finalised." });
  };

  const syncPresent = () => {
    if (!openSession) {
      toast.error("Open a check-in window first");
      return;
    }
    const present = peers.filter((p) => presentEligible(p.status, p.dwellMs));
    let marked = 0;
    for (const p of present) {
      if (checkAttendance(openSession.id, p.id)) marked += 1;
    }
    toast.success(`${marked} verified present`, {
      description: `Only students in class ≥ 20 min (within ${ROOM_RADIUS_M} m) are marked.`,
    });
  };

  if (myCourses.length === 0) {
    return (
      <Card className="p-5">
        <EmptyState
          className="border-0 bg-sunken/40"
          icon={MapPin}
          title="No courses assigned"
          description="Assign yourself a course in Profile to open a geofenced check-in."
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="loc-course" className="text-[12px] font-semibold text-ink-soft">
              Course
            </label>
            <select
              id="loc-course"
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
          <Button onClick={() => setRunning((v) => !v)} variant={running ? "secondary" : "primary"}>
            {running ? (
              <>
                <Square className="size-4" /> Stop radar
              </>
            ) : (
              <>
                <Play className="size-4" /> Start radar
              </>
            )}
          </Button>
          {!openSession ? (
            <Button onClick={startWindow}>
              <MapPin className="size-4" /> I&apos;m in class — alert students
            </Button>
          ) : (
            <>
              <Button onClick={syncPresent}>
                <Check className="size-4" /> Sync present
              </Button>
              <Button variant="secondary" onClick={endClass}>
                <Square className="size-4" /> End class
              </Button>
            </>
          )}
          <Button variant="ghost" onClick={() => setFastForward((v) => !v)}>
            {fastForward ? "Fast-forward ×60: on" : "Fast-forward ×60: off"}
          </Button>
        </div>
        <p className="mt-3 text-[11.5px] leading-relaxed text-ink-faint">
          ClassPulse estimates each student&apos;s distance from the lecturer device over BLE
          (log-distance path-loss, TxPower −59 dBm). Browsers can&apos;t advertise BLE, so this panel
          runs the repo&apos;s simulate feed; a native bridge can feed the same engine.
        </p>
      </Card>

      {openSession ? (
        <div className="flex items-center gap-2 rounded-[10px] border border-success/25 bg-success-soft/40 px-4 py-3 text-[13px] text-success">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-success" />
          </span>
          <span>
            <strong>You are in class</strong> — students have been alerted. Presence counts after
            20 min in-room.
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Eligible (≥20 min)" value={eligible} tone="success" />
        <Stat label="In room" value={inRoom} tone="accent" />
        <Stat label="Near (≤1 m)" value={near} tone="neutral" />
        <Stat label="Out of bounds" value={out} tone={out ? "danger" : "neutral"} />
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink">Live roster</h2>
          <span className="text-[12px] tabular-nums text-ink-faint">
            {inRoom}/{peers.length} in room · {pct}%
          </span>
        </div>
        <Progress
          value={pct}
          tone={pct >= 75 ? "success" : pct >= 40 ? "accent" : "danger"}
          className="mt-2"
        />
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-faint">
                <th className="py-2 pr-3 font-semibold">Student</th>
                <th className="py-2 pr-3 font-semibold">Distance</th>
                <th className="py-2 pr-3 font-semibold">Steps</th>
                <th className="py-2 pr-3 font-semibold">Dwell</th>
                <th className="py-2 pr-3 font-semibold">Last seen</th>
                <th className="py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {[...peers]
                .sort((a, b) => statusOrder(a.status) - statusOrder(b.status))
                .map((p) => {
                  const secs = Math.round((Date.now() - p.lastSeenMs) / 1000);
                  return (
                    <tr
                      key={p.id}
                      className={cn(
                        "border-b border-line/60",
                        p.status === "OUT_OF_BOUNDS" && "bg-danger-soft/40",
                      )}
                    >
                      <td className="py-2 pr-3 font-medium text-ink">{p.name}</td>
                      <td className="py-2 pr-3 tabular-nums text-ink-soft">
                        {p.distanceM == null ? "—" : `${p.distanceM.toFixed(1)} m`}
                      </td>
                      <td className="py-2 pr-3 tabular-nums text-ink-soft">{p.steps}</td>
                      <td className="py-2 pr-3 tabular-nums text-ink-soft">{fmtDwell(p.dwellMs)}</td>
                      <td className="py-2 pr-3 tabular-nums text-ink-soft">
                        {p.status === "OUT_OF_BOUNDS" ? `${secs}s ago` : "now"}
                      </td>
                      <td className="py-2">
                        <div className="flex flex-col gap-1">
                          {statusBadge(p.status)}
                          {presentEligible(p.status, p.dwellMs) ? (
                            <span className="text-[10.5px] font-medium text-success">
                              ✓ counted present
                            </span>
                          ) : (
                            <span className="text-[10.5px] text-ink-faint">
                              {Math.min(20, Math.floor(p.dwellMs / 60000))}/20 min
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Student — my presence                                               */
/* ------------------------------------------------------------------ */

function StudentPresence() {
  const { viewer, state, course, enrolledCoursesOf, checkAttendance } = useAgora();
  const myCourses = enrolledCoursesOf(viewer.id);
  const [courseId, setCourseId] = React.useState(myCourses[0]?.id ?? "");
  const [running, setRunning] = React.useState(false);
  const [fastForward, setFastForward] = React.useState(true);

  const peers = useSim(
    [
      { id: "self", name: viewer.name },
      { id: "lecturer", name: "Lecturer device" },
    ],
    running,
    { selfId: "self", fastForward },
  );
  const lecturer = peers.find((p) => p.id === "lecturer");
  const myDistance = lecturer?.distanceM ?? null;
  const myStatus: PeerStatus =
    myDistance == null ? "OUT_OF_BOUNDS" : classify(myDistance, 0);
  const dwellMs = lecturer?.dwellMs ?? 0;
  const eligible = presentEligible(myStatus, dwellMs);

  const openSession = state.attendanceSessions.find(
    (s) => s.courseId === courseId && s.status === "open",
  );

  const confirm = () => {
    if (!openSession) {
      toast.error("No open check-in window for this course yet");
      return;
    }
    if (!eligible) {
      toast.error("Presence not verified", {
        description:
          myStatus !== "NEAR" && myStatus !== "IN_ROOM"
            ? `Move within ${ROOM_RADIUS_M} m of the lecturer device and stay for 20 minutes.`
            : `Stay in class for 20 minutes first — you have ${Math.floor(dwellMs / 60000)}/20 min.`,
      });
      return;
    }
    const ok = checkAttendance(openSession.id, viewer.id);
    if (ok) {
      toast.success("Presence verified — you're marked present", {
        description: `20 min in class confirmed · distance ${myDistance?.toFixed(1) ?? "?"} m.`,
      });
    } else {
      toast("Already marked present for this session");
    }
  };

  if (myCourses.length === 0) {
    return (
      <Card className="p-5">
        <EmptyState
          className="border-0 bg-sunken/40"
          icon={Navigation}
          title="No registered courses"
          description="Register for a course to see its geofenced check-in."
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="stu-course" className="text-[12px] font-semibold text-ink-soft">
              Course
            </label>
            <select
              id="stu-course"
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
          <Button onClick={() => setRunning((v) => !v)} variant={running ? "secondary" : "primary"}>
            {running ? (
              <>
                <Square className="size-4" /> Stop
              </>
            ) : (
              <>
                <Play className="size-4" /> Start ranging
              </>
            )}
          </Button>
          <Button onClick={confirm} disabled={!openSession}>
            <Check className="size-4" /> Confirm presence
          </Button>
          <Button variant="ghost" onClick={() => setFastForward((v) => !v)}>
            {fastForward ? "Fast-forward ×60: on" : "Fast-forward ×60: off"}
          </Button>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-4">
        <Stat
          label="Your distance"
          value={myDistance == null ? "—" : `${myDistance.toFixed(1)} m`}
          tone="accent"
        />
        <Stat label="Time in class" value={fmtDwell(dwellMs)} tone={eligible ? "success" : "neutral"} />
        <Stat label="Required" value="20 min" tone="neutral" />
        <div className="rounded-[10px] border border-line bg-surface p-3">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-ink-faint">
            Status
          </p>
          {statusBadge(myStatus)}
          <p className="mt-1 text-[10.5px] text-ink-faint">
            {eligible ? "✓ counted present" : `${Math.min(20, Math.floor(dwellMs / 60000))}/20 min`}
          </p>
        </div>
      </div>

      <Card className="p-5">
        <h2 className="text-[15px] font-semibold text-ink">How verification works</h2>
        <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
          ClassPulse measures the BLE signal between your phone and the lecturer&apos;s device and
          estimates distance (log-distance path-loss, TxPower −59 dBm, n = 2.0). You count as present
          only when you stay within {ROOM_RADIUS_M} m for <strong>20 minutes</strong> — a brief pass-by
          does not count.
        </p>
        {openSession ? (
          <div className="mt-2 flex items-center gap-2 rounded-[8px] border border-success/25 bg-success-soft/40 px-3 py-2 text-[12px] text-success">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            Your lecturer is in class for {course(courseId)?.code ?? "this course"} — confirm your
            presence.
          </div>
        ) : (
          <p className="mt-2 text-[12px] text-ink-faint">
            Your lecturer hasn&apos;t marked class in session yet.
          </p>
        )}
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stat tile                                                           */
/* ------------------------------------------------------------------ */

function Stat({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number | string;
  tone?: "neutral" | "accent" | "success" | "danger";
}) {
  const toneClass =
    tone === "accent"
      ? "text-accent"
      : tone === "success"
        ? "text-success"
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
