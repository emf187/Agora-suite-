"use client";

import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import { StudentDashboard } from "@/components/dashboard/student-dashboard";
import { SectionStub } from "@/components/dashboard/section-stub";

export default function DashboardPage() {
  const { role, viewer } = useAgora();
  return (
    <Ready>
      {role === "student" ? (
        <StudentDashboard />
      ) : (
        <SectionStub
          role={role}
          name={viewer.name}
          note={`Lecturer and department dashboards arrive in the next build stage — the foundation, navigation and role switching you're looking at now are live.`}
        />
      )}
    </Ready>
  );
}
