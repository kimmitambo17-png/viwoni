import type { HTMLAttributes, ReactNode } from "react";

export default function MatrixBadge({
  children,
  dot = false,
  tone = "default",
  className = "",
  ...props
}: HTMLAttributes<HTMLSpanElement> & {
  children: ReactNode;
  dot?: boolean;
  tone?: "default" | "accent" | "success" | "warning";
}) {
  return <span className={`matrix-badge matrix-badge-${tone}${className ? ` ${className}` : ""}`} {...props}>{dot && <i aria-hidden="true" />}{children}</span>;
}
