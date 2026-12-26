import type { ComponentType } from "react";
import type { Unit } from "@/lib/db";
import AcademicProgressWidget from "@/components/widgets/AcademicProgressWidget";
import ComingUpCalendarWidget from "@/components/widgets/ComingUpCalendarWidget";
import ViwoniPetWidget from "@/components/widgets/ViwoniPetWidget";
import FocusTimerWidget from "@/components/widgets/FocusTimerWidget";
import TodayTasksWidget from "@/components/widgets/TodayTasksWidget";
import MoneyWidget from "@/components/widgets/MoneyWidget";
import CareerHubWidget from "@/components/widgets/CareerHubWidget";
import HealthWidget from "@/components/widgets/HealthWidget";
import PhotoFrameWidget from "@/components/widgets/PhotoFrameWidget";

export type WidgetId = "academics" | "calendar" | "companion" | "focus" | "tasks" | "money" | "career" | "health" | "photo";
type WidgetProps = { units: Unit[] };
type WidgetEntry = { id: WidgetId; label: string; component: ComponentType<WidgetProps> };

export const widgetRegistry: WidgetEntry[] = [
  { id: "academics", label: "Academic progress", component: AcademicProgressWidget },
  { id: "calendar", label: "Coming up", component: ComingUpCalendarWidget },
  { id: "companion", label: "Viwoni companion", component: ViwoniPetWidget },
  { id: "focus", label: "Focus timer", component: FocusTimerWidget },
  { id: "tasks", label: "Today’s tasks", component: TodayTasksWidget },
  { id: "money", label: "Money", component: MoneyWidget },
  { id: "career", label: "Career hub", component: CareerHubWidget },
  { id: "health", label: "Health", component: HealthWidget },
  { id: "photo", label: "Photo frame", component: PhotoFrameWidget },
];
