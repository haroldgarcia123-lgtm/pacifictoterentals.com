import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { ensureDatabaseDirectory, resolveDatabasePath } from "./databasePath";

describe("database path", () => {
  it("defaults to ./data.db when DATABASE_PATH is unset or blank", () => {
    assert.equal(resolveDatabasePath(undefined), "./data.db");
    assert.equal(resolveDatabasePath(""), "./data.db");
    assert.equal(resolveDatabasePath("   "), "./data.db");
  });

  it("uses DATABASE_PATH and creates a missing parent directory", () => {
    assert.equal(resolveDatabasePath("/var/data/data.db"), "/var/data/data.db");
    const root = mkdtempSync(join(tmpdir(), "ptr-db-"));
    const databasePath = join(root, "nested", "data.db");
    try {
      ensureDatabaseDirectory(databasePath);
      assert.equal(existsSync(join(root, "nested")), true);
      assert.equal(existsSync(databasePath), false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
