import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { nextTick, ref } from "vue";
import type { Pipeline, Registry } from "@legal-blocks/manifest";
import { loadRegistry } from "../../../packages/manifest/src/registry-fs";
import {
  createProject,
  findProject,
  importProjects,
  listProjects,
  removeProject,
  renameProject,
  saveBoard,
  type SavedBoard,
} from "../app/composables/projects/store";
import { withStandardNames } from "../app/composables/projects/standardNames";
import { useSavedBoard } from "../app/composables/projects/useSavedBoard";

const KEY = "legal-blocks:projects";
let stored: Map<string, string>;

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
  });
});

const board = (...modules: string[]): SavedBoard => ({
  pipeline: { version: 1, name: "", nodes: modules.map((module) => ({ id: module, module })), links: [] },
  signInAt: { x: 40, y: 40 },
});
const create = (name: string) => createProject(name)[0]!.id;

describe("projects", () => {
  it("give a board back as it was saved", () => {
    const id = create("Tenancy");
    expect(saveBoard(id, board("ui"))).toBe(true);
    expect(findProject(id)?.board).toEqual(board("ui"));
  });

  it("keep each its own board, and keep it when renamed", () => {
    const [a, b] = [create("A"), create("B")];
    saveBoard(a, board("one"));
    saveBoard(b, board("two"));
    renameProject(a, "  A again ");
    expect(findProject(a)).toMatchObject({ name: "A again", board: board("one") });
    expect(findProject(b)?.board).toEqual(board("two"));
  });

  it("are not brought back by saving a board after they were deleted", () => {
    const id = create("Gone");
    removeProject(id);
    expect(saveBoard(id, board("ui"))).toBe(false);
    expect(listProjects()).toEqual([]);
  });

  it("from before boards were kept still open", () => {
    stored.set(KEY, JSON.stringify([{ id: "p1", name: "Old", updatedAt: 5 }]));
    expect(listProjects()).toEqual([{ id: "p1", name: "Old", updatedAt: 5 }]);
  });

  it("imported twice are copies, each with the board", () => {
    const id = create("Shared");
    saveBoard(id, board("ui"));
    const all = importProjects(stored.get(KEY)!);
    expect(new Set(all.map((p) => p.id)).size).toBe(2);
    expect(all.map((p) => p.board)).toEqual([board("ui"), board("ui")]);
  });

  it("from a file lose a board that is not one, and a file that is no list is refused", () => {
    const [p] = importProjects(JSON.stringify([{ id: "x", name: "Odd", board: { pipeline: {} } }, "nonsense"]));
    expect(p).toMatchObject({ name: "Odd" });
    expect(p).not.toHaveProperty("board");
    expect(listProjects()).toHaveLength(1);
    expect(() => importProjects('{"id":"x"}')).toThrow();
  });
});

describe("the open board", () => {
  let reg: Registry;
  beforeAll(async () => {
    reg = await loadRegistry(fileURLToPath(new URL("../../../registry", import.meta.url)));
  });

  const openBoard = (id: string) => {
    const pipeline = ref<Pipeline>({ version: 1, name: "", nodes: [], links: [] });
    return { pipeline, ...useSavedBoard(id, pipeline, ref({ x: 40, y: 40 }), reg) };
  };

  it("is saved as it changes, without its access token", async () => {
    const id = create("Search");
    const { pipeline } = openBoard(id);
    const token = reg.modules["vue-legal-query-builder"]!.config!.find((f) => f.type === "secret")!.key;
    pipeline.value.nodes.push({ id: "q", module: "vue-legal-query-builder", config: { [token]: "my-token", mode: "guided" } });
    await nextTick();
    expect(findProject(id)?.board?.pipeline.nodes[0]?.config).toEqual({ mode: "guided" });
    expect(stored.get(KEY)).not.toContain("my-token");
    expect(pipeline.value.nodes[0]?.config?.[token]).toBe("my-token");
  });

  it("puts blocks renamed in the past back under their own names", () => {
    const { pipeline } = board("vue-legal-query-builder", "not-a-module");
    for (const node of pipeline.nodes) node.label = "Find cases";
    expect(withStandardNames(pipeline, reg).nodes.map((n) => n.label)).toEqual(["Search documents", "Find cases"]);
  });

  it("says so when it could not be saved", async () => {
    const id = create("Full");
    const { pipeline, saveProblem } = openBoard(id);
    vi.stubGlobal("localStorage", { ...localStorage, setItem: () => { throw new Error("quota"); } });
    pipeline.value.login = true;
    await nextTick();
    expect(saveProblem.value).toMatch(/not saved/);
  });
});
