'use client';

import React from 'react';
import { SearchIcon, XIcon } from './LucideIcons';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  icon?: React.ReactNode;
}

export function PrimaryButton({
  children,
  loading,
  disabled,
  icon,
  className = '',
  ...rest
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0F1C2E] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1B365D] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...rest}
    >
      {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : icon}
      <span>{children}</span>
    </button>
  );
}

export function SecondaryButton({
  children,
  loading,
  disabled,
  icon,
  className = '',
  ...rest
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-muted)] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...rest}
    >
      {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : icon}
      <span>{children}</span>
    </button>
  );
}

export function DestructiveButton({
  children,
  loading,
  disabled,
  icon,
  className = '',
  ...rest
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#991B1B] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...rest}
    >
      {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : icon}
      <span>{children}</span>
    </button>
  );
}

export function IconButton({
  label,
  children,
  className = '',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function StatusBadge({
  variant = 'neutral',
  children,
}: {
  variant?: 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'gold';
  children: React.ReactNode;
}) {
  const styles: Record<string, string> = {
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    error: 'bg-red-50 text-red-800 border-red-200',
    info: 'bg-blue-50 text-[#1B365D] border-blue-200',
    gold: 'bg-[#B48A3E]/15 text-[#8A6421] border-[#B48A3E]/30',
    neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[variant]}`}>
      {children}
    </span>
  );
}

export function MetricCard({
  label,
  value,
  sublabel,
  icon,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="exec-card exec-kpi-card p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--text-secondary)]">{label}</span>
        {icon && <span className="text-[#B48A3E]">{icon}</span>}
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">{value}</div>
      {sublabel && <div className="mt-1 text-xs text-[var(--text-muted)]">{sublabel}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="exec-card flex flex-col items-center justify-center px-6 py-10 text-center">
      <h3 className="text-base font-bold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="جاري التحميل">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-200/70" />
      ))}
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  className = '',
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <SearchIcon size={16} className="pointer-events-none absolute start-3 text-[var(--text-muted)]" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pe-3 ps-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
      />
    </div>
  );
}

export function Tabs({
  items,
  active,
  onChange,
}: {
  items: { id: string; label: string; count?: number }[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-2">
      {items.map((item) => {
        const isActive = item.id === active;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
              isActive
                ? 'bg-[#0F1C2E] text-white'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]'
            }`}
          >
            {item.label}
            {typeof item.count === 'number' && (
              <span className="ms-1.5 rounded-full bg-white/15 px-1.5 py-0.5 text-xs tabular-nums">
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'إلغاء',
  destructive = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="exec-card w-full max-w-md p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 id="confirm-dialog-title" className="text-base font-bold text-[var(--text-primary)]">
            {title}
          </h3>
          <button type="button" onClick={onCancel} aria-label="إغلاق" className="text-[var(--text-muted)]">
            <XIcon size={18} />
          </button>
        </div>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">{description}</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <SecondaryButton type="button" onClick={onCancel}>
            {cancelLabel}
          </SecondaryButton>
          {destructive ? (
            <DestructiveButton type="button" onClick={onConfirm}>
              {confirmLabel}
            </DestructiveButton>
          ) : (
            <PrimaryButton type="button" onClick={onConfirm}>
              {confirmLabel}
            </PrimaryButton>
          )}
        </div>
      </div>
    </div>
  );
}
