import {
  BookOpen,
  CalendarDays,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  FileText,
  HelpCircle,
  Inbox,
  LayoutDashboard,
  LibraryBig,
  MapPin,
  Megaphone,
  Network,
  School,
  Sparkles,
  UserRound,
  Users,
  Building2,
} from "lucide-react";
import type { Persona } from "./seed";

export interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** badge key for unread counts etc. */
  badge?: "notifications";
}

export const NAV_CONFIG: Record<Persona, NavItem[]> = {
  student: [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/courses", label: "My Courses", icon: BookOpen },
    { href: "/locator", label: "Live attendance", icon: MapPin },
    { href: "/timetable", label: "Timetable", icon: CalendarDays },
    { href: "/library", label: "My Library", icon: LibraryBig },
    { href: "/projects", label: "Projects", icon: Network },
    { href: "/planner", label: "Study Planner", icon: CalendarClock },
    { href: "/messages", label: "Messages", icon: Inbox },
    { href: "/profile", label: "Profile", icon: UserRound },
    { href: "/explore", label: "Explore Agora", icon: Sparkles },
  ],
  rep: [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/courses", label: "My Courses", icon: BookOpen },
    { href: "/locator", label: "Live attendance", icon: MapPin },
    { href: "/timetable", label: "Timetable", icon: CalendarDays },
    { href: "/library", label: "My Library", icon: LibraryBig },
    { href: "/projects", label: "Projects", icon: Network },
    { href: "/planner", label: "Study Planner", icon: CalendarClock },
    { href: "/messages", label: "Messages", icon: Inbox },
    { href: "/profile", label: "Profile", icon: UserRound },
    { href: "/explore", label: "Explore Agora", icon: Sparkles },
  ],
  lecturer: [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/courses", label: "My Courses", icon: BookOpen },
    { href: "/attendance", label: "Attendance", icon: ClipboardCheck },
    { href: "/office", label: "Office Suite", icon: FileText },
    { href: "/locator", label: "Live attendance", icon: MapPin },
    { href: "/assignments", label: "Assignments", icon: ClipboardList },
    { href: "/questions", label: "Questions", icon: HelpCircle },
    { href: "/projects", label: "Projects", icon: Network },
    { href: "/meetings", label: "Meeting Requests", icon: Users },
    { href: "/messages", label: "Messages", icon: Inbox },
    { href: "/announcements", label: "Announcements", icon: Megaphone },
    { href: "/profile", label: "Profile", icon: UserRound },
  ],
  hod: [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/department", label: "Department", icon: Building2 },
    { href: "/courses", label: "Courses", icon: BookOpen },
    { href: "/lecturers", label: "Lecturers", icon: School },
    { href: "/questions", label: "Questions", icon: HelpCircle },
    { href: "/announcements", label: "Announcements", icon: Megaphone },
    { href: "/messages", label: "Messages", icon: Inbox },
    { href: "/profile", label: "Profile", icon: UserRound },
    { href: "/explore", label: "Explore Agora", icon: Sparkles },
  ],
  myself: [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/courses", label: "My Courses", icon: BookOpen },
    { href: "/locator", label: "Live attendance", icon: MapPin },
    { href: "/timetable", label: "Timetable", icon: CalendarDays },
    { href: "/library", label: "My Library", icon: LibraryBig },
    { href: "/projects", label: "Projects", icon: Network },
    { href: "/planner", label: "Study Planner", icon: CalendarClock },
    { href: "/messages", label: "Messages", icon: Inbox },
    { href: "/profile", label: "Profile", icon: UserRound },
    { href: "/explore", label: "Explore Agora", icon: Sparkles },
  ],
  myself_lecturer: [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/courses", label: "My Courses", icon: BookOpen },
    { href: "/attendance", label: "Attendance", icon: ClipboardCheck },
    { href: "/office", label: "Office Suite", icon: FileText },
    { href: "/locator", label: "Live attendance", icon: MapPin },
    { href: "/assignments", label: "Assignments", icon: ClipboardList },
    { href: "/questions", label: "Questions", icon: HelpCircle },
    { href: "/projects", label: "Projects", icon: Network },
    { href: "/meetings", label: "Meeting Requests", icon: Users },
    { href: "/messages", label: "Messages", icon: Inbox },
    { href: "/announcements", label: "Announcements", icon: Megaphone },
    { href: "/profile", label: "Profile", icon: UserRound },
  ],
};

export const PERSONA_META: Record<
  Persona,
  { label: string; personId: string; blurb: string }
> = {
  student: { label: "Student", personId: "stu_cr7", blurb: "Chidera Okafor · 200 Level" },
  rep: { label: "Course Rep", personId: "stu_dp58", blurb: "David Peters · Rep, MEE 203" },
  lecturer: { label: "Lecturer", personId: "lec_amy", blurb: "Dr. Amina Yusuf · MEE 201, MEE 203" },
  hod: { label: "Head of Dept", personId: "hod_prof", blurb: "Prof. Ngozi Eze · Dept. Chair" },
  myself: { label: "My space", personId: "stu_me", blurb: "Your own student identity" },
  myself_lecturer: {
    label: "My lecturer space",
    personId: "lec_me",
    blurb: "Your own lecturer identity",
  },
};
