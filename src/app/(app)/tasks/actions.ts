"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbMessage, fail, formObject, ok, zodMessage, type ActionState } from "@/lib/actions";
import { getMember } from "@/lib/auth/session";
import {
  assigneeSchema,
  commentSchema,
  dependencySchema,
  linkSchema,
  newTaskSchema,
  taskCostItemSchema,
  taskSchema,
  taskStatusSchema,
  timeEntryEditSchema,
  timeEntrySchema,
  uuid,
} from "@/lib/schemas";
import { schedulePush } from "@/lib/push/schedule";
import { createClient } from "@/lib/supabase/server";

// All writes run as the member: RLS (can_edit_task etc.) decides what is allowed.
// An update RLS filters out returns no rows rather than an error, so we check the count.

const badId = fail("Invalid id.");
const denied = fail("You can't edit this task. Only its creator, assignees and task managers can.");

function refresh(taskId?: string) {
  schedulePush();
  revalidatePath("/tasks");
  revalidatePath("/");
  if (taskId) revalidatePath(`/tasks/${taskId}`);
}

export async function createTask(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { person } = await getMember();
  const form = formObject(formData);
  const parsed = newTaskSchema.safeParse(form);
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .insert({ ...parsed.data, created_by: person.id })
    .select("id")
    .single();
  if (error) return fail(dbMessage(error));

  if (form.assign_me === "on") {
    await supabase.from("task_assignees").insert({ task_id: data.id, person_id: person.id });
  }
  refresh(parsed.data.parent_task_id ?? undefined);
  redirect(`/tasks/${data.id}`);
}

export async function updateTask(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = taskSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(taskId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").update(parsed.data).eq("id", taskId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(taskId);
  return ok("Task saved.");
}

export async function setTaskStatus(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const status = taskStatusSchema.safeParse(formData.get("status"));
  if (!uuid.safeParse(taskId).success || !status.success) return badId;

  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").update({ status: status.data }).eq("id", taskId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(taskId);
  return ok("Status updated.");
}

/** Kanban move (drag or "Move to" menu). Same rules as setTaskStatus. */
export async function moveTask(taskId: string, status: string): Promise<ActionState> {
  await getMember();
  const parsed = taskStatusSchema.safeParse(status);
  if (!uuid.safeParse(taskId).success || !parsed.success) return badId;

  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").update({ status: parsed.data }).eq("id", taskId).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(taskId);
  return ok("Status updated.");
}

export async function deleteTask(taskId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(taskId).success) return badId;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .select("id, parent_task_id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("Only the task's creator or a task manager can delete it.");
  refresh();
  const parent = data[0]?.parent_task_id;
  redirect(parent ? `/tasks/${parent}` : "/tasks");
}

// ---------------------------------------------------------------------------
// Assignees, dependencies, links, comments
// ---------------------------------------------------------------------------

export async function addAssignee(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = assigneeSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(taskId).success || !parsed.success) return fail("Pick a person.");

  const supabase = await createClient();
  const { error } = await supabase.from("task_assignees").insert({ task_id: taskId, ...parsed.data });
  if (error) return fail(error.code === "42501" ? denied.message! : dbMessage(error));
  refresh(taskId);
  return ok("Assigned.");
}

export async function removeAssignee(taskId: string, personId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(taskId).success || !uuid.safeParse(personId).success) return badId;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("task_assignees")
    .delete()
    .eq("task_id", taskId)
    .eq("person_id", personId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(taskId);
  return ok("Removed.");
}

export async function addDependency(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = dependencySchema.safeParse(formObject(formData));
  if (!uuid.safeParse(taskId).success || !parsed.success) return fail("Pick a task.");

  const supabase = await createClient();
  const { error } = await supabase.from("task_dependencies").insert({ task_id: taskId, ...parsed.data });
  if (error) return fail(error.code === "42501" ? denied.message! : dbMessage(error));
  refresh(taskId);
  return ok("Dependency added.");
}

