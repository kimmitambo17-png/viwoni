"use client";

import Link from "next/link";
import Crud from "@/components/Crud";
import FocusTimerWidget from "@/components/widgets/FocusTimerWidget";
import TodayTasksWidget from "@/components/widgets/TodayTasksWidget";
import BentoPanel from "@/components/ui/BentoPanel";
import { TomorrowClassesCard } from "@/components/TimetableWorkspace";

export default function Daily() {
  return (
    <div className="route-bento-grid route-stagger">
      <BentoPanel className="route-span-full daily-intro" eyebrow="DAILY COMMAND CENTER" title="Make today count"
        actions={<Link className="panel-action-link" href="/#today-tasks">Dashboard tasks →</Link>}>
        <p className="route-caption">Capture the next step, protect a little focus time, and check in with your day.</p>
      </BentoPanel>
      <TomorrowClassesCard compact />
      <TodayTasksWidget />
      <FocusTimerWidget />
      <BentoPanel className="route-span-full" eyebrow="YOUR SCHEDULE" title="Daily log, reminders & study blocks">
        <Crud title="Events, reminders and study blocks" table="tasks" order="date" fields={[["title", "text"], ["kind", ["task", "event", "reminder", "study"]], ["date", "date"], ["time?", "time"], ["done", ["no", "yes"]]]} />
      </BentoPanel>
    </div>
  );
}
