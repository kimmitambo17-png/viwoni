"use client";
import { useState, type FormEvent } from "react";
import { db } from "@/lib/db";
import { useTable } from "@/lib/useTable";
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
          {Array.isArray(type) ? <select name={name} defaultValue={row?.[name] ?? type[0]}>{type.map(o => <option key={o}>{o}</option>)}</select>
            : <input name={name} type={type} step="any" required={required} defaultValue={row?.[name] ?? ""} />}
        </label>;
      })}
      <button>{row ? "Save" : "Add"}</button>
      {row && <button type="button" onClick={() => setEditing("")}>Cancel</button>}
    </form>
  );
  return (
    <section>
      <h2>{title}</h2><p className="text-red-400">{error}</p>
      {rows.map(r => <div key={r.id} className="card liquid-sheen mb-2">{editing === r.id ? form(r) : <div className="flex flex-wrap gap-2">
        <span className="mr-auto whitespace-pre-wrap">{fields.map(([f]) => r[f.replace("?", "")]).filter(v => v !== null && v !== "").join(" · ")}</span>
        <button onClick={() => setEditing(r.id)}>Edit</button>
        <button onClick={async () => { if (deleting !== r.id) return setDeleting(r.id); await run(db.from(table).delete().eq("id", r.id)); onRows?.(); }}>{deleting === r.id ? "Confirm delete" : "Delete"}</button>
      </div>}</div>)}
      {form()}
    </section>
  );
}
