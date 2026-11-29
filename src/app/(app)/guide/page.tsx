import type { Metadata } from "next";
import Link from "next/link";
import { SECTIONS, SectionHeader } from "@/components/section-header";

export const metadata: Metadata = { title: "Portal Guide" };

const TOPICS = [
  { id: "around", title: "Getting Around" },
  { id: "tasks", title: "Tasks and Hours" },
  { id: "parts", title: "Inventory and Requests" },
  { id: "partners", title: "Partners" },
  { id: "team", title: "Team" },
  { id: "privacy", title: "Your Profile and Privacy" },
  { id: "notifications", title: "Notifications and the Phone App" },
  { id: "files", title: "Files" },
] as const;

/** How the portal works: a short, linkable guide for new members. */
export default function GuidePage() {
  return (
    <div className="space-y-6">
      <SectionHeader title="Team" tabs={SECTIONS.team} active="onboarding" />

      <div className="max-w-3xl space-y-8">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-balance">Portal Guide</h2>
          <p className="text-muted-foreground text-pretty">
            The portal is where the team plans work, requests parts, looks after partners and finds each other. This page
            takes about five minutes to read.
          </p>
          <nav aria-label="Guide topics">
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {TOPICS.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}`} className="text-primary underline-offset-4 hover:underline">
                    {t.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <Topic id="around">
          <ul>
            <li>
              The main menu has <b>Home</b>, <b>Tasks</b>, <b>Inventory</b>, <b>Partners</b> and <b>Team</b>. On a phone it sits at
              the bottom of the screen.
            </li>
            <li>
              <b>Home</b> shows what needs you: your tasks, things owed to partners, requests waiting for you and your
              onboarding.
            </li>
            <li>Sections with several pages have tabs under the title, e.g. Inventory has Items and Requests.</li>
            <li>
              Your picture in the top corner opens your profile, notification settings and Sign Out. The bell shows your
              notifications.
            </li>
            <li>
              Lists start on what is yours: your tasks, your requests (or the ones waiting for you), your partner
              companies, and your team&apos;s people, stock and place in the org chart. Switch to All or Everyone when you need
              the rest.
            </li>
            <li>
              <b>Admin</b> is for the people who set up the portal: members and permissions, units and positions, the org
              chart and onboarding templates. Everything else is edited where you see it.
            </li>
            <li>
              Lists have a <b>Filters</b> row. Filters apply as soon as you change them, and the address keeps them, so you can
              bookmark or share a filtered list.
            </li>
          </ul>
        </Topic>

        <Topic id="tasks">
          <ul>
            <li>
              <Link href="/tasks">My tasks</Link> lists what is assigned to you. Switch between List, Kanban, Timeline and
              Calendar with the tabs.
            </li>
            <li>A task can have several assignees, subtasks, dependencies (&ldquo;waits on&rdquo;), linked parts, links and comments.</li>
            <li>On a task, set its status with one click in the status bar. Its creator, assignees and task managers can edit it.</li>
            <li>
              <b>Log your hours</b> in the task&apos;s Hours &amp; Budget section. Only you and task managers see your entries; everyone
              sees the total. Estimated hours are set in Edit Task, and other costs are listed there too.
            </li>
            <li>In the timeline, each bar fills up as the task gets done. Hover over a task to draw the tasks it waits on and the tasks waiting on it.</li>
          </ul>
        </Topic>

        <Topic id="parts">
          <ul>
            <li>
              Need a part, a tool or anything else? <Link href="/parts/new">Make a request</Link> with a spec, quantity, team and the date
              you need it by.
            </li>
            <li>
              The team&apos;s partnerships contact handles the request: finds suppliers, orders it and sets the expected arrival.
              You get a notification when its status changes.
            </li>
            <li>A part can list several possible suppliers with quotes; one of them is the current supplier.</li>
            <li>
              <Link href="/inventory">Inventory</Link> is the stock the team owns. Received parts can be added to it straight from
              the request.
            </li>
          </ul>
        </Topic>

        <Topic id="partners">
          <ul>
            <li>The Overview shows this season&apos;s partners by tier and who looks after each partnership.</li>
            <li>
              <Link href="/partners/uncontacted">Not Contacted</Link> is a shared list of companies to approach later. Anyone can
              add one, grouped by field.
            </li>
            <li>
              Obligations are what we promised partners (logos, posts, events). If one is yours, it shows on Home with its due date.
            </li>
            <li>Contracts, contacts and the contact log are visible to the partnership team and the board.</li>
          </ul>
        </Topic>

        <Topic id="team">
          <ul>
            <li>
              <Link href="/people">People</Link> is the member directory. <Link href="/org">Org</Link> shows units, positions and
              who holds them. Its <Link href="/org?view=tree">Tree</Link> view shows the whole team at once, with your own position
              highlighted; drag to move and scroll or pinch to zoom.
            </li>
            <li>
              Board members assign positions. People without a specific role hold their team&apos;s &ldquo;Member&rdquo;
              position.
            </li>
            <li>
              <Link href="/org/open">Open Positions</Link> lists roles nobody holds yet. Interested? Talk to the unit lead.
            </li>
            <li>
              <Link href="/onboarding">Onboarding</Link> holds your team&apos;s checklist once someone assigns one to you.
            </li>
          </ul>
        </Topic>

        <Topic id="privacy">
          <ul>
            <li>Other members see your name, email, photo, bio and positions.</li>
            <li>
              Phone numbers and other contact details are optional. Each one has its own visibility, and new ones are visible
              only to you. Change them on <Link href="/me">your profile</Link>.
            </li>
            <li>Only @aaltoformulateam.fi accounts can sign in.</li>
          </ul>
        </Topic>

        <Topic id="notifications">
          <ul>
            <li>
              Turn on push notifications in <Link href="/notifications/settings">notification settings</Link>, once on each
              device, and pick which kinds you want.
            </li>
            <li>
              Install the portal on your phone so it opens like an app: on iPhone, open it in Safari, tap Share, then Add to Home
              Screen. On Android, open the Chrome menu and tap Install app.
            </li>
            <li>On iPhone, push notifications work only after you add the portal to the Home Screen.</li>
          </ul>
        </Topic>

        <Topic id="files">
          <ul>
            <li>
              Files stay in the team&apos;s Google Drive. Paste a Drive link into a task, part, contract or onboarding step
              instead of uploading the file.
            </li>
          </ul>
        </Topic>

        <p className="border-t pt-6 text-sm text-muted-foreground">
          Done reading? Tick it off in your <Link href="/onboarding" className="text-primary underline-offset-4 hover:underline">onboarding checklist</Link>.
        </p>
      </div>
    </div>
  );
}

function Topic({ id, children }: { id: (typeof TOPICS)[number]["id"]; children: React.ReactNode }) {
  const title = TOPICS.find((t) => t.id === id)!.title;
  return (
    <section aria-labelledby={`${id}-h`} id={id} className="space-y-2">
      <h3 id={`${id}-h`} className="text-lg font-semibold text-balance">
        {title}
      </h3>
      <div className="text-sm leading-relaxed text-pretty [&_a]:text-primary [&_a]:underline-offset-4 [&_a:hover]:underline [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}
