const CUSTOMER_FIELDS = ["fullName", "phone", "email", "deliveryAddress", "orderNotes"] as const;

function isOrderRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if ("packageName" in record) return true;
  return CUSTOMER_FIELDS.some((key) => key in record);
}

/** API logs keep the order id and package. Customer contact details stay out of the log line. */
export function redactForLog(body: unknown): unknown {
  if (Array.isArray(body)) return body.map((entry) => redactForLog(entry));
  if (!isOrderRecord(body)) return body;
  const summary: { id?: unknown; packageName?: unknown } = {};
  if ("id" in body) summary.id = body.id;
  if ("packageName" in body) summary.packageName = body.packageName;
  return summary;
}
