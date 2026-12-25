import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, existsSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";

const CLI = resolve(__dirname, "../../dist/cli/index.js");

describe("axint templates", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = resolve(
      tmpdir(),
      `axint-templates-cli-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    );
    mkdirSync(tmpDir, { recursive: true });
  });

  afterEach(() => {
    if (existsSync(tmpDir)) {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("lists bundled templates in human-readable form", () => {
    const result = spawnSync("node", [CLI, "templates"], {
      cwd: tmpDir,
      encoding: "utf-8",
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("bundled templates");
    expect(result.stdout).toContain("create-event");
    expect(result.stdout).toContain("Usage: axint init --template <name>");
  });

  it("outputs bundled templates as JSON with --json", () => {
    const result = spawnSync("node", [CLI, "templates", "--json"], {
      cwd: tmpDir,
      encoding: "utf-8",
    });

    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout) as Array<{
      name: string;
      description: string;
    }>;
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed.length).toBeGreaterThan(0);
    expect(parsed.some((t) => t.name === "create-event")).toBe(true);
    for (const template of parsed) {
      expect(typeof template.name).toBe("string");
      expect(typeof template.description).toBe("string");
    }
  });

  it("exports a template source to stdout with --export", () => {
    const result = spawnSync("node", [CLI, "templates", "--export", "create-event"], {
      cwd: tmpDir,
      encoding: "utf-8",
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("defineIntent");
  });

  it("writes an exported template to a nested file path with --export-to", () => {
    const stdoutExport = spawnSync(
      "node",
      [CLI, "templates", "--export", "create-event"],
      {
        cwd: tmpDir,
        encoding: "utf-8",
      }
    );
    expect(stdoutExport.status).toBe(0);

    const outPath = join(tmpDir, "nested", "dir", "create-event.ts");
    const fileExport = spawnSync(
      "node",
      [CLI, "templates", "--export", "create-event", "--export-to", outPath],
      {
        cwd: tmpDir,
        encoding: "utf-8",
      }
    );

    expect(fileExport.status).toBe(0);
    expect(fileExport.stdout).toContain('Exported "create-event"');
    expect(existsSync(outPath)).toBe(true);
    expect(readFileSync(outPath, "utf-8").trim()).toBe(stdoutExport.stdout.trim());
  });

  it("exits non-zero for an unknown template name", () => {
    const result = spawnSync("node", [CLI, "templates", "--export", "does-not-exist"], {
      cwd: tmpDir,
      encoding: "utf-8",
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Unknown template "does-not-exist"');
  });
});
