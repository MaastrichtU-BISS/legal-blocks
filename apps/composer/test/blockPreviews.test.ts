import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { manifests } from "../../../registry/index";
import { previewedBlocks, previewsOf } from "../app/composables/blockPreviews";

const publicDir = fileURLToPath(new URL("../public", import.meta.url));

describe("block previews", () => {
  it.each(previewedBlocks)("%s has one to five screenshots, and every file is there", (id) => {
    const shots = previewsOf(id);
    expect(shots.length).toBeGreaterThan(0);
    expect(shots.length).toBeLessThanOrEqual(5);
    for (const { src } of shots) expect(existsSync(publicDir + src), src).toBe(true);
    expect(readdirSync(`${publicDir}/previews/${id}`)).toHaveLength(shots.length);
  });

  it("belong to blocks that exist", () => {
    const known = ["sign-in", ...manifests.map((m) => (m as { id: string }).id)];
    expect(previewedBlocks.filter((id) => !known.includes(id))).toEqual([]);
  });

  it("are none for a block without screenshots", () => {
    expect(previewsOf("unknown")).toEqual([]);
  });
});
