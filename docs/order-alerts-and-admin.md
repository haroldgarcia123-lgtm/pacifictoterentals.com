# Order alerts and admin order access

This is the operator setup for new-order email and for listing, updating, and deleting orders. Customer booking is unchanged: the website posts to `POST /api/orders` and shows the confirmation from that response.

## Environment variables

Set these on the Render web service. Do not commit them and do not put `ADMIN_API_KEY` in the website.

| Variable | Required | Default |
| --- | --- | --- |
| `SMTP_USER` | Yes, to send mail | none |
| `SMTP_PASS` | Yes, to send mail | none (Gmail app password) |
| `SMTP_HOST` | No | `smtp.gmail.com` |
| `SMTP_PORT` | No | `465` (SSL). Use `587` for STARTTLS. |
| `ORDER_ALERT_TO` | No | `pacifictoteco@gmail.com` |
| `ORDER_ALERT_FROM` | No | `SMTP_USER` |
| `ADMIN_API_KEY` | Yes, to read or manage orders | none. Routes stay closed. |

Harold needs these three set before alerts and admin access work:

- `SMTP_USER` — the Gmail address that sends the alert
- `SMTP_PASS` — that account's app password
- `ADMIN_API_KEY` — a long random secret, for example the output of `openssl rand -hex 32`

Leave the others unset unless you want a different inbox, sender, host, or port. The alert recipient is only `ORDER_ALERT_TO`. It is not hardcoded.

If `SMTP_USER` or `SMTP_PASS` is missing, the server logs a warning and still saves the order. If Gmail rejects the message, the server logs the error and the customer's order request still succeeds.

Mail is sent with nodemailer. That package needs Node.js 20 or newer. This repo was checked on Node.js 22. If the Render service is pinned to an older Node version, set it to 20 or newer before deploying.

If `ADMIN_API_KEY` is missing, `GET`, `PATCH`, and `DELETE` on `/api/orders` return **503**. They never become public. A wrong or missing key, when the variable is set, returns **401**.

## Gmail app password

1. Use the Google account that will send the mail. That address is `SMTP_USER`. `ORDER_ALERT_FROM` should be that same address, or a "Send mail as" alias on that account. Gmail rejects a From address the account is not allowed to use.
2. Turn on 2-Step Verification: <https://myaccount.google.com/signinoptions/two-step-verification>
3. Create an app password: <https://myaccount.google.com/apppasswords>
   - If that page is unavailable, 2-Step Verification is off, or a Google Workspace admin has disabled app passwords.
   - Choose Mail, and Other. Name it `Pacific Tote Render`.
   - Google shows 16 characters in four groups. Copy them and delete the spaces. That string is `SMTP_PASS`. It is not the normal Gmail password.

## Render

1. Open the Render dashboard and select the web service for this site.
2. Go to **Environment**.
3. Add `SMTP_USER`, `SMTP_PASS`, and `ADMIN_API_KEY`. Add `ORDER_ALERT_TO` only if the inbox should not be `pacifictoteco@gmail.com`.
4. Save. Render redeploys.

After a new order, the logs should say `Email notification sent for order #…`. If SMTP is unset, they say `Order alert email skipped`. A Gmail login failure is logged as `Failed to send email notification` and the order is still stored.

## Endpoints

`POST /api/orders` is public. The booking form uses it. The JSON response includes the saved order (id, package, dates, total, and the contact details the customer just submitted). The confirmation screen reads that response. It does not call the GET routes.

These routes require the admin key, sent as either header:

- `Authorization: Bearer <ADMIN_API_KEY>`
- `x-admin-key: <ADMIN_API_KEY>`

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/api/orders` | Every order, including phone, email, and address |
| `GET` | `/api/orders/:id` | One order |
| `PATCH` | `/api/orders/:id/status` | Body `{ "status": "pending" }`, `"confirmed"`, `"cancelled"`, or `"completed"` |
| `DELETE` | `/api/orders/:id` | Deletes that order. `{ "deleted": true, "id": 1 }` |

`cancelled` is spelled with two L's. Any other status is `400`. An unknown id is `404`.

Replace the host below with the live site if it differs.

```bash
# List orders
curl -H "Authorization: Bearer $ADMIN_API_KEY" \
  https://pacifictoterentals.com/api/orders

# Mark order 1 confirmed
curl -X PATCH \
  -H "Authorization: Bearer $ADMIN_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"status":"confirmed"}' \
  https://pacifictoterentals.com/api/orders/1/status

# Delete test order 1
curl -X DELETE \
  -H "x-admin-key: $ADMIN_API_KEY" \
  https://pacifictoterentals.com/api/orders/1
```

Treat `ADMIN_API_KEY` like a password. Anyone who has it can read every customer's phone, email, and address, and can delete orders.

## Will orders survive a redeploy?

No. Not with the current setup.

- There is no `render.yaml`, Dockerfile, or other config in this repo that mounts a Render persistent disk.
- SQLite is always `./data.db` in the service working directory (`server/db.ts`). There is no environment variable that points it somewhere else.
- Render web service disks are ephemeral. A deploy replaces the instance and drops files written at runtime.
- `data.db` is not in git. `data.db-wal` and `data.db-shm` are committed, but those sidecar files do not restore orders into a new empty database.

Orders that exist only on the running Render instance, including a test order, are gone the next time Render deploys or replaces that instance. The alert email is the copy that survives.

This repo cannot see the Render dashboard. A disk added only in the dashboard would still be unused, because the app never writes to a mount path. It always writes `./data.db`.

A durable database means a paid Render disk (or another database), mounted for example at `/var/data`, and a code change so SQLite uses `/var/data/data.db`. This change does not add that disk.
