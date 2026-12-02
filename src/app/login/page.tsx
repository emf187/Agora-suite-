"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, GraduationCap, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import { Badge, Button, Card, Input, Label } from "@/components/ui/core";
import { cn } from "@/lib/utils";

type AccountType = "undergraduate" | "postgraduate" | "phd" | "lecturer";

const TYPES: { id: AccountType; title: string; blurb: string; icon: React.ComponentType<{ className?: string }> }[] = [
  {
    id: "undergraduate",
    title: "Undergraduate",
    blurb: "Matric number · Faculty · Department · Level · Programme",
    icon: GraduationCap,
  },
  {
    id: "postgraduate",
    title: "Postgraduate",
    blurb: "Matric number · Faculty · Department · Programme · Mode",
    icon: GraduationCap,
  },
  {
    id: "phd",
    title: "PhD",
    blurb: "Matric number · Faculty · Department · Research area · Supervisor",
    icon: UserRound,
  },
  {
    id: "lecturer",
    title: "Lecturer",
    blurb: "Staff ID · Courses · Office Suite",
    icon: UserRound,
  },
];

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export default function LoginPage() {
  const router = useRouter();
  const { setPersona, skipOnboarding } = useAgora();

  const [step, setStep] = useState<"choose" | "credentials">("choose");
  const [accountType, setAccountType] = useState<AccountType>("undergraduate");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const label = TYPES.find((t) => t.id === accountType)!.title;
  const isLecturer = accountType === "lecturer";

  const enterDemo = async (why?: string) => {
    // Demo fallback: drop the user into the matching sample workspace.
    setPersona(isLecturer ? "myself_lecturer" : "myself");
    skipOnboarding();
    toast.success(`Signed in as ${label}`, {
      description: why ?? "Demo session · use the profile menu to switch roles",
    });
    router.replace("/dashboard");
  };

  const handleLogin = async () => {
    if (!loginId.trim() || !password.trim()) {
      toast.error("Enter both your ID and password");
      return;
    }
    setBusy(true);

    // Try the FastAPI backend first (student types share /student/login).
    const endpoint = isLecturer ? "/api/v1/auth/lecturer/login" : "/api/v1/auth/student/login";
    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          login_id: loginId.trim(),
          password,
          account_type: accountType,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        try {
          localStorage.setItem("agora_access_token", data.access_token ?? "");
          localStorage.setItem("agora_refresh_token", data.refresh_token ?? "");
          localStorage.setItem("agora_account_type", accountType);
        } catch {
          /* storage may be unavailable */
        }
        await enterDemo("Connected to the Agora API");
        return;
      }

      const data = await res.json().catch(() => ({}));
      // 401/403 from a live API are real errors.
      if (res.status === 401 || res.status === 403) {
        toast.error(data.detail || "Invalid credentials for this account type");
        setBusy(false);
        return;
      }
      // Any other status → fall through to demo.
      await enterDemo("API unavailable — using the offline demo session");
    } catch {
      // No backend running → demo session so the browser flow still works.
      await enterDemo("Offline demo session");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-8 sm:py-14">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between gap-3">
          <Badge variant="warn">Agora login</Badge>
          <Link href="/" className="text-[12px] font-medium text-ink-soft hover:text-accent">
            Home
          </Link>
        </div>

        {step === "choose" ? (
          <>
            <h1 className="mt-10 text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
              Choose your account type
            </h1>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
              Pick the one that describes you. You can switch types after logout.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-2.5">
              {TYPES.map((t) => {
                const active = accountType === t.id;
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setAccountType(t.id)}
                    aria-pressed={active}
                    className={cn(
                      "flex items-start gap-3 rounded-3xl border p-3.5 text-left transition-colors",
                      active
                        ? "border-accent bg-accent-soft/60"
                        : "border-line bg-surface hover:bg-sunken",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-md",
                        active ? "bg-accent text-white" : "bg-accent-soft text-accent",
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold text-ink">{t.title}</span>
                      <span className="mt-0.5 block text-[11.5px] leading-snug text-ink-faint">
                        {t.blurb}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <Button className="mt-5 w-full" onClick={() => setStep("credentials")}>
              Continue as {label}
            </Button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setStep("choose")}
              className="mt-10 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink-soft hover:text-accent"
            >
              <ArrowLeft className="size-3.5" /> Change account type
            </button>
            <h1 className="mt-3 text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
              {label} sign-in
            </h1>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
              Enter your {isLecturer ? "staff ID" : "matric number"} and password.
            </p>

            <Card className="mt-5 p-5">
              <div>
                <Label htmlFor="login-id">{isLecturer ? "Staff ID" : "Matric number"}</Label>
                <Input
                  id="login-id"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder={isLecturer ? "STF-CS-001" : "CSC/2023/001"}
                  className="mt-1.5 w-full"
                  autoComplete="username"
                  spellCheck={false}
                />
              </div>
              <div className="mt-4">
                <Label htmlFor="login-password">Password</Label>
                <Input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full"
                  autoComplete="current-password"
                />
              </div>

              <Button className="mt-4 w-full" onClick={handleLogin} disabled={busy}>
                {busy ? "Signing in…" : "Sign in"}
              </Button>

              <div className="mt-3 rounded-xl bg-sunken px-3 py-2 text-[11px] leading-relaxed text-ink-faint">
                Demo accounts · password <span className="font-mono text-ink-soft">AgoraDemo123!</span>
                <br />
                Lecturer <span className="font-mono text-ink-soft">STF-CS-001</span> · Student{" "}
                <span className="font-mono text-ink-soft">CSC/2023/001</span>
              </div>
            </Card>

            <p className="mt-3 text-[11px] text-ink-soft">
              Account type is remembered on this device. Wrong-type IDs are rejected by the API.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
