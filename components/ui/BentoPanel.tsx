import type { ReactNode } from "react";

export default function BentoPanel({
  eyebrow,
  title,
  actions,
  children,
  className = "",
}: {
  eyebrow?: string;
  title?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card bento-panel min-w-0 overflow-hidden${className ? ` ${className}` : ""}`}>
      {(eyebrow || title || actions) && <header className="bento-panel-header">
        <div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}{title && <h2>{title}</h2>}</div>
        {actions && <div className="bento-panel-actions">{actions}</div>}
      </header>}
      {children}
    </section>
  );
}
