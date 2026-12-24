"use client";
import Crud from "@/components/Crud";
export default function Daily() {
  return <div className="route-stack route-stagger"><Crud title="Events, reminders and study blocks" table="tasks" order="date" fields={[["title", "text"], ["kind", ["task", "event", "reminder", "study"]], ["date", "date"], ["time?", "time"], ["done", ["no", "yes"]]]} /></div>;
}
