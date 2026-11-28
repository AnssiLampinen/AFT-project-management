import type { Database } from "@/lib/database.types";

export type NotificationType = Database["public"]["Enums"]["notification_type"];

/** Settings labels, in display order. */
export const NOTIFICATION_TYPES: { type: NotificationType; label: string; hint: string }[] = [
  { type: "task_assigned", label: "Assigned to a task", hint: "Someone adds you to a task." },
  { type: "task_comment", label: "Comments", hint: "New comments on tasks you created or are on." },
  { type: "task_status", label: "Task status", hint: "A task you created or are on changes status." },
  { type: "task_due", label: "Due dates", hint: "Your tasks due tomorrow or overdue (once a day)." },
  { type: "part_status", label: "My part requests", hint: "A part you requested moves to a new status." },
  { type: "part_new", label: "Parts to source", hint: "A part request is routed or handed to you." },
  { type: "position_assigned", label: "Positions", hint: "You get a new position in the org." },
  { type: "onboarding_assigned", label: "Onboarding", hint: "You get an onboarding checklist." },
  { type: "partner_follow_up", label: "Partner follow-ups", hint: "A follow-up date you set for one of your partners." },
  { type: "obligation_due", label: "Partner obligations", hint: "Something we owe a partner is due in a week, today or overdue." },
  { type: "contract_ending", label: "Contracts ending", hint: "One of your partners' contracts ends within 60 days." },
];

/** Relative time for the inbox: "just now", "5 min ago", "3 h ago", "2 d ago", then the date. */
export function timeAgo(iso: string, now: Date): string {
  const seconds = Math.max(0, (now.getTime() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)} h ago`;
  if (seconds < 7 * 86_400) return `${Math.floor(seconds / 86_400)} d ago`;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Helsinki" }).format(
    new Date(iso),
  );
}
