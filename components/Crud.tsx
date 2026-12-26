"use client";
import { useState, type FormEvent } from "react";
import { db } from "@/lib/db";
import { useTable } from "@/lib/useTable";
import BentoPanel from "@/components/ui/BentoPanel";
import DataRowCard from "@/components/ui/DataRowCard";
import EmptyState from "@/components/ui/EmptyState";
import ThemedButton from "@/components/ui/ThemedButton";
import ThemedInput from "@/components/ui/ThemedInput";
import ThemedSelect from "@/components/ui/ThemedSelect";
export type Row = Record<string, string | number | null> & { id: string };
// A field is [column, type or options]. A trailing "?" on the column makes it optional.
export type Field = [string, string | string[]];
export default function Crud({ title, table, fields, order, onRows }: { title: string; table: string; fields: Field[]; order: string; onRows?: () => void }) {
  const { rows, error, run } = useTable<Row>(table, order);
  const [editing, setEditing] = useState(""), [deleting, setDeleting] = useState("");
  async function save(e: FormEvent<HTMLFormElement>, id?: string) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v === "" && /date|time|starts/.test(k) ? null : String(v)]));
    await run(id ? db.from(table).update(values).eq("id", id) : db.from(table).insert(values));
    if (id) setEditing(""); else form.reset();
    onRows?.();
  }
  const form = (row?: Row) => (
    <form onSubmit={e => save(e, row?.id)} className="flex flex-wrap items-end gap-2">
      {fields.map(([raw, type]) => {
        const name = raw.replace("?", ""), required = !raw.endsWith("?");
        return <label key={name} className="text-sm capitalize">{name}<br />
          {Array.isArray(type) ? <ThemedSelect name={name} defaultValue={row?.[name] ?? type[0]}>{type.map(o => <option key={o}>{o}</option>)}</ThemedSelect>
            : <ThemedInput name={name} type={type} step="any" required={required} defaultValue={row?.[name] ?? ""} />}
        </label>;
      })}
      <ThemedButton variant="primary">{row ? "Save" : "Add"}</ThemedButton>
      {row && <ThemedButton variant="ghost" type="button" onClick={() => setEditing("")}>Cancel</ThemedButton>}
    </form>
  );
  return (
    <BentoPanel className="route-bento-panel route-span-2" eyebrow="YOUR RECORDS" title={title}>
      {error && <p className="route-error" role="alert">{error}</p>}
      {rows.map(r => editing === r.id
        ? <DataRowCard className="crud-row" key={r.id}>{form(r)}</DataRowCard>
        : <DataRowCard className="crud-row" key={r.id}
          detail={fields.map(([f]) => r[f.replace("?", "")]).filter(v => v !== null && v !== "").join(" · ")}
          actions={<>
            <ThemedButton aria-label={`Edit ${title} record`} variant="secondary" onClick={() => setEditing(r.id)}>Edit</ThemedButton>
            <ThemedButton aria-label={`${deleting === r.id ? "Confirm delete" : "Delete"} ${title} record`} variant={deleting === r.id ? "primary" : "ghost"} onClick={async () => { if (deleting !== r.id) return setDeleting(r.id); await run(db.from(table).delete().eq("id", r.id)); onRows?.(); }}>{deleting === r.id ? "Confirm delete" : "Delete"}</ThemedButton>
          </>}
        />)}
      {!rows.length && <EmptyState title={`No ${title.toLowerCase()} yet`} description="Add a record using the form below." />}
      {form()}
    </BentoPanel>
  );
}
