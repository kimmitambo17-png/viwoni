"use client";
import Crud from "@/components/Crud";
export default function Health() {
  return (<div className="route-stack route-stagger">
    <div className="card liquid-sheen mt-4 border-amber-500">Viwoni does not diagnose. For chest pain, trouble breathing, fainting, heavy bleeding or sudden weakness or confusion, get emergency care now: call <a className="underline" href="tel:999">999</a> or <a className="underline" href="tel:112">112</a>, or go to the nearest hospital.</div>
    <Crud title="Measurements" table="measurements" order="date" fields={[["date", "date"], ["age", "number"], ["height", "number"], ["weight", "number"]]} />
    <Crud title="Hydration, sleep and vitals" table="health_logs" order="date" fields={[["date", "date"], ["kind", ["water (L)", "sleep (hours)", "other"]], ["value", "text"]]} />
    <Crud title="Health issues" table="health_issues" order="date" fields={[["date", "date"], ["time?", "time"], ["issue", "text"]]} />
    <Crud title="Care contacts (add the JKUAT Medical Center number)" table="contacts" order="name" fields={[["name", "text"], ["phone", "tel"], ["note?", "text"]]} />
  </div>);
}
