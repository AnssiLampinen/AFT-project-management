import type { Database } from "@/lib/database.types";

export type ContactKind = Database["public"]["Enums"]["contact_field_kind"];
export type ContactVisibility = Database["public"]["Enums"]["contact_visibility"];

export const CONTACT_KIND_LABEL: Record<ContactKind, string> = {
  phone: "Phone",
  telegram: "Telegram",
  linkedin: "LinkedIn",
  other: "Other",
};

export const VISIBILITY_LABEL: Record<ContactVisibility, string> = {
  only_me: "Only me",
  board: "Board",
  all_members: "All members",
};

/** A safe link for a contact value, or null to show it as plain text. Never returns javascript: etc. */
export function contactHref(kind: ContactKind, value: string): string | null {
  const v = value.trim();
  switch (kind) {
    case "phone": {
      const tel = v.replace(/[^\d+]/g, "");
      return /^\+?\d{5,15}$/.test(tel) ? `tel:${tel}` : null;
    }
    case "telegram": {
      const handle = v.replace(/^@/, "").replace(/^https:\/\/t\.me\//, "");
      return /^[A-Za-z0-9_]{5,32}$/.test(handle) ? `https://t.me/${handle}` : null;
    }
    case "linkedin":
      return /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/\S+$/i.test(v) ? v : null;
    case "other":
      return /^https:\/\/\S+$/i.test(v) ? v : null;
  }
}
