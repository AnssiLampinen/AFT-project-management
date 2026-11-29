import { redirect } from "next/navigation";

/** The admin section opens on its first tab. */
export default function AdminPage() {
  redirect("/admin/people");
}
