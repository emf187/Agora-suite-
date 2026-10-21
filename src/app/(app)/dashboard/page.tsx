"use client";

import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import { StudentDashboard } from "@/components/dashboard/student-dashboard";
import { LecturerDashboard } from "@/components/dashboard/lecturer-dashboard";
import { HodDashboard } from "@/components/dashboard/hod-dashboard";

export default function DashboardPage() {
  const { persona } = useAgora();
  return (
    <Ready>
      {persona === "student" || persona === "rep" || persona === "myself" ? (
        <StudentDashboard />
      ) : persona === "lecturer" || persona === "myself_lecturer" ? (
        <LecturerDashboard />
      ) : (
        <HodDashboard />
      )}
    </Ready>
  );
}
