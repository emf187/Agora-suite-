"use client";

import React, { Suspense } from "react";
import { Radio, Smartphone } from "lucide-react";
import { Ready } from "@/components/ready";
import { Badge, Card, PageHeading } from "@/components/ui/core";
import { useAgora } from "@/lib/store";
import { LecturerConsole } from "@/components/classpulse/lecturer-console";
import { StudentConsole } from "@/components/classpulse/student-console";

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
        title="ClassPulse"
        description="Live class presence: a fixed session check-in code, GPS and motion evidence, a peer-to-peer roster, and a tamper-evident log. The native app will add BLE ranging, background alerts, and device attestation."
        actions={
          <Badge variant="accent">
            <Radio className="size-3" /> PWA live
          </Badge>
        }
      />

      <Suspense
        fallback={
          <Card className="p-5 text-[12.5px] text-ink-faint">
            Loading ClassPulse…
          </Card>
        }
      >
        {isLecturer ? <LecturerConsole /> : <StudentConsole />}
      </Suspense>

      <Card className="mt-5 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Smartphone className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-ink">
              What this browser can verify
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge variant="success">fixed session check-in code</Badge>
              <Badge variant="success">GPS geofence + accuracy</Badge>
              <Badge variant="success">motion evidence</Badge>
              <Badge variant="success">device / matric reuse flags</Badge>
              <Badge variant="success">SHA-256 hash chain</Badge>
            </div>
            <p className="mt-2 max-w-3xl text-[11.5px] leading-relaxed text-ink-faint">
              A browser cannot stop a deliberate phone handoff or a rooted
              device, and background notifications need the native app. Keep
              the host page open while a session is live. In the PWA, two tabs
              in the same browser always work through BroadcastChannel; other
              devices use WebRTC.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
