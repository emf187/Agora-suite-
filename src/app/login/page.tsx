"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, LogIn, RotateCcw, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import { Badge, Button, Card, Input, Label } from "@/components/ui/core";
import { Wordmark } from "@/components/layout/wordmark";
import { listProfiles, normalizeCode, type ProfileMeta } from "@/lib/profiles";

export default function LoginPage() {
  const router = useRouter();
  const { signInWithCode, skipOnboarding, state } = useAgora();

  const [code, setCode] = useState("");
  const [saved, setSaved] = useState<ProfileMeta[]>([]);
  const [busy, setBusy] = useState<string>("");
  const [notFound, setNotFound] = useState(false);

  // localStorage is browser-only — read it once after mount (deferred for prerender safety).
  useEffect(() => {
    const t = setTimeout(() => setSaved(listProfiles()), 0);
    return () => clearTimeout(t);
  }, []);

  const enter = useCallback(
    (rawCode: string) => {
      const target = normalizeCode(rawCode);
      if (target.length < 8) {
        setNotFound(true);
        return;
      }
      setBusy(target);
      setNotFound(false);
      const result = signInWithCode(target);
      if (result === "ok") {
        toast.success("Welcome back", {
          description: "Your courses, timetable and files were restored on this device.",
        });
        router.replace("/dashboard");
      } else {
        toast.error(`No saved space for “${target}” on this device`);
        setBusy("");
      }
    },
    [signInWithCode, router],
  );

  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-8 sm:py-14">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between gap-3">
          <Wordmark link={false} />
          <Badge variant="warn">Interactive demo</Badge>
        </div>

        <h1 className="mt-10 text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
          Sign back in
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
          Enter your access code to bring your courses, timetable and files back to life on this
          device.
        </p>

        <Card className="mt-5 p-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              enter(code);
            }}
          >
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent">
                <KeyRound className="size-4" />
              </span>
              <p className="text-[13.5px] font-semibold text-ink">Access code</p>
            </div>
            <div className="mt-4">
              <Label htmlFor="login-code">Your code</Label>
              <Input
                id="login-code"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                className="mt-1.5 text-center font-mono text-[17px] font-semibold uppercase tracking-[0.18em]"
                placeholder="XXXX-XXXX"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setNotFound(false);
                }}
              />
              {notFound ? (
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-danger">
                  Codes look like K7M3-9QTP and only exist on the device where the space was created.
                </p>
              ) : null}
            </div>
            <Button
              type="submit"
              className="mt-4 w-full"
              disabled={busy.length > 0 || normalizeCode(code).length < 8}
            >
              <LogIn className="size-4" />
              {busy ? "Restoring your space…" : "Continue to my space"}
            </Button>
          </form>
        </Card>

        {/* Saved profiles */}
        {saved.length > 0 ? (
          <Card className="mt-4 p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent">
                <UserRound className="size-4" />
              </span>
              <p className="text-[13.5px] font-semibold text-ink">Saved on this device</p>
            </div>
            <div className="mt-3 grid gap-2">
              {saved.map((p) => (
                <div
                  key={p.code}
                  className="flex items-center justify-between gap-3 rounded-[10px] border border-line bg-sunken/60 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-ink">{p.name}</p>
                    <p className="mt-0.5 truncate text-[11.5px] text-ink-faint">
                      {(p.matric || p.code) + (p.level ? ` · ${p.level}` : "")}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setCode(p.code);
                      enter(p.code);
                    }}
                    disabled={busy.length > 0}
                  >
                    <RotateCcw className="size-3.5" /> Restore
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        ) : null}

        {/* Alternatives */}
        <Card className="mt-4 p-5">
          <p className="text-[13.5px] font-semibold text-ink">New here?</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink-faint">
            Set up your space once — pick your courses, get an access code, and everything is saved
            automatically on this device.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Button className="w-full" onClick={() => router.push("/onboarding?role=student")}>
              I&apos;m a student <ArrowRight className="size-4" />
            </Button>
            <Button className="w-full" onClick={() => router.push("/onboarding?role=lecturer")}>
              I&apos;m a lecturer <ArrowRight className="size-4" />
            </Button>
          </div>
          <Button
            variant="secondary"
            className="mt-2 w-full"
            onClick={() => {
              if (!state.onboarded) skipOnboarding();
              toast("Exploring with the sample students", {
                description: "Sample data · University of Maritime Studies (fictional)",
              });
              router.push("/dashboard");
            }}
          >
            Explore sample students
          </Button>
          <Link
            href="/"
            className="mt-4 inline-block text-[12px] font-medium text-ink-soft underline decoration-line-strong underline-offset-2 hover:text-accent"
          >
            Back to demo start
          </Link>
        </Card>

        <p className="mt-6 text-center text-[11.5px] leading-relaxed text-ink-faint">
          Demo login · no server, no real accounts. A code works only in the browser that created it;
          clearing site data erases saved spaces, just like any browser app.
        </p>
      </div>
    </main>
  );
}
