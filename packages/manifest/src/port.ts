// A port: one named connection point on a block.

/**
 * One named connection point carrying a versioned data type such as
 * "corpus@1". Two ports may be connected when their types are equal, or when
 * an adapter is registered for the pair.
 */
export interface Port {
  name: string;
  type: string;
  required?: boolean;
  /** Other types this input also reads, such as annotated tasks as well as documents. */
  alsoAccepts?: string[];
  /**
   * What the platform stores of an output. "request" keeps what was asked,
   * never what came back: a search can find thousands of cases, and the next
   * block reads them straight from the page. Running a kept request again gets
   * whatever is current, which is the point. Absent: the block stores its own
   * work, as an import does.
   */
  keep?: "request";
}

/** Whether a module's output is kept as the request that made it. */
export function keepsRequest(m: { outputs?: Port[] } | undefined): boolean {
  return (m?.outputs ?? []).some((p) => p.keep === "request");
}
