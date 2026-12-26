import type { ReactNode } from "react";
import Link from "next/link";

export default function DataRowCard({
  title,
  detail,
  badge,
  href,
  actions,
  children,
  className = "",
}: {
  title?: ReactNode;
  detail?: ReactNode;
  badge?: ReactNode;
  href?: string;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const content = <>
    {badge && <div className="data-row-badge">{badge}</div>}
    <div className="data-row-main">{title !== undefined && <strong>{title}</strong>}{detail !== undefined && <span>{detail}</span>}{children}</div>
    {actions && <div className="data-row-actions">{actions}</div>}
  </>;
  const classNames = `data-row-card${href ? " data-row-link" : ""}${className ? ` ${className}` : ""}`;
  if (!href) return <article className={classNames}>{content}</article>;
  if (href.startsWith("/")) return <Link className={classNames} href={href}>{content}</Link>;
  return <a className={classNames} href={href} rel={href.startsWith("http") ? "noopener noreferrer" : undefined} target={href.startsWith("http") ? "_blank" : undefined}>{content}</a>;
}
