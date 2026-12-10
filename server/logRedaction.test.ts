import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { redactForLog } from "./logRedaction";

describe("order log redaction", () => {
  it("logs id and package only for an order or a list of orders", () => {
    const order = {
      id: 4,
      fullName: "Aloha Tester",
      phone: "(808) 555-0100",
      email: "aloha@example.com",
      deliveryAddress: "123 Aloha St",
      orderNotes: "Gate code 1234",
      packageName: "Medium",
      totalPrice: 229,
    };
    assert.deepEqual(redactForLog(order), { id: 4, packageName: "Medium" });
    assert.deepEqual(redactForLog([order]), [{ id: 4, packageName: "Medium" }]);
    assert.equal(JSON.stringify(redactForLog(order)).includes("555-0100"), false);
    assert.equal(JSON.stringify(redactForLog(order)).includes("aloha@example.com"), false);
  });

  it("leaves non-order API payloads unchanged", () => {
    assert.deepEqual(redactForLog({ error: "Unauthorized" }), { error: "Unauthorized" });
    assert.deepEqual(redactForLog({ deleted: true, id: 1 }), { deleted: true, id: 1 });
  });
});
