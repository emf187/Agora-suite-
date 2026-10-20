import { GRADE_POINTS, type GradeLetter, type GradeRecord } from "./types";

/** Nigerian 5-point letter grade from a raw score. */
export function gradeFor(score: number): { grade: GradeLetter; point: number } {
  if (score >= 70) return { grade: "A", point: GRADE_POINTS.A };
  if (score >= 60) return { grade: "B", point: GRADE_POINTS.B };
  if (score >= 50) return { grade: "C", point: GRADE_POINTS.C };
  if (score >= 45) return { grade: "D", point: GRADE_POINTS.D };
  if (score >= 40) return { grade: "E", point: GRADE_POINTS.E };
  return { grade: "F", point: GRADE_POINTS.F };
}

/** GPA for one completed semester. */
export function gpaFor(records: GradeRecord[], semester: string): {
  gpa: number;
  credits: number;
} {
  const rows = records.filter((r) => r.semester === semester);
  const credits = rows.reduce((n, r) => n + r.credits, 0);
  if (credits === 0) return { gpa: 0, credits: 0 };
  const points = rows.reduce((n, r) => n + r.credits * GRADE_POINTS[r.grade], 0);
  return { gpa: points / credits, credits };
}

/** Cumulative GPA across all completed semesters. */
export function cgpa(records: GradeRecord[]): {
  cgpa: number;
  credits: number;
} {
  const credits = records.reduce((n, r) => n + r.credits, 0);
  if (credits === 0) return { cgpa: 0, credits: 0 };
  const points = records.reduce((n, r) => n + r.credits * GRADE_POINTS[r.grade], 0);
  return { cgpa: points / credits, credits };
}

export function fmt2(n: number): string {
  return n.toFixed(2);
}
