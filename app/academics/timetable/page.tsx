import TimetableWorkspace from "@/components/TimetableWorkspace";
import BentoPanel from "@/components/ui/BentoPanel";

export default function TimetablePage() {
  return (
    <div className="route-bento-grid route-stagger timetable-page">
      <BentoPanel className="route-span-full" eyebrow="ACADEMICS · YOUR WEEK" title="Semester timetable">
        <p className="route-caption">Keep your class schedule in sync, confirm tomorrow’s lessons, and choose when Viwoni should remind you.</p>
      </BentoPanel>
      <TimetableWorkspace />
    </div>
  );
}
