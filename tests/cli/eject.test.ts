import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  rmSync,
  writeFileSync,
  existsSync,
  readdirSync,
  readFileSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";

const CLI = resolve(__dirname, "../../dist/cli/index.js");

const VALID_INTENT = `
import { defineIntent, param } from "@axint/sdk";

export default defineIntent({
  name: "SendNote",
  title: "Send Note",
  description: "Sends a short note to a recipient",
  params: {
    recipient: param.string("Recipient name"),
    message: param.string("Note body"),
  },
  perform: async ({ recipient, message }) => {
    return { delivered: true };
  },
});
`;

const INVALID_INTENT = `
export const notAnIntent = 42;
`;

describe("axint eject", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = resolve(
      tmpdir(),
      `axint-eject-cli-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    );
    mkdirSync(tmpDir, { recursive: true });
  });

  afterEach(() => {
    if (existsSync(tmpDir)) {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("ejects a valid intent to standalone Swift in the output directory", () => {
    const intentFile = join(tmpDir, "send-note.ts");
    const outDir = join(tmpDir, "ejected");
    writeFileSync(intentFile, VALID_INTENT, "utf-8");

    const result = spawnSync("node", [CLI, "eject", intentFile, "-o", outDir], {
      cwd: tmpDir,
      encoding: "utf-8",
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Ejected");
    expect(result.stdout).toContain("Swift");

    const files = readdirSync(outDir);
    const swiftFile = files.find((f) => f.endsWith(".swift"));
    expect(swiftFile).toBeDefined();

    const swiftSource = readFileSync(join(outDir, swiftFile!), "utf-8");
    expect(swiftSource).toContain("import AppIntents");
    expect(swiftSource).toContain("SendNote");
  });

  it("writes an XCTest file alongside Swift when --include-tests is passed", () => {
    const intentFile = join(tmpDir, "send-note.ts");
    const outDir = join(tmpDir, "ejected-with-tests");
    writeFileSync(intentFile, VALID_INTENT, "utf-8");

    const result = spawnSync(
      "node",
      [CLI, "eject", intentFile, "-o", outDir, "--include-tests"],
      {
        cwd: tmpDir,
        encoding: "utf-8",
      }
    );

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("XCTest file");

    const files = readdirSync(outDir);
    const testFile = files.find((f) => f.endsWith("Tests.swift"));
    expect(testFile).toBeDefined();
    expect(readFileSync(join(outDir, testFile!), "utf-8")).toContain("XCTest");
  });

  it("exits non-zero when the input file does not exist", () => {
    const missingFile = join(tmpDir, "missing.ts");
    const result = spawnSync("node", [CLI, "eject", missingFile], {
      cwd: tmpDir,
      encoding: "utf-8",
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Cannot read file");
  });

  it("exits non-zero with diagnostics when the input file is not a valid intent", () => {
    const invalidFile = join(tmpDir, "invalid.ts");
    const outDir = join(tmpDir, "should-not-write");
    writeFileSync(invalidFile, INVALID_INTENT, "utf-8");

    const result = spawnSync("node", [CLI, "eject", invalidFile, "-o", outDir], {
      cwd: tmpDir,
      encoding: "utf-8",
    });

    expect(result.status).toBe(1);
    expect(result.stderr.length).toBeGreaterThan(0);
    expect(existsSync(outDir)).toBe(false);
  });
});
