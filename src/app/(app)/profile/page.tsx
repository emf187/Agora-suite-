"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, GraduationCap, IdCard, RotateCcw, Trash2, UserRound, Zap } from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import * as seed from "@/lib/seed";
import * as ai from "@/lib/ai";
import {
  Avatar,
  Badge,
  Button,
  Card,
  PageHeading,
} from "@/components/ui/core";
import { AIConfigWidget } from "@/components/ai/study-assistant";
import { cgpa, fmt2 } from "@/lib/gpa";
import { clearAllFiles } from "@/lib/filestore";
import type { GradeRecord } from "@/lib/types";

export default function Page() {
  return (
    <Ready>
      <ProfileView />
    </Ready>
  );
}

function ProfileView() {
  const { viewer, persona, role, resetDemo, enrolledCoursesOf, state } = useAgora();
  const router = useRouter();
  const [config, setConfig] = useState<ai.AIConfig>(() => ({ provider: "none", apiKey: "", model: "" }));
  const [configLoaded, setConfigLoaded] = useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => {
      setConfig(ai.loadAIConfig());
      setConfigLoaded(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);


  const records: GradeRecord[] = seed.gradesSeed.filter((r) => r.studentId === viewer.id);
  const cg = cgpa(records);

  const isStudentKind = role === "student";
  const personaLabel =
    persona === "rep"
      ? "Student · Course Rep"
      : persona === "myself"
        ? "Student · my space"
        : persona === "myself_lecturer"
          ? "Lecturer · my space"
          : role === "lecturer"
            ? "Lecturer"
            : role === "hod"
              ? "Head of Department"
              : "Student";

  const handleReset = () => {
    resetDemo();
    void clearAllFiles();
    toast.success("Demo data reset — uploaded files cleared too");
  };

  const handleClearKey = () => {
    ai.clearAIConfig();
    const def = ai.defaultAIConfig();
    setConfig(def);
    toast.success(
      def.provider === "openrouter"
        ? "Your saved key was removed — the built-in demo key is active again"
        : "AI key removed — AI is offline in this build",
    );
  };

  return (
    <div>
      <PageHeading
        title="Profile"
        description="Your demo identity, academic record and AI assistant settings. Everything here is fictional demo data."
      />

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Identity */}
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-start gap-4">
            <Avatar name={viewer.name} id={viewer.id} size={56} />
            <div className="min-w-0">
              <h2 className="text-[16px] font-semibold text-ink">{viewer.name}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <Badge variant="accent">{personaLabel}</Badge>
                {isStudentKind ? <Badge variant="outline">{viewer.level}</Badge> : null}
                <Badge variant="neutral">Marine Engineering</Badge>
              </div>
              <div className="mt-3 grid gap-2 text-[12.5px] text-ink-soft">
                {isStudentKind ? (
                  <span className="inline-flex items-center gap-1.5">
                    <IdCard className="size-3.5 text-ink-faint" /> Matric no:{" "}
                    <strong className="font-medium text-ink">{viewer.matric ?? "—"}</strong>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <IdCard className="size-3.5 text-ink-faint" />{" "}
                    {viewer.title ?? "Staff"} · University of Maritime Studies
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="size-3.5 text-ink-faint" /> Session 2026/2027 · First
                  Semester
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="size-3.5 text-ink-faint" />{" "}
                  {isStudentKind
                    ? `${enrolledCoursesOf(viewer.id).length} courses offered this session`
                    : "Department of Marine Engineering"}
                </span>
              </div>
            </div>
          </div>

          <p className="mt-4 rounded-lg border border-warn-ink/20 bg-warn-soft px-3 py-2 text-[11.5px] leading-relaxed text-warn-ink">
            {persona === "myself" || persona === "myself_lecturer"
              ? `Your demo space is saved on this device under access code ${state.accessCode ?? "—"} — enter it on the login page to sign back in. Clearing browser data erases it.`
              : "Demo profile — fictional person, fictional record. Resetting the demo restores the seed data and clears anything you have added."}
          </p>
        </Card>

        {/* Demo actions */}
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-ink">Demo controls</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">
            Rolls every course, group chat, upload and setting back to the showroom state.
          </p>
          <div className="mt-3 space-y-2">
            {persona === "myself" || persona === "myself_lecturer" ? (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => router.push("/onboarding")}
              >
                <UserRound className="size-3.5" /> Update my details & courses
              </Button>
            ) : null}
            <Button variant="secondary" className="w-full" onClick={handleReset}>
              <RotateCcw className="size-3.5" /> Reset demo data
            </Button>
            <Button
              variant="ghost"
              className="w-full text-danger"
              onClick={handleClearKey}
              disabled={config.provider === "none"}
            >
              <Trash2 className="size-3.5" /> Remove saved AI key
            </Button>
          </div>
        </Card>

        {/* Academic record */}
        {isStudentKind ? (
          <Card className="p-5 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">Academic record</h2>
              <Badge variant="neutral">2025/2026 · First</Badge>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] text-ink-faint">
              <Zap className="size-3 text-accent" />
              {cg.credits > 0
                ? `CGPA ${fmt2(cg.cgpa)} across ${cg.credits} earned credits (5-point scale)`
                : "No exam records yet — CGPA appears here as results land in the demo."}
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-faint">
                    <th className="py-2 pr-3 font-semibold">Course</th>
                    <th className="py-2 pr-3 font-semibold">Units</th>
                    <th className="py-2 pr-3 font-semibold">Score</th>
                    <th className="py-2 font-semibold">Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr key={r.id} className="border-b border-line/60">
                      <td className="py-2 pr-3">
                        <span className="font-medium text-ink">{r.code}</span>
                        <span className="ml-2 text-ink-faint">{r.title}</span>
                      </td>
                      <td className="py-2 pr-3 tabular-nums text-ink-soft">{r.credits}</td>
                      <td className="py-2 pr-3 tabular-nums text-ink-soft">{r.score}</td>
                      <td className="py-2">
                        <Badge variant={r.grade === "F" ? "danger" : "success"}>{r.grade}</Badge>
                      </td>
                    </tr>
                  ))}
                  {records.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-[12px] text-ink-faint">
                        Fresh start — no grades recorded for you in this demo yet.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <Card className="p-5 lg:col-span-2">
            <h2 className="text-[15px] font-semibold text-ink">Staff record</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
              {viewer.title ? `${viewer.title} ` : ""}
              {viewer.name} — Department of Marine Engineering, University of Maritime Studies.
              Course materials, group answers and attendance sessions you create in the demo are
              listed under your staff tools.
            </p>
          </Card>
        )}

        {/* AI settings */}
        <Card className="p-5 lg:col-span-2">
          <h2 className="text-[15px] font-semibold text-ink">AI study assistant</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">
            The assistant answers through the built-in OpenRouter demo key when present, drops to
            offline mode (deterministic answers from the demo knowledge base) otherwise. Save your
            own OpenRouter or Groq key to use it instead — it stays on this device.
          </p>
          {configLoaded ? (
            <div className="mt-3">
              <AIConfigWidget
                initialConfig={config}
                onSave={(c) => {
                  ai.saveAIConfig(c);
                  setConfig(c);
                  toast.success(
                    c.provider === "none" ? "AI disconnected" : "AI settings saved on this device",
                  );
                }}
              />
            </div>
          ) : (
            <div className="mt-3 h-24 animate-pulse rounded-lg bg-sunken" />
          )}
        </Card>
      </div>
    </div>
  );
}
