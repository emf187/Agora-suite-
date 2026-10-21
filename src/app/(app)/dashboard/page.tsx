"use client";

import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import { StudentDashboard } from "@/components/dashboard/student-dashboard";
import { LecturerDashboard } from "@/components/dashboard/lecturer-dashboard";
import { SectionStub } from "@/components/dashboard/section-stub";

export default function DashboardPage() {
  const { persona } = useAgora();
  return (
    <Ready>
      {persona === "student" || persona === "rep" || persona === "myself" ? (
        <StudentDashboard />
      ) : persona === "lecturer" || persona === "myself_lecturer" ? (
        <LecturerDashboard />
      ) : (
        <SectionStub
          role={persona === "hod" ? "hod" : "student"}
          note={`The department dashboard arrives in the next build stage — the lecturer suite is live now.`}
        />
      )}
    </Ready>
  );
}
