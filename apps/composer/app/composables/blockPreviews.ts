// The screenshots behind each block's Preview button. Which there are, in what
// order and what each shows is in registry/previews.json, by block id; a file
// is public/previews/<block id>/<shot>.webp. At most five a block: a gallery is
// a glance at what the block looks like, not its manual.

import shots from "@registry/previews.json";

export interface Preview {
  src: string;
  /** A few words naming the picture. */
  title: string;
  /** What the picture shows: the sentence under its title, and its text for whoever cannot see it. */
  alt: string;
}

const SHOTS: Record<string, Record<string, { title: string; shows: string }>> = shots;

/** A block's screenshots, or none when it has not been photographed. */
export function previewsOf(id: string): Preview[] {
  return Object.entries(SHOTS[id] ?? {}).map(([shot, { title, shows }]) => ({
    src: `/previews/${id}/${shot}.webp`,
    title,
    alt: shows,
  }));
}

export const previewedBlocks = Object.keys(SHOTS);
