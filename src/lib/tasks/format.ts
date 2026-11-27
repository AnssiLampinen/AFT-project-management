import type { Json } from "@/lib/database.types";
import { formatDate } from "@/lib/dates";
import { PRIORITY_LABEL, STATUS_LABEL, type TaskPriority, type TaskStatus } from "./meta";

type Data = Record<string, Json | undefined>;

const asData = (data: Json): Data =>
  data && typeof data === "object" && !Array.isArray(data) ? (data as Data) : {};
const text = (v: Json | undefined) => (typeof v === "string" ? v : null);

/** Human sentence (after the actor's name) for a task_activity row. */
export function describeActivity(kind: string, raw: Json, people: ReadonlyMap<string, string>): string {
  const d = asData(raw);
  const from = text(d.from);
  const to = text(d.to);
  const date = (v: string | null) => (v ? formatDate(v) : "none");
  switch (kind) {
    case "created":
      return "created the task";
    case "status":
      return `changed status to ${STATUS_LABEL[to as TaskStatus] ?? to}`;
    case "priority":
      return `set priority to ${PRIORITY_LABEL[to as TaskPriority] ?? to}`;
    case "due_date":
      return `changed due date from ${date(from)} to ${date(to)}`;
    case "start_date":
      return `changed start date from ${date(from)} to ${date(to)}`;
    case "title":
      return `renamed the task to "${to ?? ""}"`;
    case "progress":
      return d.to === null ? "cleared progress" : `set progress to ${String(d.to)}%`;
    case "milestone":
      return to ? "changed the milestone" : "removed the milestone";
    case "assignee_added":
      return `assigned ${people.get(text(d.person_id) ?? "") ?? "someone"}`;
    case "assignee_removed":
      return `unassigned ${people.get(text(d.person_id) ?? "") ?? "someone"}`;
    default:
      return kind.replaceAll("_", " ");
  }
}

/** Display name for a stored link: its title, or a readable guess from the URL. */
export function linkLabel(link: { url: string; title: string | null }): string {
  if (link.title) return link.title;
  try {
    const u = new URL(link.url);
    if (u.hostname === "drive.google.com") return "Google Drive file";
    if (u.hostname === "docs.google.com") {
      const kind = u.pathname.split("/")[1];
      return kind === "spreadsheets" ? "Google Sheet" : kind === "presentation" ? "Google Slides" : "Google Doc";
    }
    return u.hostname + (u.pathname === "/" ? "" : u.pathname);
  } catch {
    return link.url;
  }
}
