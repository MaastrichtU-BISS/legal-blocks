import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import type { Registry } from "@legal-blocks/manifest";
import { loadRegistry } from "../../../packages/manifest/src/registry-fs";
import { blockLook, inputType, outputType } from "../app/composables/blockLook";

let reg: Registry;
beforeAll(async () => {
  reg = await loadRegistry(fileURLToPath(new URL("../../../registry", import.meta.url)));
});

describe("blocks as bricks", () => {
  it("gives every block, Sign-in included, a colour of its own", () => {
    const look = blockLook(reg);
    const colours = ["sign-in", ...Object.keys(reg.modules)].map(look.colourOf);
    expect(new Set(colours).size).toBe(colours.length);
  });

  it("puts a block's output studs where the input studs of what it feeds are", () => {
    const look = blockLook(reg);
    const annotate = reg.modules["legal-annotation-kit"]!;
    const metrics = reg.modules["vue-iaa-metrics"]!;
    const train = reg.modules["vue-legal-ml-builder"]!;
    expect(look.studsOf(outputType(annotate))).toEqual(look.studsOf(inputType(metrics)));
    expect(look.studsOf(outputType(annotate))).not.toEqual(look.studsOf(inputType(train)));
    expect(look.studsOf(undefined)).toEqual([]);
  });

  it("gives each kind of data its own stud places", () => {
    const look = blockLook(reg);
    const types = new Set(Object.values(reg.modules).flatMap((m) => [inputType(m), outputType(m)]).filter(Boolean));
    const places = [...types].map((t) => look.studsOf(t).join(","));
    expect(new Set(places).size).toBe(places.length);
  });
});
