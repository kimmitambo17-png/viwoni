"use client";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { db } from "@/lib/db";
import { useTable } from "@/lib/useTable";
import BentoPanel from "@/components/ui/BentoPanel";
import EmptyState from "@/components/ui/EmptyState";
import ThemedButton from "@/components/ui/ThemedButton";
import ThemedInput from "@/components/ui/ThemedInput";
import ThemedSelect from "@/components/ui/ThemedSelect";

export type Row = Record<string, string | number | null> & { id: string };
// A field is [column, type or options]. A trailing "?" on the column makes it optional.
export type Field = [string, string | string[]];

export default function Crud({ title, table, fields, order, onRows }: {
  title: string;
  table: string;
  fields: Field[];
  order: string;
  onRows?: () => void;
}) {
  const { rows, error, run } = useTable<Row>(table, order);
  const [editing, setEditing] = useState("");
  const [deleted, setDeleted] = useState<Row | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gridStyle = { "--crud-columns": fields.length } as CSSProperties;

  useEffect(() => () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
  }, []);

  async function save(event: FormEvent<HTMLFormElement>, id?: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries([...new FormData(form)].map(([key, value]) => [
      key,
      value === "" && /date|time|starts/.test(key) ? null : String(value),
    ]));
    const saveError = await run(id
      ? db.from(table).update(values).eq("id", id)
      : db.from(table).insert(values));
    if (saveError) return;
    if (id) setEditing(""); else form.reset();
    onRows?.();
  }

  async function deleteRow(row: Row) {
    const deleteError = await run(db.from(table).delete().eq("id", row.id));
    if (deleteError) return;
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setDeleted(row);
    undoTimer.current = setTimeout(() => setDeleted(null), 6000);
    onRows?.();
  }

  async function undoDelete() {
    if (!deleted) return;
    const restoreError = await run(db.from(table).insert(deleted));
    if (restoreError) return;
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setDeleted(null);
    onRows?.();
  }

  function form(row?: Row) {
    return <form className={`crud-grid-row ${row ? "crud-edit-form" : "crud-quick-add-form"}`}
      style={gridStyle} onSubmit={event => void save(event, row?.id)}>
      {fields.map(([raw, type]) => {
        const name = raw.replace("?", "");
        const required = !raw.endsWith("?");
        return <label key={name} className="crud-field w-full min-w-0" role="cell">
          <span>{name.replace(/_/g, " ")}</span>
          {Array.isArray(type)
            ? <ThemedSelect aria-label={name} className="w-full min-w-0" name={name} defaultValue={row?.[name] ?? type[0]} required={required}>
              {type.map(option => <option key={option}>{option}</option>)}
            </ThemedSelect>
            : <ThemedInput aria-label={name} className="w-full min-w-0" name={name} type={type} step="any" required={required} defaultValue={row?.[name] ?? ""} />}
        </label>;
      })}
      <div className="crud-row-actions" role="cell">
        <ThemedButton className={row ? "" : "w-full sm:w-auto"} variant="primary">{row ? "Save" : "Add"}</ThemedButton>
        {row && <ThemedButton variant="ghost" type="button" onClick={() => setEditing("")}>Cancel</ThemedButton>}
      </div>
    </form>;
  }

  return (
    <BentoPanel className="route-bento-panel route-span-2" eyebrow="YOUR RECORDS" title={title}>
      {error && <p className="route-error" role="alert">{error}</p>}
      <div className="crud-table w-full overflow-x-auto" role="table" aria-label={title}>
        <div className="crud-grid-row crud-table-header" role="row" style={gridStyle}>
          {fields.map(([raw]) => <span role="columnheader" key={raw}>{raw.replace("?", "").replace(/_/g, " ")}</span>)}
          <span role="columnheader">Actions</span>
        </div>
        {rows.map(row => editing === row.id
          ? <div className="crud-table-edit" role="row" key={row.id}>{form(row)}</div>
          : <div className="crud-grid-row crud-table-data" role="row" style={gridStyle} key={row.id}>
            {fields.map(([raw]) => {
              const name = raw.replace("?", "");
              return <span className="crud-cell-value" role="cell" key={name} title={String(row[name] ?? "")}>
                {row[name] === null || row[name] === "" ? "—" : String(row[name])}
              </span>;
            })}
            <div className="crud-row-actions" role="cell">
              <ThemedButton aria-label={`Edit ${title} record`} type="button" variant="ghost" onClick={() => setEditing(row.id)}>Edit</ThemedButton>
              <ThemedButton aria-label={`Delete ${title} record`} type="button" variant="ghost" onClick={() => void deleteRow(row)}>Delete</ThemedButton>
            </div>
          </div>)}
      </div>
      {!rows.length && <EmptyState title={`No ${title.toLowerCase()} yet`} description="Add a record using the quick-add row below." />}
      <div className="crud-quick-add">{form()}</div>
      {deleted && <div className="assessment-undo-toast" role="status">
        <span>Record removed</span>
        <ThemedButton type="button" variant="ghost" onClick={() => void undoDelete()}>Undo</ThemedButton>
      </div>}
    </BentoPanel>
  );
}
