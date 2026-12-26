import type { TextareaHTMLAttributes } from "react";

export default function ThemedTextarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`themed-textarea${className ? ` ${className}` : ""}`} {...props} />;
}
