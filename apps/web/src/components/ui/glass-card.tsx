import type { ReactNode } from "react";

interface GlassCardProps {
  children: ReactNode;
  className?: string;
}

export function GlassCard({ children, className = "" }: GlassCardProps) {
  return <div className={`glass-card rounded-2xl ${className}`}>{children}</div>;
}

export function GlassPanel({ children, className = "" }: GlassCardProps) {
  return <div className={`glass-panel rounded-[22px] ${className}`}>{children}</div>;
}
