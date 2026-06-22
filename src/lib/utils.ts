import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatGrade(score: number): { label: string; color: string } {
  if (score >= 85) return { label: "HD", color: "text-emerald-400" };
  if (score >= 75) return { label: "D", color: "text-blue-400" };
  if (score >= 65) return { label: "C", color: "text-indigo-400" };
  if (score >= 50) return { label: "P", color: "text-yellow-400" };
  return { label: "F", color: "text-red-400" };
}

export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

export function formatRelativeDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diff = d.getTime() - now.getTime();
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  if (days < 0) return `${Math.abs(days)}d ago`;
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days <= 7) return `${days}d`;
  return formatDate(d);
}

export function getDaysUntil(date: Date | string): number {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function getUrgencyColor(daysUntil: number): string {
  if (daysUntil < 0) return "text-red-500";
  if (daysUntil <= 2) return "text-red-400";
  if (daysUntil <= 5) return "text-orange-400";
  if (daysUntil <= 10) return "text-yellow-400";
  return "text-emerald-400";
}

export function calculateWAM(grades: { mark: number; credits: number }[]): number {
  if (!grades.length) return 0;
  const totalWeighted = grades.reduce((sum, g) => sum + g.mark * g.credits, 0);
  const totalCredits = grades.reduce((sum, g) => sum + g.credits, 0);
  return totalCredits ? Math.round((totalWeighted / totalCredits) * 10) / 10 : 0;
}
