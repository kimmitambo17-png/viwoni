import type { SelectHTMLAttributes } from "react";

export default function ThemedSelect({ className = "", children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`themed-select${className ? ` ${className}` : ""}`} {...props}>{children}</select>;
}
