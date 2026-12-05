"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Building2, MessagesSquare, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import { PERSONA_META } from "@/lib/nav";
import { Avatar, Badge, Button, Card } from "@/components/ui/core";
import { Wordmark } from "@/components/layout/wordmark";
import type { Persona } from "@/lib/seed";

const PILLARS = [
  {
    icon: BookOpen,
    title: "Courses that stay organised",
    body: "Materials, announcements, discussion and assignments for every course in one workspace.",
  },
  {
    icon: MessagesSquare,
    title: "Questions that get answered",
    body: "Students find answers before asking, and lecturers only handle what genuinely needs them.",
  },
  {
    icon: Users,
    title: "Lecturers in control",
    body: "Attendance, assignments, polls and meeting requests — managed from a single dashboard.",
  },
  {
    icon: Building2,
    title: "Departments in the loop",
    body: "HODs see courses, lecturers and activity, and publish announcements that actually reach students.",
  },
] as const;

export default function LandingPage() {
  const router = useRouter();
  const { setPersona, person, state, skipOnboarding } = useAgora();

  // A saved identity can be either the student profile or the lecturer
  // profile. Prefer whichever one was active last, then fall back to whichever
  // exists. The landing page must recognise both or a new lecturer is sent
  // back through setup after creating their space.
  const myPersona =
    state.persona === "myself_lecturer" && state.customLecturer
      ? "myself_lecturer"
      : state.customProfile
        ? "myself"
        : state.customLecturer
          ? "myself_lecturer"
          : null;
  const myProfile =
    myPersona === "myself_lecturer" ? state.customLecturer : state.customProfile;

  const continueAsMe = () => {
    if (!myPersona) {
      router.push("/onboarding");
      return;
    }
    setPersona(myPersona);
    toast(`Welcome back, ${myProfile?.name.split(" ")[0] ?? "there"}`, {
      description:
        myPersona === "myself_lecturer"
          ? "Your saved lecturer space on this device"
          : "Your saved student space on this device",
    });
    router.push("/dashboard");
  };

  const enterAs = (p: Persona) => {
    setPersona(p);
    skipOnboarding();
    toast(`Viewing Agora as ${PERSONA_META[p].label}`, {
      description: "Sample data · University of Maritime Studies (fictional)",
    });
    router.push("/dashboard");
  };

  const personas = (Object.keys(PERSONA_META) as Persona[]).filter(
    (p) => p !== "myself" && p !== "myself_lecturer",
  );

  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-3xl">
        <div className="flex items-center justify-between">
          <Wordmark link={false} />
          <Badge variant="warn">Interactive demo · v0.1</Badge>
        </div>

        {/* Hero */}
        <section className="mt-12 sm:mt-16">
          <h1 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-4xl">
            One organised place for your
            <br className="hidden sm:block" /> academic life.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-soft">
            Agora brings courses, materials, questions, assignments and department announcements
            together — so everyone in a university can finally stop living inside group chats.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-faint">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-success" />
              No sign-up needed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-success" />
              Runs in your browser
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-success" />
              Fictional sample data
            </span>
          </div>
        </section>

        {/* Role picker */}
        <section className="mt-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
            Start with your own space
          </p>

          {/* Custom identity entry — the "from scratch" path */}
          <Card
            interactive
            onClick={continueAsMe}
            className="group mt-3 border-accent-border bg-accent-soft/50 p-4"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") continueAsMe();
            }}
            aria-label={
              myProfile ? `Continue as ${myProfile.name}` : "Set up your own space"
            }
          >
            <div className="flex items-start gap-3">
              {myProfile ? (
                <Avatar
                  name={myProfile.name}
                  id={myPersona === "myself_lecturer" ? "lec_me" : "stu_me"}
                  size={38}
                />
              ) : (
                <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-accent text-white">
                  <Sparkles className="size-4.5" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13.5px] font-semibold text-ink">
                    {myProfile ? myProfile.name : "Your name, courses and timetable"}
                  </p>
                  <ArrowRight className="size-4 shrink-0 text-line-strong transition-colors group-hover:text-accent" />
                </div>
                <p className="text-[12px] font-medium text-accent">
                  {myProfile ? "Continue as me · one tap" : "Map my own student space"}
                </p>
                <p className="mt-1 truncate text-[12px] text-ink-faint">
                  {myProfile
                    ? "Saved on this device — your details resume where you left off"
                    : "Type your details once, get courses, timetable and an AI study companion"}
                </p>
              </div>
            </div>
          </Card>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-faint">
            <Link
              href="/login"
              className="font-medium text-accent hover:underline"
            >
              Have an access code? Sign back in — student or lecturer →
            </Link>
          </div>

          <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
            …or step into a sample role
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {personas.map((p) => {
              const meta = PERSONA_META[p];
              const me = person(meta.personId);
              return (
                <Card
                  key={p}
                  interactive
                  onClick={() => enterAs(p)}
                  className="group p-4"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") enterAs(p);
                  }}
                  aria-label={`Enter demo as ${meta.label}`}
                >
                  <div className="flex items-start gap-3">
                    <Avatar name={me?.name ?? "A"} id={meta.personId} size={38} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13.5px] font-semibold text-ink">{me?.name}</p>
                        <ArrowRight className="size-4 shrink-0 text-line-strong transition-colors group-hover:text-accent" />
                      </div>
                      <p className="text-[12px] font-medium text-accent">{meta.label}</p>
                      <p className="mt-1 truncate text-[12px] text-ink-faint">{meta.blurb}</p>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
          <p className="mt-2.5 text-[12px] text-ink-faint">
            You can switch roles anytime from the profile menu.
          </p>
        </section>

        {/* What the demo proves */}
        <section className="mt-14">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
            What this demo demonstrates
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PILLARS.map((pillar) => (
              <Card key={pillar.title} className="p-4">
                <pillar.icon className="size-4 text-accent" />
                <p className="mt-2.5 text-[13.5px] font-semibold text-ink">{pillar.title}</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-ink-faint">{pillar.body}</p>
              </Card>
            ))}
          </div>
        </section>

        <section className="mt-12 rounded-3xl border border-line bg-surface p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" />
            <div>
              <p className="text-[13.5px] font-semibold text-ink">A wider ecosystem is coming</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink-faint">
                Marketplace · Airtime &amp; data · Student housing · Campus news · E-library ·
                School portal integration. Inside the demo, these are marked{" "}
                <Badge variant="outline" className="mx-0.5 align-middle">Coming soon</Badge>{" "}
                and never pretend to be live services.
              </p>
            </div>
          </div>
        </section>

        <div className="mt-10">
          {myProfile ? (
            <Button size="lg" onClick={continueAsMe}>
              Continue to my space <ArrowRight className="size-4" />
            </Button>
          ) : (
            // A real link, not a JS-only button: setup still works if the
            // client bundle is stale or hydration fails on a deployed build.
            <Link
              href="/onboarding"
              className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-accent px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
            >
              Set up my own space <ArrowRight className="size-4" />
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
