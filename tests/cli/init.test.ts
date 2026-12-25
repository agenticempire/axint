import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, existsSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";

const CLI = resolve(__dirname, "../../dist/cli/index.js");

describe("axint init", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = resolve(
      tmpdir(),
      `axint-init-cli-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    );
    mkdirSync(tmpDir, { recursive: true });
  });

  afterEach(() => {
    if (existsSync(tmpDir)) {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("scaffolds a default project with --no-install", () => {
    const projectDir = join(tmpDir, "demo-app");

    const result = spawnSync("node", [CLI, "init", projectDir, "--no-install"], {
      cwd: tmpDir,
      encoding: "utf-8",
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("project ready");
    expect(result.stdout).toContain("npm install");
    expect(result.stdout).toContain("npm run compile");

    expect(existsSync(join(projectDir, "package.json"))).toBe(true);
    expect(existsSync(join(projectDir, "intents", "create-event.ts"))).toBe(true);
    expect(existsSync(join(projectDir, ".vscode", "mcp.json"))).toBe(true);

    const pkg = JSON.parse(readFileSync(join(projectDir, "package.json"), "utf-8")) as {
      name: string;
    };
    expect(pkg.name).toBe("demo-app");
  });

  it("supports custom --template and --name options", () => {
    const projectDir = join(tmpDir, "custom-dir");

    const result = spawnSync(
      "node",
      [
        CLI,
        "init",
        projectDir,
        "--template",
        "send-message",
        "--name",
        "messenger-intents",
        "--no-install",
      ],
      {
        cwd: tmpDir,
        encoding: "utf-8",
      }
    );

    expect(result.status).toBe(0);
    expect(existsSync(join(projectDir, "intents", "send-message.ts"))).toBe(true);

    const pkg = JSON.parse(readFileSync(join(projectDir, "package.json"), "utf-8")) as {
      name: string;
    };
    expect(pkg.name).toBe("messenger-intents");
  });

  it("exits non-zero when --template specifies an unknown template", () => {
    const projectDir = join(tmpDir, "bad-template");

    const result = spawnSync(
      "node",
      [CLI, "init", projectDir, "--template", "not-a-real-template", "--no-install"],
      {
        cwd: tmpDir,
        encoding: "utf-8",
      }
    );

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("error:");
  });

  it("initializes an existing Apple project with --apple-project", () => {
    const appleDir = join(tmpDir, "ExistingAppleApp");
    mkdirSync(appleDir, { recursive: true });

    const first = spawnSync(
      "node",
      [CLI, "init", appleDir, "--apple-project", "--agent", "claude", "--mode", "local"],
      {
        cwd: tmpDir,
        encoding: "utf-8",
      }
    );

    expect(first.status).toBe(0);
    expect(first.stdout).toContain("existing Apple project ready");
    expect(first.stdout).toContain("axint agent advice");

    // Re-running with --force succeeds cleanly
    const second = spawnSync(
      "node",
      [
        CLI,
        "init",
        appleDir,
        "--apple-project",
        "--agent",
        "claude",
        "--mode",
        "local",
        "--force",
      ],
      {
        cwd: tmpDir,
        encoding: "utf-8",
      }
    );

    expect(second.status).toBe(0);
    expect(second.stdout).toContain("existing Apple project ready");
  });

  it("rejects an invalid --agent choice on --apple-project", () => {
    const appleDir = join(tmpDir, "InvalidAgentApp");
    mkdirSync(appleDir, { recursive: true });

    const result = spawnSync(
      "node",
      [CLI, "init", appleDir, "--apple-project", "--agent", "invalid-agent"],
      {
        cwd: tmpDir,
        encoding: "utf-8",
      }
    );

    expect(result.status).not.toBe(0);
    expect(result.stderr.length).toBeGreaterThan(0);
  });
});
