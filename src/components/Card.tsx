import type { ReactNode } from 'react';

export function Card({ title, desc, children, className }: { title: string; desc?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`card ${className ?? ''}`.trim()}>
      <h2>{title}</h2>
      {desc && <p className="card-desc">{desc}</p>}
      {children}
    </div>
  );
}