export async function removeDependency(taskId: string, dependencyId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(taskId).success || !uuid.safeParse(dependencyId).success) return badId;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("task_dependencies")
    .delete()
    .eq("id", dependencyId)
    .eq("task_id", taskId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(taskId);
  return ok("Removed.");
}

export async function addLink(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = linkSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(taskId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("task_links").insert({ task_id: taskId, ...parsed.data });
  if (error) return fail(error.code === "42501" ? denied.message! : dbMessage(error));
  refresh(taskId);
  return ok("Link added.");
}

export async function removeLink(taskId: string, linkId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(taskId).success || !uuid.safeParse(linkId).success) return badId;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("task_links")
    .delete()
    .eq("id", linkId)
    .eq("task_id", taskId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refresh(taskId);
  return ok("Removed.");
}

export async function addComment(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { person } = await getMember();
  const parsed = commentSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(taskId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase
    .from("task_comments")
    .insert({ task_id: taskId, author_id: person.id, ...parsed.data });
  if (error) return fail(dbMessage(error));
  refresh(taskId);
  return ok("Comment posted.");
}

export async function deleteComment(taskId: string, commentId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(taskId).success || !uuid.safeParse(commentId).success) return badId;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("task_comments")
    .delete()
    .eq("id", commentId)
    .eq("task_id", taskId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("You can only delete your own comments.");
  refresh(taskId);
  return ok("Comment deleted.");
}

// ---------------------------------------------------------------------------
// Hours and costs. Members log and edit their own hours; task managers see, log and fix
// anyone's. Task editors keep the cost list (RLS on time_entries / task_cost_items).
// ---------------------------------------------------------------------------

/** Parent tasks show subtask totals, so every task page may change. */
function refreshBudget() {
  revalidatePath("/tasks/[id]", "page");
}

export async function logHours(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const member = await getMember();
  const parsed = timeEntrySchema.safeParse(formObject(formData));
  if (!uuid.safeParse(taskId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { person_id, ...fields } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("time_entries")
    .insert({ ...fields, task_id: taskId, person_id: person_id ?? member.person.id });
  if (error) {
    return fail(error.code === "42501" ? "Only task managers can log hours for someone else." : dbMessage(error));
  }
  refreshBudget();
  return ok("Hours logged.");
}

export async function deleteTimeEntry(taskId: string, entryId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(taskId).success || !uuid.safeParse(entryId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("time_entries")
    .delete()
    .eq("id", entryId)
    .eq("task_id", taskId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("You can only delete your own hours.");
  refreshBudget();
  return ok("Entry deleted.");
}

export async function updateTimeEntry(
  taskId: string,
  entryId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getMember();
  const parsed = timeEntryEditSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(taskId).success || !uuid.safeParse(entryId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("time_entries")
    .update(parsed.data)
    .eq("id", entryId)
    .eq("task_id", taskId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("You can only edit your own hours.");
  refreshBudget();
  return ok("Entry saved.");
}

export async function addCostItem(taskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await getMember();
  const parsed = taskCostItemSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(taskId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.from("task_cost_items").insert({ ...parsed.data, task_id: taskId });
  if (error) return error.code === "42501" ? denied : fail(dbMessage(error));
  refreshBudget();
  return ok("Cost added.");
}

export async function updateCostItem(
  taskId: string,
  itemId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getMember();
  const parsed = taskCostItemSchema.safeParse(formObject(formData));
  if (!uuid.safeParse(taskId).success || !uuid.safeParse(itemId).success) return badId;
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("task_cost_items")
    .update(parsed.data)
    .eq("id", itemId)
    .eq("task_id", taskId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refreshBudget();
  return ok("Cost saved.");
}

export async function deleteCostItem(taskId: string, itemId: string): Promise<ActionState> {
  await getMember();
  if (!uuid.safeParse(taskId).success || !uuid.safeParse(itemId).success) return badId;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("task_cost_items")
    .delete()
    .eq("id", itemId)
    .eq("task_id", taskId)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return denied;
  refreshBudget();
  return ok("Cost removed.");
}
