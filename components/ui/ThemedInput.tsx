import type { InputHTMLAttributes } from "react";

export default function ThemedInput({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`themed-input${className ? ` ${className}` : ""}`} {...props} />;
}
