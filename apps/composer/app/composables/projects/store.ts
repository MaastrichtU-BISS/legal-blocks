// The projects kept in this browser, each with the board it was left with.
//
// Every change reads the list again before writing it. The Projects page and a
// composer can be open in two tabs, and writing back a list read earlier would
// undo what the other tab has saved since.

import type { Pipeline } from "@legal-blocks/manifest";
import type { Point } from "../usePlatformDraft";

/** What the board needs to look as it was left. */
export interface SavedBoard {
  pipeline: Pipeline;
  signInAt: Point;
}

export interface Project {
  id: string;
  name: string;
  updatedAt: number;
  /** Absent until something is placed on it. */
  board?: SavedBoard;
}

const STORAGE_KEY = "legal-blocks:projects";

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function isBoard(v: unknown): v is SavedBoard {
  if (!isObject(v) || !isObject(v.pipeline) || !isObject(v.signInAt)) return false;
  const { nodes, links } = v.pipeline;
  const named = (n: unknown) => isObject(n) && typeof n.id === "string" && typeof n.module === "string";
  return Array.isArray(nodes) && nodes.every(named) && (links === undefined || Array.isArray(links));
}

/** Reads a list of projects, dropping what is not one. Throws if it is no list. */
export function parseProjects(text: string): Project[] {
  const list: unknown = JSON.parse(text);
  if (!Array.isArray(list)) throw new Error("not a list of projects");
  return list
    .filter((p) => isObject(p) && typeof p.id === "string" && typeof p.name === "string")
    .map(({ id, name, updatedAt, board }) => ({
      id,
      name,
      updatedAt: Number(updatedAt) || Date.now(),
      ...(isBoard(board) && { board }),
    }));
}

export function listProjects(): Project[] {
  try {
    return parseProjects(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export const findProject = (id: string) => listProjects().find((p) => p.id === id);

function update(change: (projects: Project[]) => Project[]): Project[] {
  const projects = change(listProjects());
  localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  return projects;
}

/** An id no project in the list has. */
function freshId(taken: Project[]): string {
  let n = Date.now();
  while (taken.some((p) => p.id === `p${n}`)) n++;
  return `p${n}`;
}

export function createProject(name: string): Project[] {
  return update((all) => [
    { id: freshId(all), name: name.trim() || `Untitled ${all.length + 1}`, updatedAt: Date.now() },
    ...all,
  ]);
}

export function renameProject(id: string, name: string): Project[] {
  if (!name.trim()) return listProjects();
  return update((all) => all.map((p) => (p.id === id ? { ...p, name: name.trim(), updatedAt: Date.now() } : p)));
}

export function removeProject(id: string): Project[] {
  return update((all) => all.filter((p) => p.id !== id));
}

/** Adds projects from a file. They get ids of their own, so importing twice makes copies. */
export function importProjects(text: string): Project[] {
  const incoming = parseProjects(text);
  return update((all) => {
    const added: Project[] = [];
    for (const p of incoming) added.push({ ...p, id: freshId([...all, ...added]) });
    return [...added, ...all];
  });
}

/** Keeps a project's board. False when the project is gone, deleted in another tab. */
export function saveBoard(id: string, board: SavedBoard): boolean {
  if (!findProject(id)) return false;
  update((all) => all.map((p) => (p.id === id ? { ...p, board, updatedAt: Date.now() } : p)));
  return true;
}
