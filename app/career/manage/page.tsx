"use client";
import Crud from "@/components/Crud";
export default function Manage() {
  return (<div className="route-stack route-stagger">
    <Crud title="Skills" table="skills" order="name" fields={[["name", "text"], ["progress", "number"], ["milestone?", "text"], ["coursework?", "text"]]} />
    <Crud title="Events" table="tech_events" order="starts" fields={[["name", "text"], ["starts", "date"], ["url?", "url"]]} />
    <Crud title="Takeaways (unit and career)" table="takeaways" order="created_at" fields={[["scope", ["career", "academics"]], ["ref", "text"], ["provider", ["Claude", "Gemini", "NotebookLM", "Study elsewhere", "Viwoni Quick study"]], ["body", "text"]]} />
  </div>);
}
