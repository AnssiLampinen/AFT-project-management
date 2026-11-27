import { describe, expect, it } from "vitest";
import type { Holder } from "@/lib/org/tree";
import { descendantUnitIds, filterDirectory, type DirectoryPerson } from "./people-filter";

const person = (id: string, full_name: string, display_name: string | null = null): DirectoryPerson => ({
  id, full_name, display_name, email: `${id}@aaltoformulateam.fi`, avatar_url: null,
});
const holder = (personId: string, positionId: string): Holder => ({
  assignmentId: `${personId}-${positionId}`, positionId, kind: "primary", startedOn: "2026-01-01",
  person: { id: personId, full_name: personId, display_name: null, avatar_url: null },
});

const units = [
  { id: "elec", parent_id: null },
  { id: "battery", parent_id: "elec" },
  { id: "cells", parent_id: "battery" },
  { id: "mech", parent_id: null },
];
const positionUnit = new Map([["cell-eng", "cells"], ["lead", "elec"], ["chassis", "mech"]]);
const people = [person("ada", "Ädä Virtanen", "Ada"), person("bo", "Bo Nieminen"), person("cy", "Cy Korhonen")];
const holders = [holder("ada", "cell-eng"), holder("bo", "chassis"), holder("cy", "lead")];

describe("descendantUnitIds", () => {
  it("includes nested sub-units", () => {
    expect([...descendantUnitIds(units, "elec")].sort()).toEqual(["battery", "cells", "elec"]);
  });
});

describe("filterDirectory", () => {
  const run = (f: Parameters<typeof filterDirectory>[4]) =>
    filterDirectory(people, holders, positionUnit, units, f).map((p) => p.id);

  it("returns everyone without filters", () => expect(run({})).toEqual(["ada", "bo", "cy"]));
  it("searches name ignoring case and diacritics", () => expect(run({ q: "ADA VIR" })).toEqual(["ada"]));
  it("matches display name and accents", () => expect(run({ q: "ädä" })).toEqual(["ada"]));
  it("matches email", () => expect(run({ q: "bo@" })).toEqual(["bo"]));
  it("filters by unit including sub-units", () => expect(run({ unitId: "elec" })).toEqual(["ada", "cy"]));
  it("filters by position", () => expect(run({ positionId: "chassis" })).toEqual(["bo"]));
  it("combines filters", () => expect(run({ unitId: "elec", q: "cy" })).toEqual(["cy"]));
});
