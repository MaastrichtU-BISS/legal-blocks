// What this platform is: its module catalogue and the pipeline it runs.

import type { Pipeline, Registry } from "@legal-blocks/manifest";
import { json, post } from "./http";

export async function getRegistry(): Promise<Registry> {
  return json(await fetch("/api/registry"), "loading module registry");
}

export async function getPipeline(): Promise<Pipeline | null> {
  const res = await fetch("/api/pipeline");
  if (res.status === 404) return null;
  return json(res, "loading pipeline");
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

export async function getUsers(): Promise<User[]> {
  return json(await fetch("/api/users"), "loading users");
}

/** Who is signed in, or undefined when this platform has no sign-in. */
export async function signedInId(): Promise<number | undefined> {
  const state = await json<{ user?: { id: number } | null }>(
    await fetch("/api/auth/state"),
    "checking who is signed in",
  );
  return state.user?.id;
}

/** Adds a made-up person to act as. Test mode only: a platform without sign-in. */
export function addPerson(name: string): Promise<User> {
  return post("/api/users", { name }, "adding a person");
}

/**
 * Who this page acts as, in test mode. A cookie rather than a header, so
 * every request a module makes carries it without knowing about it.
 */
export function actAs(id: number): void {
  document.cookie = `lb-acting-as=${id}; path=/; SameSite=Strict`;
}
