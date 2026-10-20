"use client";

import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import { SectionStub } from "@/components/dashboard/section-stub";

export default function Page() {
  const { role, viewer } = useAgora();
  return (
    <Ready>
      <SectionStub role={role} name={viewer.name} title={"announcements"} />
    </Ready>
  );
}
