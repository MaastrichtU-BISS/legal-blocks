// How a block looks like a building brick: its own border colour, and studs
// whose places say what kind of data it takes and makes. An output's studs
// sit where the input studs of every block it feeds sit, so pieces that fit
// look as if they snap together.

import { inject, type InjectionKey } from "vue";
import type { Manifest, Registry } from "@legal-blocks/manifest";

/** How many --block-N colours tokens.css defines. */
export const BLOCK_COLOURS = 11;

/**
 * Where studs can go along an edge, as fractions of it. The middle is left
 * free: on the board the connection dot sits there.
 */
export const STUD_SLOTS = [0.16, 0.32, 0.68, 0.84];

/** Stud places for each data type, the most distinct first. */
const PATTERNS = [[0, 3], [1, 2], [0], [3], [0, 2], [1, 3], [1], [2], [0, 1], [2, 3]];

export interface BlockLook {
  /** A CSS colour for the block's border and studs. */
  colourOf: (id: string) => string;
  /** Where the studs for a data type go, as fractions along the edge. */
  studsOf: (type: string | undefined) => number[];
}

export const inputType = (m: Manifest | undefined) => (m?.inputs?.find((p) => p.required) ?? m?.inputs?.[0])?.type;
export const outputType = (m: Manifest | undefined) => m?.outputs?.[0]?.type;

/**
 * Sign-in takes the first colour; modules the rest in the order of their ids,
 * so each block keeps its colour for as long as the registry stays the same.
 */
export function blockLook(reg: Registry, signIn = "sign-in"): BlockLook {
  const modules = Object.values(reg.modules);
  const ids = [signIn, ...modules.map((m) => m.id).sort()];
  const types = [...new Set(modules.flatMap((m) => [inputType(m), outputType(m)]).filter((t): t is string => !!t))].sort();
  return {
    colourOf: (id) => {
      const i = ids.indexOf(id);
      return i < 0 ? "var(--field-edge)" : `var(--block-${(i % BLOCK_COLOURS) + 1})`;
    },
    studsOf: (type) => {
      if (!type) return [];
      const i = types.indexOf(type);
      return (PATTERNS[(i < 0 ? 0 : i) % PATTERNS.length] ?? []).map((s) => STUD_SLOTS[s]!);
    },
  };
}

export const BLOCK_LOOK: InjectionKey<BlockLook> = Symbol("blockLook");

const PLAIN: BlockLook = { colourOf: () => "var(--field-edge)", studsOf: () => [] };

/** The look Composer provides; plain where nothing provides one. */
export const useBlockLook = () => inject(BLOCK_LOOK, PLAIN);
