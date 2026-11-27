import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials, personName } from "@/lib/people";

type Props = {
  person: { full_name: string; display_name: string | null; avatar_url: string | null };
  size?: "sm" | "default" | "lg";
  className?: string;
};

export function PersonAvatar({ person, size = "default", className }: Props) {
  const name = personName(person);
  return (
    <Avatar size={size} className={className}>
      {person.avatar_url ? (
        <AvatarImage src={person.avatar_url} alt="" referrerPolicy="no-referrer" />
      ) : null}
      <AvatarFallback>{initials(name)}</AvatarFallback>
    </Avatar>
  );
}
