import { beforeAll, describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { fileURLToPath } from "node:url";
import { parsePipeline, type Registry } from "@legal-blocks/manifest";
import { loadRegistry } from "@legal-blocks/manifest/fs";
import { buildExport, exportFilename } from "../src/index.js";

const REGISTRY_DIR = fileURLToPath(new URL("../../../registry", import.meta.url));
const PLATFORM = "ghcr.io/example/legal-blocks-platform:1.2.3";
const IAA = "ghcr.io/example/lawnotation-iaa:1.2.3";
const ML = "ghcr.io/example/legal-blocks-ml:1.2.3";

let reg: Registry;
beforeAll(async () => {
  reg = await loadRegistry(REGISTRY_DIR);
});

/** A stored platform with agreement metrics — so it needs the sidecar. */
const workspace = `{"version":1,"name":"My workspace","kind":"workspace","nodes":[
  {"id":"import1","module":"vue-legal-docs-import"},
  {"id":"annot1","module":"legal-annotation-kit"},
  {"id":"iaa1","module":"vue-iaa-metrics"}]}`;

/** A workspace where students train models. */
const training = `{"version":1,"name":"Train","kind":"workspace","login":true,"nodes":[
  {"id":"import1","module":"vue-legal-docs-import"},
  {"id":"ml1","module":"vue-legal-ml-builder"}]}`;

/** Training, and publishing what was trained to Zenodo itself. */
const publishing = `{"version":1,"name":"Publish","kind":"workspace","login":true,"nodes":[
  {"id":"import1","module":"vue-legal-docs-import"},
  {"id":"ml1","module":"vue-legal-ml-builder"},
  {"id":"pub1","module":"vue-fair-publisher","config":{"repository":"https://zenodo.org","community":"legal-nlp"}}]}`;

/** Search and view: no storage, no agreement service, and a token. */
const searching = `{"version":1,"name":"Find cases","kind":"pipeline","nodes":[
  {"id":"search1","module":"vue-legal-query-builder",
   "config":{"api_token":"secret-value","api_base_url":"https://example.invalid"}},
  {"id":"viz1","module":"vue-legal-docs-visualizer"}]}`;

function build(body: string): Record<string, string> {
  const zip = buildExport({
    pipeline: parsePipeline(body, reg),
    registry: reg,
    platformImage: PLATFORM,
    iaaImage: IAA,
    mlImage: ML,
  });
  const out: Record<string, string> = {};
  for (const [name, bytes] of Object.entries(unzipSync(zip))) out[name] = strFromU8(bytes);
  return out;
}

describe("what an export contains", () => {
  it("is a compose file and the pipeline, not a program", () => {
    const files = build(workspace);
    expect(Object.keys(files).sort()).toEqual([
      "README.txt",
      "docker-compose.yml",
      "pipeline.json",
    ]);
  });

  it("names the images it was built with", () => {
    const compose = build(workspace)["docker-compose.yml"]!;
    expect(compose).toContain(`image: ${PLATFORM}`);
    expect(compose).toContain(`image: ${IAA}`);
  });

  // The agreement service is a whole extra container. A platform that never
  // computes agreement should not make somebody pull and run one.
  it("only ships the agreement service when the pipeline uses it", () => {
    expect(build(searching)["docker-compose.yml"]).not.toContain("agreement");
    expect(build(workspace)["docker-compose.yml"]).toContain("agreement:");
  });

  // The ML stack is four containers and a 2 GB image. Nobody who never trains
  // a model should pull it.
  it("only ships the ML service when a module uses it", () => {
    expect(build(workspace)["docker-compose.yml"]).not.toMatch(/\bml/);
    const compose = build(training)["docker-compose.yml"]!;
    for (const service of ["ml:", "ml-worker:", "ml-postgres:", "ml-redis:"]) {
      expect(compose).toContain(`\n  ${service}\n`);
    }
    expect(compose).toContain(`image: ${ML}`);
    expect(compose).toContain("command: worker");
    expect(compose).toContain("LEGAL_BLOCKS_ML_URL: http://ml:8001");
  });

  // Where to publish is the ML service's setting, not the page's.
  it("hands the publishing settings to the ML service", () => {
    const mlBlock = (compose: string) => compose.slice(compose.indexOf("\n  ml:\n"), compose.indexOf("\n  ml-worker:"));
    const chosen = mlBlock(build(publishing)["docker-compose.yml"]!);
    expect(chosen).toContain('PUBLISHING_ZENODO_URL: "https://zenodo.org"');
    expect(chosen).toContain('PUBLISHING_COMMUNITY: "legal-nlp"');

    const defaulted = mlBlock(build(publishing.replace(/,"config":\{[^}]*\}/, ""))["docker-compose.yml"]!);
    expect(defaulted).toContain('PUBLISHING_ZENODO_URL: "https://sandbox.zenodo.org"');
    expect(defaulted).not.toContain("PUBLISHING_COMMUNITY");
    expect(mlBlock(build(training)["docker-compose.yml"]!)).not.toContain("PUBLISHING_");
  });

  // The secret the platform signs with is the one thing of the platform's the
  // ML containers see, and they may only read it.
  it("shares only the signing secret with the ML containers, read-only", () => {
    const compose = build(training)["docker-compose.yml"]!;
    expect(compose).toContain("- ml-secret:/app/ml-secret\n");
    const mlBlock = compose.slice(compose.indexOf("\n  ml:\n"), compose.indexOf("\n  ml-worker:"));
    expect(mlBlock).toContain("- ml-secret:/run/ml-secret:ro");
    expect(mlBlock).not.toContain("- data:/app/data");
    expect(mlBlock).not.toContain("pipeline.json");
    expect(compose).toMatch(/\nvolumes:\n {2}data:\n {2}ml-secret:/);
  });

  it("refuses to name no image for a pipeline that trains models", () => {
    expect(() =>
      buildExport({
        pipeline: parsePipeline(training, reg),
        registry: reg,
        platformImage: PLATFORM,
        iaaImage: IAA,
      }),
    ).toThrow(/ML service image/);
  });

  // The platform has no login, so anything that can reach the port can read
  // and write everyone's work.
  it("publishes the platform on localhost only, and the sidecar not at all", () => {
    const compose = build(workspace)["docker-compose.yml"]!;
    expect(compose).toContain('"127.0.0.1:7777:7777"');
    // One ports: block, belonging to the platform.
    expect(compose.match(/ports:/g)).toHaveLength(1);
    expect(build(training)["docker-compose.yml"]!.match(/ports:/g)).toHaveLength(1);
  });

  // Two exports of a platform with the same name are two platforms. Compose
  // derives the volume's real name from the project name, so if that is just
  // the platform's name they get one volume between them and, silently, one
  // database — which is what happened, and what a folder-per-export could not
  // do back when data lived in ./data.
  it("gives two exports of the same platform separate storage", () => {
    const first = build(workspace)["docker-compose.yml"] ?? "";
    const second = build(workspace)["docker-compose.yml"] ?? "";

    const project = (compose: string) => /\nname: (\S+)/.exec(compose)?.[1];
    expect(project(first)).toBeDefined();
    expect(project(first)).not.toBe(project(second));

    // And the name still says which platform it is, because the recipient
    // reads it in `docker ps`.
    expect(project(first)).toMatch(/^my-workspace-/);
  });

  // A named volume, not a bind mount. Docker gives a fresh volume the
  // ownership of /app/data in the image; a bind mount is created root-owned by
  // the daemon on Linux and the platform cannot write its database into it.
  // Declaring the volume matters as much as using it — compose rejects the
  // file otherwise, so the two assertions are one behaviour.
  it("keeps work in a volume Docker owns, and declares it", () => {
    const compose = build(workspace)["docker-compose.yml"] ?? "";
    expect(compose).toContain("- data:/app/data");
    expect(compose).not.toContain("./data:");
    expect(compose).toMatch(/\nvolumes:\n {2}data:/);
  });

  it("separates credentials, and mounts them only when they exist", () => {
    const withToken = build(searching);
    expect(withToken["credentials.json"]).toContain("secret-value");
    expect(withToken["pipeline.json"]).not.toContain("secret-value");
    expect(withToken["docker-compose.yml"]).toContain("credentials.json:/app/credentials.json:ro");
    expect(withToken["README.txt"]).toContain("credentials.json");

    // Compose creates a directory where a bind source is missing, so an
    // unconditional mount is worse than no mount.
    expect(build(workspace)["docker-compose.yml"]).not.toContain("credentials.json");
  });

  it("tells the reader where work goes", () => {
    const readme = build(workspace)["README.txt"] ?? "";
    expect(readme).toContain("saved as you go");
    // The destructive one has to be named, because "down" and "down -v" are
    // one keystroke apart and only one of them keeps the work.
    expect(readme).toContain("docker compose down -v");
    expect(readme).toContain("docker compose cp platform:/app/data");
    expect(readme).toContain("TEST MODE: NOT READY FOR REAL USERS");
    // And it must not still promise a folder the export no longer has.
    expect(readme).not.toContain('"data" folder');

    // A design saved without a database gets one now, and says so.
    expect(build(searching)["README.txt"]).toContain("saved as you go");
  });

  it("explains signing in only when the platform asks for it", () => {
    expect(build(workspace)["README.txt"]).not.toContain("SIGNING IN");
    const withLogin = workspace.replace('"kind":"workspace"', '"kind":"workspace","login":true');
    expect(build(withLogin)["README.txt"]).toContain("owns the platform");
    expect(build(withLogin)["README.txt"]).not.toContain("TEST MODE");
  });

  it("lists the steps in the order they run", () => {
    expect(build(searching)["README.txt"]).toMatch(/1\. .*\n\s*2\. /);
  });
});

describe("the filename", () => {
  it("is safe", () => {
    expect(exportFilename("My workspace")).toBe("my-workspace.zip");
    expect(exportFilename("  Trim  me  ")).toBe("trim--me.zip");
    expect(exportFilename("!!!")).toBe("platform.zip");
    // Dropped rather than replaced, so a path separator cannot survive.
    expect(exportFilename("Ünïcödé/paths")).toBe("ncdpaths.zip");
  });
});
