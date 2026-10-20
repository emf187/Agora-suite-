"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Check, Copy, GraduationCap, Sparkles, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import { Badge, Button, Card, EmptyState, Input, Label, Select } from "@/components/ui/core";
import { Wordmark } from "@/components/layout/wordmark";
import { generateAccessCode } from "@/lib/profiles";
import * as seed from "@/lib/seed";
import type { Course } from "@/lib/types";
import { cn } from "@/lib/utils";

const LEVELS = ["100 Level", "200 Level", "300 Level", "400 Level", "500 Level"];

const STEP_META = [
  { title: "You", body: "How classmates and lecturers will see you." },
  { title: "Your studies", body: "Department, level and the courses you take." },
  { title: "Access code", body: "Sign back in with it on this device later." },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const { state, completeOnboarding, skipOnboarding, person } = useAgora();

  const existing = state.customProfile;
  const meId = seed.PERSONAS.myself;
  const existingCourseIds = state.extraEnrollments
    .filter((e) => e.studentId === meId)
    .map((e) => e.courseId);

  const [step, setStep] = useState(0);
  const [name, setName] = useState(existing?.name ?? "");
  const [matric, setMatric] = useState(existing?.matric ?? "");
  const [level, setLevel] = useState(existing?.level ?? "200 Level");
  const [picked, setPicked] = useState<string[]>(
    existing ? existingCourseIds : ["mee203"],
  );
  const [error, setError] = useState("");

  // Access codes contain randomness — Next 16 forbids that during prerender,
  // so the code is generated on the client once the visitor reaches step 3.
  const [generated, setGenerated] = useState("");
  const accessCode = existing && state.accessCode ? state.accessCode : generated;

  React.useEffect(() => {
    if (step === 2 && !accessCode) {
      const t = setTimeout(() => setGenerated(generateAccessCode()), 0);
      return () => clearTimeout(t);
    }
  }, [step, accessCode]);

  const catalog = seed.courses as unknown as Course[];
  const lecturerName = (c: Course) => person(c.lecturerId)?.name ?? "Staff";

  const nameLooksGood = name.trim().length >= 2;
  const canContinue = step === 0 ? nameLooksGood : true;

  const toggleCourse = (id: string) => {
    setError("");
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const next = () => {
    if (step === 0 && !nameLooksGood) {
      setError("Add the name you'd go by in class — at least 2 characters.");
      return;
    }
    setError("");
    setStep((s) => Math.min(s + 1, 2));
  };

  const back = () => {
    setError("");
    setStep((s) => Math.max(s - 1, 0));
  };

  const finish = () => {
    if (picked.length === 0) {
      setError("Pick at least one course — you can add or drop later in Join course.");
      return;
    }
    completeOnboarding(
      {
        name: name.trim(),
        matric: matric.trim(),
        level,
        deptId: "mee",
        courseIds: picked,
      },
      accessCode,
    );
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

  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-lg">
        <div className="flex items-center justify-between gap-3">
          <Wordmark link={false} />
          <Badge variant="warn">Interactive demo</Badge>
        </div>

        {/* Progress */}
        <div className="mt-8">
          <div className="flex items-center gap-2">
            {STEP_META.map((s, i) => (
              <div
                key={s.title}
                className={cn(
                  "flex h-1.5 flex-1 rounded-full transition-colors",
                  i <= step ? "bg-accent" : "bg-line",
                )}
                aria-label={`Step ${i + 1}: ${s.title}`}
              />
            ))}
          </div>
          <p className="mt-2 text-[11.5px] text-ink-faint">
            Step {step + 1} of 3 — {STEP_META[step].title}
          </p>
        </div>

        <h1 className="mt-6 text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[28px]">
          {step === 0 && "Set up your own space"}
          {step === 1 && "What are you taking?"}
          {step === 2 && "Your access code"}
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
          {STEP_META[step].body}
        </p>

        {/* ---------------- Step 1: identity ---------------- */}
        {step === 0 ? (
          <Card className="mt-5 p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent">
                <UserRound className="size-4" />
              </span>
              <p className="text-[13.5px] font-semibold text-ink">Your details</p>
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
                  placeholder="e.g. Ifeanyi Okafor"
                  className="mt-1.5"
                  autoComplete="name"
                />
              </div>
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
              <p className="text-[11.5px] leading-relaxed text-ink-faint">
                Everything you enter stays in this browser only — the demo has no server and never
                uploads your details.
              </p>
            </div>
          </Card>
        ) : null}

        {/* ---------------- Step 2: studies ---------------- */}
        {step === 1 ? (
          <div className="mt-5 grid gap-4">
            <Card className="p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="ob-dept">Department</Label>
                  <Select id="ob-dept" value="mee" disabled className="mt-1.5">
                    <option value="mee">Marine Engineering</option>
                  </Select>
                  <p className="mt-1 text-[11px] text-ink-faint">
                    The demo course pool is Marine Engineering.
                  </p>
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
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent">
                    <BookOpen className="size-4" />
                  </span>
                  <p className="text-[13.5px] font-semibold text-ink">
                    Courses this session ({picked.length})
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => setPicked(catalog.map((c) => c.id))}>
                    Select all
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setPicked([])}>
                    Clear
                  </Button>
                </div>
              </div>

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
                          on ? "border-accent bg-accent text-ivory" : "border-line-strong bg-surface",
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
                      <GraduationCap className={cn("size-4 shrink-0", on ? "text-accent" : "text-line-strong")} />
                    </button>
                  );
                })}
              </div>

              {error ? <p className="mt-2 text-[12px] font-medium text-danger">{error}</p> : null}
            </Card>
          </div>
        ) : null}

        {/* ---------------- Step 3: access code ---------------- */}
        {step === 2 ? (
          <div className="mt-5 grid gap-4">
            <Card className="p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent">
                  <Check className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-ink">All set, {name.trim().split(" ")[0]}</p>
                  <p className="truncate text-[12px] text-ink-faint">
                    {level} · Marine Engineering · {picked.length} courses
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
                courses, timetable and files — like a real account, stored locally in your browser.
              </p>
            </Card>

            {error ? <p className="text-[12px] font-medium text-danger">{error}</p> : null}
          </div>
        ) : null}

        {/* ---------------- Navigation ---------------- */}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            {step > 0 ? (
              <Button variant="secondary" onClick={back} className="w-full sm:w-auto">
                <ArrowLeft className="size-4" /> Back
              </Button>
            ) : (
              <Button variant="ghost" onClick={skip} className="w-full sm:w-auto">
                Explore sample students
              </Button>
            )}
          </div>
          {step < 2 ? (
            <Button onClick={next} disabled={!canContinue} className="w-full sm:w-auto">
              Continue <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button onClick={finish} disabled={!accessCode} className="w-full sm:w-auto">
              <Sparkles className="size-4" /> Enter my space
            </Button>
          )}
        </div>

        <EmptyState
          className="mt-10 border-0"
          title="Also available after setup"
          description="Sample students (Student, Course Rep, Lecturer, HOD) stay one click away in the profile menu — switch freely."
          icon={Users}
        />
      </div>
    </main>
  );
}
