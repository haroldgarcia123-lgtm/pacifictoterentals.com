import { createTransport } from "nodemailer";
import type { Order } from "@shared/schema";

export interface OutboundMail {
  from: string;
  to: string;
  subject: string;
  text: string;
}

export type MailSender = (message: OutboundMail) => Promise<void>;

export type OrderAlertConfig =
  | {
      ok: true;
      host: string;
      port: number;
      user: string;
      pass: string;
      to: string;
      from: string;
    }
  | { ok: false; reason: string };

export function readOrderAlertConfig(): OrderAlertConfig {
  const user = process.env.SMTP_USER?.trim() ?? "";
  const pass = (process.env.SMTP_PASS ?? "").trim();
  if (!user || !pass) {
    return { ok: false, reason: "SMTP_USER or SMTP_PASS is missing" };
  }

  const portText = process.env.SMTP_PORT?.trim() || "465";
  const port = Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, reason: `SMTP_PORT "${portText}" is not a valid port` };
  }

  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const to = process.env.ORDER_ALERT_TO?.trim() || "pacifictoteco@gmail.com";
  const from = process.env.ORDER_ALERT_FROM?.trim() || user;
  return { ok: true, host, port, user, pass, to, from };
}

export function buildTransportOptions(config: Extract<OrderAlertConfig, { ok: true }>) {
  return {
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  };
}

export function buildOrderAlert(order: Order): { subject: string; text: string } {
  const text = [
    `NEW ORDER #${order.id} - Pacific Tote Co.`,
    ``,
    `Customer: ${order.fullName}`,
    `Phone: ${order.phone}`,
    `Email: ${order.email}`,
    ``,
    `Package: ${order.packageName}`,
    `Totes: ${order.toteCount}${order.extraTotes ? ` + ${order.extraTotes} extra` : ""}`,
    `Rental: ${order.rentalWeeks} weeks`,
    `Vacuum Seal Bags: ${order.vacuumSealBags ? "Yes" : "No"}`,
    ``,
    `Delivery Address: ${order.deliveryAddress}`,
    `Delivery Date: ${order.deliveryDate}`,
    `Pickup Date: ${order.pickupDate}`,
    ``,
    `Total: $${order.totalPrice.toFixed(2)}`,
    `${order.orderNotes ? `\nNotes: ${order.orderNotes}` : ""}`,
    ``,
    `---`,
    `Placed: ${order.createdAt}`,
  ].join("\n");

  return {
    subject: `New Order #${order.id}: ${order.packageName} - ${order.fullName}`,
    text,
  };
}

async function defaultMailSender(message: OutboundMail): Promise<void> {
  const config = readOrderAlertConfig();
  if (!config.ok) {
    throw new Error(config.reason);
  }
  const transporter = createTransport(buildTransportOptions(config));
  await transporter.sendMail({
    from: message.from,
    to: message.to,
    subject: message.subject,
    text: message.text,
  });
}

/**
 * Sends the new-order alert. SMTP failures are logged and never thrown,
 * so creating an order still succeeds when email is down or unconfigured.
 */
export async function sendOrderNotification(
  order: Order,
  send: MailSender = defaultMailSender,
): Promise<void> {
  try {
    const config = readOrderAlertConfig();
    if (!config.ok) {
      console.warn(
        `Order alert email skipped: ${config.reason}. The order was saved. Set SMTP_USER and SMTP_PASS (Gmail app password). Optional: SMTP_HOST, SMTP_PORT, ORDER_ALERT_TO, ORDER_ALERT_FROM.`,
      );
      return;
    }

    const alert = buildOrderAlert(order);
    await send({
      from: config.from,
      to: config.to,
      subject: alert.subject,
      text: alert.text,
    });
    console.log(`Email notification sent for order #${order.id}`);
  } catch (err) {
    console.error("Failed to send email notification:", err);
  }
}
