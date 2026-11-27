import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Privacy notice</h1>

      <section className="space-y-2">
        <h2 className="font-medium">What we store</h2>
        <p className="text-muted-foreground">
          Your name, @aaltoformulateam.fi email, Google profile photo, and your positions in the team.
          Optionally, anything you add yourself: a short bio, join date, and contact details such as a
          phone number or Telegram handle.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Why</h2>
        <p className="text-muted-foreground">
          To run the team: show who does what, who to contact, and to organise work. The portal is
          only for Aalto Formula Team ry members.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Who sees it</h2>
        <p className="text-muted-foreground">
          Only signed-in team members. Name, email, photo and positions are visible to all members.
          Each optional contact detail has its own visibility (only me, board, or all members), and
          defaults to only you. Nobody outside the team can see anything.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Your rights</h2>
        <p className="text-muted-foreground">
          You can edit or delete your optional details at any time on your profile page. To have all
          your data removed, contact{" "}
          <a className="text-foreground underline underline-offset-4" href="mailto:contact@aaltoformulateam.fi">
            contact@aaltoformulateam.fi
          </a>
          .
        </p>
      </section>

      <p>
        <Link href="/" className="text-sm underline underline-offset-4">
          Back to the portal
        </Link>
      </p>
    </main>
  );
}
