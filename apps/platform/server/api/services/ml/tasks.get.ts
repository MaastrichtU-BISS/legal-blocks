import { tasks } from "@legal-blocks/db";

/**
 * The annotation tasks this person made, which they may train on: what each
 * is annotated by, who annotated it, and how far along it is.
 */
export default defineEventHandler((event) => {
  const me = currentUser(event);
  return tasks(requireDb(event))
    .filter((t) => canEdit(me, t.user_id))
    .map((t) => ({
      id: t.id,
      name: t.name,
      annotation_level: t.annotation_level,
      annotators: t.annotators.map((a) => ({ id: a.id, name: a.email || a.name })),
      documents: t.documents,
      done: t.done,
      total: t.total,
    }));
});
