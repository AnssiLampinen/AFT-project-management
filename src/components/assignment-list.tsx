import Link from "next/link";
import { formatMonthRange } from "@/lib/dates";
import type { PersonAssignment } from "@/lib/people-queries";

export function AssignmentList({
  items,
  empty,
  showRange = false,
}: {
  items: PersonAssignment[];
  empty: string;
  showRange?: boolean;
}) {
  if (!items.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-1.5">
      {items.map((a) => (
        <li key={a.id} className="text-sm">
          <span className="font-medium">{a.position.title}</span>
          <span className="text-muted-foreground">
            {" · "}
            <Link href={`/people?unit=${a.unit.id}`} className="hover:underline">
              {a.unit.name}
            </Link>
            {showRange ? `, ${formatMonthRange(a.started_on, a.ended_on)}` : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
