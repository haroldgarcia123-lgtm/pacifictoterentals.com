import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { Order } from "@shared/schema";
import {
  buildOrderAlert,
  buildTransportOptions,
  readOrderAlertConfig,
  sendOrderNotification,
} from "./orderAlert";

const SMTP_KEYS = [
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "ORDER_ALERT_TO",
  "ORDER_ALERT_FROM",
] as const;

const ORIGINAL_ENV = Object.fromEntries(SMTP_KEYS.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of SMTP_KEYS) {
    const prior = ORIGINAL_ENV[key];
    if (prior === undefined) delete process.env[key];
    else process.env[key] = prior;
  }
});

function sampleOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 7,
    fullName: "Aloha Tester",
    phone: "(808) 555-0100",
    email: "aloha@example.com",
    deliveryAddress: "123 Aloha St, Honolulu, HI 96815",
    deliveryDate: "2026-05-01",
    pickupDate: "2026-05-15",
    packageName: "Medium",
    packagePrice: 229,
    toteCount: 30,
    extraTotes: 2,
    rentalWeeks: 2,
    vacuumSealBags: 1,
    orderNotes: "Gate code 1234",
    totalPrice: 284,
    status: "pending",
    createdAt: "2026-04-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("order alert email", { concurrency: false }, () => {
  it("keeps the order number, package, customer, price, dates, and notes", () => {
    const alert = buildOrderAlert(sampleOrder());
    assert.equal(alert.subject, "New Order #7: Medium - Aloha Tester");
    assert.match(alert.text, /NEW ORDER #7 - Pacific Tote Co\./);
    assert.match(alert.text, /Customer: Aloha Tester/);
    assert.match(alert.text, /Phone: \(808\) 555-0100/);
    assert.match(alert.text, /Email: aloha@example.com/);
    assert.match(alert.text, /Package: Medium/);
    assert.match(alert.text, /Totes: 30 \+ 2 extra/);
    assert.match(alert.text, /Delivery Date: 2026-05-01/);
    assert.match(alert.text, /Pickup Date: 2026-05-15/);
    assert.match(alert.text, /Total: \$284\.00/);
    assert.match(alert.text, /Notes: Gate code 1234/);
    assert.match(alert.text, /Vacuum Seal Bags: Yes/);

    const plain = buildOrderAlert(sampleOrder({ extraTotes: 0, vacuumSealBags: 0, orderNotes: null }));
    assert.equal(plain.text.includes("extra"), false);
    assert.match(plain.text, /Vacuum Seal Bags: No/);
    assert.equal(plain.text.includes("Notes:"), false);
  });

  it("uses Gmail defaults and skips cleanly when SMTP credentials are missing", async () => {
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.ORDER_ALERT_TO;
    delete process.env.ORDER_ALERT_FROM;
    process.env.SMTP_USER = "sender@gmail.com";
    process.env.SMTP_PASS = "app-password";

    const config = readOrderAlertConfig();
    assert.equal(config.ok, true);
    if (!config.ok) return;
    assert.equal(config.host, "smtp.gmail.com");
    assert.equal(config.port, 465);
    assert.equal(config.to, "pacifictoteco@gmail.com");
    assert.equal(config.from, "sender@gmail.com");
    assert.equal(buildTransportOptions(config).secure, true);

    process.env.SMTP_PORT = "587";
    process.env.SMTP_HOST = "smtp.example.com";
    process.env.ORDER_ALERT_TO = "desk@example.com";
    process.env.ORDER_ALERT_FROM = "orders@example.com";
    const custom = readOrderAlertConfig();
    assert.equal(custom.ok, true);
    if (!custom.ok) return;
    assert.equal(custom.host, "smtp.example.com");
    assert.equal(custom.port, 587);
    assert.equal(custom.to, "desk@example.com");
    assert.equal(custom.from, "orders@example.com");
    assert.equal(buildTransportOptions(custom).secure, false);

    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    const warnings: unknown[][] = [];
    const originalWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      warnings.push(args);
    };
    let called = false;
    try {
      await sendOrderNotification(sampleOrder(), async () => {
        called = true;
      });
    } finally {
      console.warn = originalWarn;
    }
    assert.equal(called, false);
    assert.match(String(warnings[0]?.[0]), /SMTP_USER or SMTP_PASS is missing/);
  });

  it("logs an SMTP failure and still resolves", async () => {
    process.env.SMTP_USER = "sender@gmail.com";
    process.env.SMTP_PASS = "app-password";
    const errors: unknown[][] = [];
    const originalError = console.error;
    console.error = (...args: unknown[]) => {
      errors.push(args);
    };
    try {
      await sendOrderNotification(sampleOrder(), async () => {
        throw new Error("smtp down");
      });
    } finally {
      console.error = originalError;
    }
    assert.match(String(errors[0]?.[0]), /Failed to send email notification/);
  });
});
