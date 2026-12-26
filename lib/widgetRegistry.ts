import type { ComponentType } from "react";
import type { Unit } from "@/lib/db";
import AcademicProgressWidget from "@/components/widgets/AcademicProgressWidget";
import ComingUpCalendarWidget from "@/components/widgets/ComingUpCalendarWidget";
import ViwiPetWidget from "@/components/widgets/ViwiPetWidget";
import FocusTimerWidget from "@/components/widgets/FocusTimerWidget";
import TodayTasksWidget from "@/components/widgets/TodayTasksWidget";
import MoneyWidget from "@/components/widgets/MoneyWidget";
import CareerHubWidget from "@/components/widgets/CareerHubWidget";
import HealthWidget from "@/components/widgets/HealthWidget";
import PhotoFrameWidget from "@/components/widgets/PhotoFrameWidget";
import ClockWidget from "@/components/widgets/ClockWidget";
import DualClockWidget from "@/components/widgets/DualClockWidget";
import CountdownWidget from "@/components/widgets/CountdownWidget";
import QuickNoteWidget from "@/components/widgets/QuickNoteWidget";
import AssignmentQueueWidget from "@/components/widgets/AssignmentQueueWidget";
import QuickLinksWidget from "@/components/widgets/QuickLinksWidget";
import DailyStreakWidget from "@/components/widgets/DailyStreakWidget";
import MusicCardWidget from "@/components/widgets/MusicCardWidget";

export type WidgetId =
  | "academics" | "calendar" | "companion" | "focus" | "tasks" | "money" | "career" | "health" | "photo"
  | "clock" | "dual-clock" | "countdown" | "quick-note" | "assignments" | "quick-links" | "streak" | "music";
export type WidgetSize = "1x1" | "2x1" | "2x2" | "full";
type WidgetProps = { units: Unit[] };
type WidgetCategory = "Time & Focus" | "Productivity & JKUAT" | "Media, Health & Dev";
type WidgetEntry = {
  id: WidgetId;
  label: string;
  description: string;
  category: WidgetCategory;
  defaultSize: WidgetSize;
  component: ComponentType<WidgetProps>;
};

export const DEFAULT_WIDGETS: WidgetId[] = ["academics", "calendar", "companion", "focus", "tasks", "money", "career", "health"];

export const widgetRegistry: WidgetEntry[] = [
  { id: "academics", label: "Academic progress", description: "Track your current JKUAT units and course progress.", category: "Productivity & JKUAT", defaultSize: "2x1", component: AcademicProgressWidget },
  { id: "calendar", label: "Coming up", description: "See your compact calendar and add events for any date.", category: "Productivity & JKUAT", defaultSize: "2x1", component: ComingUpCalendarWidget },
  { id: "companion", label: "Viwoni companion", description: "A reactive companion with moods, forms and focus awareness.", category: "Media, Health & Dev", defaultSize: "2x1", component: ViwiPetWidget },
  { id: "focus", label: "Focus timer", description: "Run a customizable focus session and sync Viwoni's mood.", category: "Time & Focus", defaultSize: "2x1", component: FocusTimerWidget },
  { id: "tasks", label: "Today’s tasks", description: "Capture tasks, choose categories and mark progress.", category: "Productivity & JKUAT", defaultSize: "2x1", component: TodayTasksWidget },
  { id: "money", label: "Money", description: "Review monthly spending against your saved budget.", category: "Media, Health & Dev", defaultSize: "1x1", component: MoneyWidget },
  { id: "career", label: "Career hub", description: "Your skills and recent public GitHub push activity.", category: "Productivity & JKUAT", defaultSize: "2x1", component: CareerHubWidget },
  { id: "health", label: "Health", description: "Track hydration and open your sleep tracker.", category: "Media, Health & Dev", defaultSize: "2x1", component: HealthWidget },
  { id: "photo", label: "Photo frame", description: "Pin a favorite image and choose a monochrome treatment.", category: "Media, Health & Dev", defaultSize: "1x1", component: PhotoFrameWidget },
  { id: "clock", label: "EAT clock", description: "Read a live glyph clock for Nairobi time.", category: "Time & Focus", defaultSize: "1x1", component: ClockWidget },
  { id: "dual-clock", label: "Dual clock", description: "Compare Nairobi time with another timezone.", category: "Time & Focus", defaultSize: "1x1", component: DualClockWidget },
  { id: "countdown", label: "Countdown", description: "Count down to an exam, deadline or milestone.", category: "Time & Focus", defaultSize: "1x1", component: CountdownWidget },
  { id: "quick-note", label: "Quick note", description: "Keep an autosaved scratchpad across your dashboard.", category: "Productivity & JKUAT", defaultSize: "2x1", component: QuickNoteWidget },
  { id: "assignments", label: "Assignment queue", description: "View upcoming assessment deadlines across your units.", category: "Productivity & JKUAT", defaultSize: "2x1", component: AssignmentQueueWidget },
  { id: "quick-links", label: "Quick links", description: "Keep your frequent school and developer links close.", category: "Productivity & JKUAT", defaultSize: "1x1", component: QuickLinksWidget },
  { id: "streak", label: "Daily streak", description: "Build a small daily habit and track your streak.", category: "Media, Health & Dev", defaultSize: "1x1", component: DailyStreakWidget },
  { id: "music", label: "Music card", description: "Quick-launch your favorite music service.", category: "Media, Health & Dev", defaultSize: "1x1", component: MusicCardWidget },
];
