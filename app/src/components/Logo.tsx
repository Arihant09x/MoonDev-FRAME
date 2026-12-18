export function Logo({ compact = false }: { compact?: boolean }) {
  return <span className={`brand-lockup ${compact ? "brand-lockup-compact" : ""}`}><svg aria-hidden="true" viewBox="0 0 40 40" className="brand-symbol"><path d="M8 7h24v7H16v6h13v7H16v6H8z" fill="currentColor"/><circle cx="31" cy="32" r="3" fill="#111"/></svg>{!compact && <span>FRAME<span className="brand-reg">®</span></span>}</span>;
}
