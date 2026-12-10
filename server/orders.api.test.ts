import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { after, before, describe, it } from "node:test";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import express from "express";
import { registerRoutes } from "./routes";

function clientSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...clientSourceFiles(path));
    else if (/\.(ts|tsx)$/.test(name)) files.push(path);
  }
  return files;
}

describe("customer client", () => {
  it("places an order with POST and does not read /api/orders", () => {
    const hits = clientSourceFiles(join(process.cwd(), "client/src")).filter((file) =>
      readFileSync(file, "utf8").includes("/api/orders"),
    );
    assert.deepEqual(
      hits.map((file) => file.slice(process.cwd().length + 1)),
      ["client/src/components/BookingForm.tsx"],
    );
    const source = readFileSync(hits[0], "utf8");
    assert.match(source, /apiRequest\("POST", "\/api\/orders"/);
    assert.doesNotMatch(source, /apiRequest\(\s*"GET"/);
  });
});

describe("order API", () => {
  let server: Server;
  let base = "";
  const adminKey = "test-admin-key";

  before(async () => {
    delete process.env.ADMIN_API_KEY;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    const app = express();
    app.use(express.json());
    server = createServer(app);
    await registerRoutes(server, app);
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const address = server.address() as AddressInfo;
    base = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    if (!server?.listening) return;
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  async function api(path: string, init: RequestInit = {}) {
    const res = await fetch(base + path, init);
    const text = await res.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }
    return { status: res.status, body };
  }

  it("keeps create public and locks list, read, status, and delete", async () => {
    const closedList = await api("/api/orders");
    assert.equal(closedList.status, 503);
    const closedOne = await api("/api/orders/1");
    assert.equal(closedOne.status, 503);
    const closedPatch = await api("/api/orders/1/status", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "cancelled" }),
    });
    assert.equal(closedPatch.status, 503);
    const closedDelete = await api("/api/orders/1", { method: "DELETE" });
    assert.equal(closedDelete.status, 503);

    const created = await api("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        fullName: "Alert Test",
        phone: "(808) 555-0199",
        email: "alert-test@example.com",
        deliveryAddress: "1 Test Way, Honolulu, HI 96815",
        deliveryDate: "2026-12-20",
        pickupDate: "2027-01-03",
        packageName: "Small",
        packagePrice: 1,
        toteCount: 15,
        extraTotes: 0,
        rentalWeeks: 9,
        vacuumSealBags: 0,
        orderNotes: "integration test order",
        totalPrice: 1,
      }),
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const order = created.body as {
      id: number;
      email: string;
      packageName: string;
      toteCount: number;
      deliveryDate: string;
      pickupDate: string;
      totalPrice: number;
      packagePrice: number;
      rentalWeeks: number;
      status: string;
    };
    assert.equal(order.email, "alert-test@example.com");
    assert.equal(order.packageName, "Small");
    assert.equal(order.toteCount, 15);
    assert.equal(order.deliveryDate, "2026-12-20");
    assert.equal(order.pickupDate, "2027-01-03");
    assert.equal(order.totalPrice, 149);
    assert.equal(order.packagePrice, 149);
    assert.equal(order.rentalWeeks, 2);
    assert.equal(order.status, "pending");

    process.env.ADMIN_API_KEY = adminKey;
    const noKey = await api("/api/orders");
    assert.equal(noKey.status, 401);
    const badBearer = await api("/api/orders", {
      headers: { authorization: "Bearer wrong" },
    });
    assert.equal(badBearer.status, 401);
    const badHeader = await api(`/api/orders/${order.id}`, {
      headers: { "x-admin-key": "wrong" },
    });
    assert.equal(badHeader.status, 401);

    const list = await api("/api/orders", {
      headers: { authorization: `Bearer ${adminKey}` },
    });
    assert.equal(list.status, 200);
    assert.ok(Array.isArray(list.body));
    assert.ok((list.body as { id: number; phone: string }[]).some((row) => row.id === order.id && row.phone === "(808) 555-0199"));

    const one = await api(`/api/orders/${order.id}`, {
      headers: { "x-admin-key": adminKey },
    });
    assert.equal(one.status, 200);
    assert.equal((one.body as { email: string }).email, "alert-test@example.com");

    const badStatus = await api(`/api/orders/${order.id}/status`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${adminKey}`,
      },
      body: JSON.stringify({ status: "canceled" }),
    });
    assert.equal(badStatus.status, 400);

    for (const status of ["confirmed", "completed", "cancelled", "pending"] as const) {
      const patched = await api(`/api/orders/${order.id}/status`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${adminKey}`,
        },
        body: JSON.stringify({ status }),
      });
      assert.equal(patched.status, 200, JSON.stringify(patched.body));
      assert.equal((patched.body as { status: string }).status, status);
    }

    const deniedDelete = await api(`/api/orders/${order.id}`, { method: "DELETE" });
    assert.equal(deniedDelete.status, 401);
    const stillThere = await api(`/api/orders/${order.id}`, {
      headers: { authorization: `Bearer ${adminKey}` },
    });
    assert.equal(stillThere.status, 200);

    const removed = await api(`/api/orders/${order.id}`, {
      method: "DELETE",
      headers: { "x-admin-key": adminKey },
    });
    assert.equal(removed.status, 200);
    assert.deepEqual(removed.body, { deleted: true, id: order.id });
    const gone = await api(`/api/orders/${order.id}`, {
      headers: { authorization: `Bearer ${adminKey}` },
    });
    assert.equal(gone.status, 404);
    const removeAgain = await api(`/api/orders/${order.id}`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${adminKey}` },
    });
    assert.equal(removeAgain.status, 404);
    const missingStatus = await api("/api/orders/999999/status", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${adminKey}`,
      },
      body: JSON.stringify({ status: "cancelled" }),
    });
    assert.equal(missingStatus.status, 404);
  });
});
