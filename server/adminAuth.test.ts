import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { NextFunction, Request, Response } from "express";
import { requireAdmin } from "./adminAuth";

const ORIGINAL_KEY = process.env.ADMIN_API_KEY;

afterEach(() => {
  if (ORIGINAL_KEY === undefined) delete process.env.ADMIN_API_KEY;
  else process.env.ADMIN_API_KEY = ORIGINAL_KEY;
});

function invoke(headers: Record<string, string | undefined>, env: string | undefined) {
  if (env === undefined) delete process.env.ADMIN_API_KEY;
  else process.env.ADMIN_API_KEY = env;

  return new Promise<{ status?: number; body?: unknown; next: boolean }>((resolve) => {
    const req = {
      get(name: string) {
        return headers[name.toLowerCase()];
      },
    } as Request;
    const res = {
      statusCode: 200,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(body: unknown) {
        resolve({ status: this.statusCode, body, next: false });
        return this;
      },
    } as Response & { statusCode: number };
    const next: NextFunction = () => resolve({ next: true });
    requireAdmin(req, res, next);
  });
}

describe("requireAdmin", { concurrency: false }, () => {
  it("returns 503 when ADMIN_API_KEY is unset, even if a bearer token is sent", async () => {
    const missing = await invoke({}, undefined);
    assert.equal(missing.status, 503);
    assert.equal(missing.next, false);

    const blank = await invoke({ authorization: "Bearer secret" }, "   ");
    assert.equal(blank.status, 503);
    assert.equal(blank.next, false);

    const withToken = await invoke({ authorization: "Bearer secret" }, undefined);
    assert.equal(withToken.status, 503);
    assert.equal(withToken.next, false);
  });

  it("returns 401 for a missing or wrong key and accepts bearer or x-admin-key", async () => {
    const missing = await invoke({}, "correct-key");
    assert.equal(missing.status, 401);

    const wrongBearer = await invoke({ authorization: "Bearer nope" }, "correct-key");
    assert.equal(wrongBearer.status, 401);

    const wrongHeader = await invoke({ "x-admin-key": "nope" }, "correct-key");
    assert.equal(wrongHeader.status, 401);

    const longer = await invoke({ authorization: "Bearer correct-key-and-more" }, "correct-key");
    assert.equal(longer.status, 401);

    const bearer = await invoke({ authorization: "bearer correct-key" }, "correct-key");
    assert.equal(bearer.next, true);

    const header = await invoke({ "x-admin-key": "  correct-key  " }, "correct-key");
    assert.equal(header.next, true);
  });
});
