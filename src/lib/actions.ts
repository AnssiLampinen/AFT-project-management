import type { z } from "zod";

export type ActionState = { status: "idle" | "ok" | "error"; message?: string };

export const idle: ActionState = { status: "idle" };
export const ok = (message = "Saved."): ActionState => ({ status: "ok", message });
export const fail = (message: string): ActionState => ({ status: "error", message });

/** FormData -> plain object (last value wins; checkboxes become "on"). */
export function formObject(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

export function zodMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid input.";
  const field = issue.path.join(".");
  return field ? `${field.replaceAll("_", " ")}: ${issue.message}` : issue.message;
}

// Messages raised on purpose by our triggers / constraints, safe to show to users.
const KNOWN_DB_ERRORS = [
  /Position is full \(max \d+ holder\(s\)\)/,
  /Cannot (revoke|remove) the last admin/,
  /A unit cannot be placed under itself or one of its own sub-units/,
  /Only admins can [a-z ]+/,
  /A task cannot be a subtask of itself or of its own subtasks/,
  /This dependency would create a loop/,
  /Only the handler or a parts manager can change sourcing details/,
  /Not enough in stock/,
  /Change stock by recording a movement[^.]*/,
  /Only onboarding managers can assign checklists/,
  /This checklist is already assigned to them/,
  /Only the done state of a step can be changed/,
  /Only the partnership owners can change an obligation's details/,
  /The author and company of a log entry cannot be changed/,
];

export function dbMessage(error: { message: string; code?: string } | null): string {
  if (!error) return "Something went wrong.";
  for (const re of KNOWN_DB_ERRORS) {
    const m = error.message.match(re);
    if (m) return `${m[0]}.`;
  }
  switch (error.code) {
    case "23505":
      return "That already exists.";
    case "23503":
      return "It is still in use (for example a unit with positions, or a position with history).";
    case "23514":
      return "Some value is not allowed.";
    case "42501":
      return "You don't have permission to do that.";
    default:
      return "Something went wrong. Please try again.";
  }
}
