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
| `DATABASE_PATH` | Yes, once the persistent disk is mounted | `./data.db` |

Set these on Render:

- `SMTP_USER` — `pacifictoteco@gmail.com`. This is the Gmail account that sends the alert, and it needs the app password below.
- `SMTP_PASS` — that account's app password
- `ADMIN_API_KEY` — a long random secret, for example the output of `openssl rand -hex 32`
- `DATABASE_PATH` — `/var/data/data.db`

`ORDER_ALERT_TO` stays at its default, `pacifictoteco@gmail.com`. Set it only if alerts should go to a different inbox. `ORDER_ALERT_FROM` defaults to `SMTP_USER`. Leave `SMTP_HOST` and `SMTP_PORT` unset unless you are not using Gmail on port 465.

If `SMTP_USER` or `SMTP_PASS` is missing, the server logs a warning and still saves the order. If Gmail rejects the message, the server logs the error and the customer's order request still succeeds.

Mail is sent with nodemailer. That package needs Node.js 20 or newer. This repo was checked on Node.js 22. If the Render service is pinned to an older Node version, set it to 20 or newer before deploying.

If `ADMIN_API_KEY` is missing, `GET`, `PATCH`, and `DELETE` on `/api/orders` return **503**. They never become public. A wrong or missing key, when the variable is set, returns **401**.

## Gmail app password

1. Use `pacifictoteco@gmail.com` as the sending account. That address is `SMTP_USER`. `ORDER_ALERT_FROM` defaults to it. Gmail rejects a From address the account is not allowed to use.
2. Turn on 2-Step Verification: <https://myaccount.google.com/signinoptions/two-step-verification>
3. Create an app password: <https://myaccount.google.com/apppasswords>
   - If that page is unavailable, 2-Step Verification is off, or a Google Workspace admin has disabled app passwords.
   - Choose Mail, and Other. Name it `Pacific Tote Render`.
   - Google shows 16 characters in four groups. Copy them and delete the spaces. That string is `SMTP_PASS`. It is not the normal Gmail password.

## Render

1. Open the Render dashboard and select the web service for this site.
2. Add a **Persistent Disk** (a paid add-on). Set the mount path to `/var/data`. 1 GB is enough for this SQLite file. This repo has no `render.yaml`, so the disk is created in the dashboard.
3. Go to **Environment** and set:
   - `SMTP_USER` = `pacifictoteco@gmail.com`
   - `SMTP_PASS` = the app password for that account
   - `ADMIN_API_KEY` = the long random secret
   - `DATABASE_PATH` = `/var/data/data.db`
4. Leave `ORDER_ALERT_TO` unset so it stays `pacifictoteco@gmail.com`.
5. Save. Render redeploys. On boot the server logs `Using SQLite database at /var/data/data.db`.

Attach the disk before the deploy that sets `DATABASE_PATH`. Orders already sitting in the old `./data.db` on the instance are not copied for you. Record anything you still need before that deploy. The first boot on the new disk starts with an empty database file, which the app creates if the parent folder is missing.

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

API request logs record the order id and package name. They do not include the customer's name, phone, email, address, or notes.

## Will orders survive a redeploy?

Yes, after the Render disk and `DATABASE_PATH` are both in place.

- Add a paid Render Persistent Disk mounted at `/var/data`.
- Set `DATABASE_PATH=/var/data/data.db`.
- The server creates the parent directory if it is missing, then opens that file (`server/db.ts`).

If `DATABASE_PATH` is unset, the file stays `./data.db` on the instance's ephemeral filesystem and the next deploy drops it. `data.db` is not in git. The committed `data.db-wal` and `data.db-shm` files do not restore orders into a new database.

The disk itself is not declared in this repo. It has to be added on the Render service. A disk mounted at `/var/data` does nothing until `DATABASE_PATH` points at a file on that mount.
