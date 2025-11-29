"use client";

import type { InvoiceStatus } from "@/lib/supabase/types";

interface StatusBadgeProps {
  status: InvoiceStatus | string;
  size?: "sm" | "md";
  children?: React.ReactNode;
}

export function StatusBadge({ status, size = "md", children }: StatusBadgeProps) {
  const sizeStyles = {
    sm: "px-2 py-0.5 text-[10px]",
    md: "px-3 py-1 text-xs",
  };

  const statusConfig = {
    pending: {
      bg: "bg-warning-muted",
      text: "text-warning",
      dot: "bg-warning",
      label: "Pending",
    },
    paid: {
      bg: "bg-success-muted",
      text: "text-success",
      dot: "bg-success",
      label: "Paid",
    },
    partial: {
      bg: "bg-orange-500/10",
      text: "text-orange-500",
      dot: "bg-orange-500",
      label: "Partial",
    },
    overpaid: {
      bg: "bg-cyan-muted",
      text: "text-cyan",
      dot: "bg-cyan",
      label: "Overpaid",
    },
    expired: {
      bg: "bg-bg-elevated",
      text: "text-text-muted",
      dot: "bg-text-muted",
      label: "Expired",
    },
    cancelled: {
      bg: "bg-error-muted",
      text: "text-error",
      dot: "bg-error",
      label: "Cancelled",
    },
    withdrawn: {
      bg: "bg-cyan-muted",
      text: "text-cyan",
      dot: "bg-cyan",
      label: "Withdrawn",
    },
    error: {
      bg: "bg-error-muted",
      text: "text-error",
      dot: "bg-error",
      label: "Error",
    },
    info: {
      bg: "bg-cyan-muted",
      text: "text-cyan",
      dot: "bg-cyan",
      label: "Info",
    },
    confirmed: {
      bg: "bg-success-muted",
      text: "text-success",
      dot: "bg-success",
      label: "Confirmed",
    },
    completed: {
      bg: "bg-success-muted",
      text: "text-success",
      dot: "bg-success",
      label: "Completed",
    },
    processing: {
      bg: "bg-warning-muted",
      text: "text-warning",
      dot: "bg-warning",
      label: "Processing",
    },
  };

  const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium uppercase tracking-wide ${sizeStyles[size]} ${config.bg} ${config.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot} animate-pulse`} />
      {children || config.label}
    </span>
  );
}

export default StatusBadge;
