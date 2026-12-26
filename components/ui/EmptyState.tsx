import type { ReactNode } from "react";

export default function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="empty-state"><span aria-hidden="true" className="empty-state-dots">⠿</span><strong>{title}</strong>{description && <p>{description}</p>}{action}</div>;
}
