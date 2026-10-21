"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ClipboardCheck,
  Copy,
  GraduationCap,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import { Badge, Button, Card, EmptyState, Input, Label, Select } from "@/components/ui/core";
import { Wordmark } from "@/components/layout/wordmark";
import { generateAccessCode } from "@/lib/profiles";
import * as seed from "@/lib/seed";
import type { Course, FreshSetup } from "@/lib/types";
import { cn } from "@/lib/utils";

const LEVELS = ["100 Level", "200 Level", "300 Level", "400 Level", "500 Level"];
const TITLES = ["Dr.", "Engr.", "Prof.", "Mr.", "Mrs."];

const STEP_TITLES = ["Your role", "Your details", "Your courses", "Access code"] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const { state, completeOnboarding, skipOnboarding, person } = useAgora();

  /* URL preselect (?role=lecturer) — read once after mount (prerender-safe). */
  const [role, setRole] = useState<"student" | "lecturer" | null>(null);
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const asked = new URLSearchParams(window.location.search).get("role");
      if (asked === "lecturer" || asked === "student") setRole(asked);
      setStep(asked === "lecturer" || asked === "student" ? 1 : 0);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  /* existing identities → prefill */
  const existingStudent = state.customProfile;
  const existingLecturer = state.customLecturer;
  const meStudentId = seed.PERSONAS.myself;

  useEffect(() => {
    if (role === null && (existingStudent || existingLecturer) && step === 0) {
      const t = setTimeout(() => {
        setRole(existingStudent ? "student" : "lecturer");
        setStep(1);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [role, step, existingStudent, existingLecturer]);

  const [name, setName] = useState(existingStudent?.name ?? existingLecturer?.name ?? "");
  const [matric, setMatric] = useState(existingStudent?.matric ?? "");
  const [level, setLevel] = useState(existingStudent?.level ?? "200 Level");
  const [title, setTitle] = useState(existingLecturer?.title ?? "Engr.");
  const [picked, setPicked] = useState<string[]>(() => {
    if (existingStudent) {
      return state.extraEnrollments
        .filter((e) => e.studentId === meStudentId)
        .map((e) => e.courseId);
    }
    if (existingLecturer) return [...state.teaching];
    return [];
  });
  const [error, setError] = useState("");

  const [generated, setGenerated] = useState("");
  const accessCode = state.accessCode ?? generated;

  useEffect(() => {
    if (step === 3 && !accessCode) {
      const t = setTimeout(() => setGenerated(generateAccessCode()), 0);
      return () => clearTimeout(t);
    }
  }, [step, accessCode]);

  const catalog = seed.courses as unknown as Course[];
  const lecturerName = (c: Course) => person(c.lecturerId)?.name ?? "Staff";

  const roleChosen = role !== null;
  const stepIndex = step ?? 0;

  const nameLooksGood = name.trim().length >= 2;
  const fieldsOK = role === "lecturer" ? nameLooksGood : nameLooksGood;

  const pickRole = (r: "student" | "lecturer") => {
    setRole(r);
    setError("");
    // switch identity source cleanly when the visitor flips the answer
    setPicked(r === "student" ? [] : []);
    setStep(1);
  };

  const toggleCourse = (id: string) => {
    setError("");
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const next = () => {
    if (stepIndex === 1 && !fieldsOK) {
      setError("Enter the name you'll go by in class — at least 2 characters.");
      return;
    }
    setError("");
    setStep((s) => Math.min((s ?? 0) + 1, 3));
  };

  const back = () => {
    setError("");
    if (stepIndex === 1) setStep(0);
    else setStep((s) => Math.max((s ?? 0) - 1, 0));
  };

  const finish = () => {
    if (picked.length === 0) {
      setError(
        role === "lecturer"
          ? "Pick at least one course you teach."
          : "Pick at least one course — you can add more later via Join course.",
      );
      return;
    }
    if (!role) return;
    if (!accessCode) {
      setError("One moment — your access code is still generating.");
      return;
    }
    const setup: FreshSetup = {
      role,
      name: name.trim(),
      level: role === "student" ? level : undefined,
      matric: role === "student" ? matric.trim() : undefined,
      title: role === "lecturer" ? title : undefined,
      deptId: "mee",
      courseIds: picked,
    };
    completeOnboarding(setup, accessCode);
    toast.success(`Welcome to Agora, ${name.trim().split(" ")[0]}`, {
      description: `Access code ${accessCode} — find it anytime in Profile.`,
    });
    router.replace("/dashboard");
  };

  const skip = () => {
    skipOnboarding();
    toast("Exploring with the sample students", {
      description: "Sample data · University of Maritime Studies (fictional)",
    });
    router.push("/dashboard");
  };

  if (step === null) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4">
        <div className="h-6 w-28 animate-pulse rounded-md bg-line" />
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-lg">
        <div className="flex items-center justify-between gap-3">
          <Wordmark link={false} />
          <Badge variant="warn">Interactive demo</Badge>
        </div>

        {/* Progress */}
        {roleChosen ? (
          <div className="mt-8">
            <div className="flex items-center gap-2">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={cn(
                    "flex h-1.5 flex-1 rounded-full transition-colors",
                    i <= stepIndex ? "bg-accent" : "bg-line",
                  )}
                  aria-label={`Stage ${i} of 3`}
                />
              ))}
            </div>
            <p className="mt-2 text-[11.5px] text-ink-faint">
              {role === "lecturer" ? "Lecturer" : "Student"} — stage {Math.max(stepIndex, 1)} of 3 ·{" "}
              {STEP_TITLES[Math.max(stepIndex, 1)]}
            </p>
          </div>
        ) : null}

        {/* ---------------- Step 0: role ---------------- */}
        {stepIndex === 0 ? (
          <>
            <h1 className="mt-10 text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[28px]">
              Who are you in this demo?
            </h1>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
              Set up your own space — it stays on this device and you get an access code to sign
              back in.
            </p>
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => pickRole("student")}
                className="group rounded-[10px] border border-line bg-surface p-4 text-left transition-colors hover:border-accent hover:bg-accent-soft/40"
              >
                <span className="flex size-9 items-center justify-center rounded-md bg-accent-soft text-accent">
                  <GraduationCap className="size-4.5" />
                </span>
                <p className="mt-2.5 text-[13.5px] font-semibold text-ink">I&apos;m a student</p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">
                  Course workspace, uploads, timetable, planner and an AI study companion.
                </p>
              </button>
              <button
                type="button"
                onClick={() => pickRole("lecturer")}
                className="group rounded-[10px] border border-line bg-surface p-4 text-left transition-colors hover:border-accent hover:bg-accent-soft/40"
              >
                <span className="flex size-9 items-center justify-center rounded-md bg-accent-soft text-accent">
                  <ClipboardCheck className="size-4.5" />
                </span>
                <p className="mt-2.5 text-[13.5px] font-semibold text-ink">I&apos;m a lecturer</p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">
                  Assignments, live attendance, answering questions and meeting requests.
                </p>
              </button>
            </div>
            <Button variant="ghost" onClick={skip} className="mt-5 w-full sm:w-auto">
              Explore sample students instead
            </Button>
          </>
        ) : null}

        {/* ---------------- Step 1: details ---------------- */}
        {stepIndex === 1 && role ? (
          <>
            <h1 className="mt-8 text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[28px]">
              {role === "lecturer" ? "Lecturer details" : "Your details"}
            </h1>
            <Card className="mt-4 p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent">
                  <UserRound className="size-4" />
                </span>
                <p className="text-[13.5px] font-semibold text-ink">
                  {role === "lecturer" ? "How the department sees you" : "How classmates see you"}
                </p>
                <button
                  className="ml-auto text-[11.5px] font-medium text-ink-faint underline underline-offset-2 hover:text-accent"
                  onClick={() => setStep(0)}
                >
                  change role
                </button>
              </div>
              <div className="mt-4 grid gap-4">
                <div>
                  <Label htmlFor="ob-name">Full name *</Label>
                  <Input
                    id="ob-name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setError("");
                    }}
                    placeholder={role === "lecturer" ? "e.g. Bola Adeyemi" : "e.g. Ifeanyi Okafor"}
                    className="mt-1.5"
                    autoComplete="name"
                  />
                </div>
                {role === "student" ? (
                  <>
                    <div>
                      <Label htmlFor="ob-matric">Matric number (optional)</Label>
                      <Input
                        id="ob-matric"
                        value={matric}
                        onChange={(e) => setMatric(e.target.value)}
                        placeholder="UMS/MEE/2024/0000"
                        className="mt-1.5"
                        autoComplete="off"
                      />
                    </div>
                    <div>
                      <Label htmlFor="ob-level">Level</Label>
                      <Select
                        id="ob-level"
                        value={level}
                        onChange={(e) => setLevel(e.target.value)}
                        className="mt-1.5"
                      >
                        {LEVELS.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </Select>
                      <p className="mt-1 text-[11px] text-ink-faint">
                        Same five demo courses at every level, for now.
                      </p>
                    </div>
                  </>
                ) : (
                  <div>
                    <Label htmlFor="ob-title">Title</Label>
                    <Select
                      id="ob-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="mt-1.5"
                    >
                      {TITLES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
                <p className="text-[11.5px] leading-relaxed text-ink-faint">
                  Everything you enter stays in this browser only — the demo has no server and never
                  uploads your details.
                </p>
              </div>
            </Card>
            {error ? <p className="mt-2 text-[12px] font-medium text-danger">{error}</p> : null}
          </>
        ) : null}

        {/* ---------------- Step 2: courses ---------------- */}
        {stepIndex === 2 && role ? (
          <>
            <h1 className="mt-8 text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[28px]">
              {role === "lecturer" ? "What do you teach?" : "What are you taking?"}
            </h1>
            <div className="mt-4 grid gap-4">
              <Card className="p-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent">
                    <BookOpen className="size-4" />
                  </span>
                  <p className="text-[13.5px] font-semibold text-ink">
                    {role === "lecturer" ? "Assigned courses" : "Courses this session"} ({picked.length})
                  </p>
                </div>
                <p className="mt-1 text-[11.5px] text-ink-faint">
                  Marine Engineering · 2026/2027 First Semester · session dates are simulated.
                </p>
                <div className="mt-3 grid gap-2">
                  {catalog.map((c) => {
                    const on = picked.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleCourse(c.id)}
                        aria-pressed={on}
                        className={cn(
                          "flex items-start gap-3 rounded-[10px] border p-3 text-left transition-colors",
                          on
                            ? "border-accent bg-accent-soft/60"
                            : "border-line bg-surface hover:bg-sunken",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[5px] border",
                            on
                              ? "border-accent bg-accent text-white"
                              : "border-line-strong bg-surface",
                          )}
                        >
                          {on ? <Check className="size-3.5" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold text-ink">
                            {c.code} · {c.title}
                          </span>
                          <span className="mt-0.5 block truncate text-[11.5px] text-ink-faint">
                            {lecturerName(c)} · {c.credits} credits · {c.semester}
                          </span>
                        </span>
                        <GraduationCap
                          className={cn(
                            "size-4 shrink-0",
                            on ? "text-accent" : "text-line-strong",
                          )}
                        />
                      </button>
                    );
                  })}
                </div>
              </Card>
              {error ? <p className="text-[12px] font-medium text-danger">{error}</p> : null}
            </div>
          </>
        ) : null}

        {/* ---------------- Step 3: access code ---------------- */}
        {stepIndex === 3 && role ? (
          <>
            <h1 className="mt-8 text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[28px]">
              Your access code
            </h1>
            <div className="mt-4 grid gap-4">
              <Card className="p-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent">
                    <Check className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-ink">
                      All set, {name.trim().split(" ")[0]}
                    </p>
                    <p className="truncate text-[12px] text-ink-faint">
                      {role === "lecturer"
                        ? `${title} (${name.trim()}) · teaching ${picked.length} courses`
                        : `${level} · Marine Engineering · ${picked.length} courses`}
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-[10px] border border-line bg-sunken p-4 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
                    Demo access code
                  </p>
                  {accessCode ? (
                    <>
                      <p className="mt-1.5 font-mono text-[26px] font-bold tracking-[0.14em] text-ink">
                        {accessCode}
                      </p>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="mt-2.5"
                        onClick={() => {
                          void navigator.clipboard
                            ?.writeText(accessCode)
                            .then(() => toast.success("Access code copied"))
                            .catch(() => toast.error("Couldn't copy — write it down instead"));
                        }}
                      >
                        <Copy className="size-3.5" /> Copy code
                      </Button>
                    </>
                  ) : (
                    <div className="mx-auto mt-3 h-8 w-40 animate-pulse rounded-md bg-line" />
                  )}
                </div>

                <p className="mt-3 text-[12px] leading-relaxed text-ink-faint">
                  Write it down or screenshot it. On this device, entering that code on the{" "}
                  <span className="font-medium text-ink-soft">login page</span> brings back your
                  space — like a real account, stored locally in your browser.
                </p>
              </Card>
              {error ? <p className="text-[12px] font-medium text-danger">{error}</p> : null}
            </div>
          </>
        ) : null}

        {/* ---------------- Navigation ---------------- */}
        {roleChosen ? (
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button variant="secondary" onClick={back} className={cn("w-full", stepIndex === 1 && "hidden sm:flex")}>
              <ArrowLeft className="size-4" /> Back
            </Button>
            {stepIndex < 3 ? (
              <Button onClick={next} disabled={!fieldsOK} className="w-full sm:w-auto">
                Continue <ArrowRight className="size-4" />
              </Button>
            ) : (
              <Button onClick={finish} disabled={!accessCode} className="w-full sm:w-auto">
                <Sparkles className="size-4" /> Enter my space
              </Button>
            )}
          </div>
        ) : null}

        <EmptyState
          className="mt-10 border-0"
          title="Also available after setup"
          description="Sample students, lecturers and the HOD stay one click away in the profile menu — switch freely."
          icon={Users}
        />
      </div>
    </main>
  );
}
