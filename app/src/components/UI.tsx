import type { ButtonHTMLAttributes, PropsWithChildren } from "react";
export function Button({ children, variant = "primary", size = "md", type = "button", className = "", ...props }: PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" | "quiet"; size?: "sm" | "md" | "lg" }>) {
  return <button type={type} className={`btn btn-${variant} btn-${size} ${className}`} {...props}>{children}</button>;
}
export function Label({ children, hint }: PropsWithChildren<{ hint?: string }>) { return <label className="field-label">{children}{hint && <span>{hint}</span>}</label>; }
export function StatusPill({ status }: { status: string }) { return <span className={`status-pill status-${status}`}>{status.replaceAll("_", " ")}</span>; }
export function PageHeading({ eyebrow, title, description, actions }: PropsWithChildren<{ eyebrow?: string; title: string; description?: string; actions?: React.ReactNode }>) { return <div className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="page-heading-actions">{actions}</div>}</div>; }
export function EmptyState({ icon, title, description, action }: { icon: React.ReactNode; title: string; description: string; action?: React.ReactNode }) { return <div className="empty-state"><div className="empty-icon">{icon}</div><h2>{title}</h2><p>{description}</p>{action}</div>; }
