# Gllenmaxx OAuth2 Email Notification Plan

## 1. Goal

Send emails without using a Gmail password or Gmail App Password:

1. When a chatbot ticket is created, email the Gllenmaxx IT support team at `hr@gllenmaxx.com`.
2. When IT staff updates or resolves a ticket, email the laptop holder automatically.
3. Use Microsoft 365 / Outlook OAuth2 for `hr@gllenmaxx.com`.
4. Prevent duplicate emails and record every send attempt in `email_log` or a notification queue.

## 2. OAuth2 Scope

Use Microsoft Entra ID application OAuth2, also called Microsoft Graph application permissions:

- Entra tenant ID
- Application or client ID
- Client secret or certificate
- Microsoft Graph application permission `Mail.Send`
- Admin consent
- Sender mailbox `hr@gllenmaxx.com`

This should be client-credentials OAuth2. It does not require a browser login for every email send and is suitable for a server process.

This is separate from Supabase login OAuth. Supabase Email/Password authentication can remain unchanged.

## 3. Add environment variables

Add to `Dashboard/dashboard-backend/.env`:

```env
MAIL_PROVIDER=graph
OUTLOOK_TENANT_ID=your-tenant-id
OUTLOOK_CLIENT_ID=your-client-id
OUTLOOK_CLIENT_SECRET=your-client-secret
OUTLOOK_SENDER=hr@gllenmaxx.com
OUTLOOK_AUTHORITY=https://login.microsoftonline.com
OUTLOOK_GRAPH_SCOPE=https://graph.microsoft.com/.default
SMTP_MOCK=false
```

Keep these values out of Git and frontend environment files. The `OUTLOOK_CLIENT_SECRET` is a server-only secret.

## 4. Create the Entra application

1. Open Microsoft Entra admin center.
2. Register a new application for Gllenmaxx mail sending.
3. Record the Directory/Tenant ID and Application/Client ID.
4. Create a client secret or upload a certificate.
5. Add Microsoft Graph application permission `Mail.Send`.
6. Grant tenant administrator consent.
7. Confirm `hr@gllenmaxx.com` is a licensed Microsoft 365 mailbox.
8. Confirm the sender can send from `hr@gllenmaxx.com` under tenant policies.

Prefer a certificate for production instead of a long-lived client secret.

## 5. Replace the SMTP service

Modify `Dashboard/dashboard-backend/src/services/emailService.js`:

1. Add a Microsoft Graph OAuth2 transporter/client.
2. Request a token from Microsoft Entra using client credentials.
3. Cache the access token until expiry.
4. Send through `POST https://graph.microsoft.com/v1.0/users/{sender}/sendMail`.
5. Keep the existing HTML email templates.
6. Keep `sendEmail()` as the common function used by all notification types.
7. Return `{ sent, mocked, reason }` consistently for callers and tests.

Retain SMTP as an optional provider for development or other domains. The provider switch should be `MAIL_PROVIDER=graph` or `MAIL_PROVIDER=smtp`.

## 6. Email when a chatbot ticket is submitted

Modify `Dashboard/dashboard-backend/src/routes/chatbotBridge.js` after the ticket and issue rows are inserted successfully.

Send to `hr@gllenmaxx.com` with:

- Ticket number
- Employee name
- Employee ID
- Laptop name/model/serial
- Priority
- Issue categories
- Issue descriptions
- Contact phone
- Ticket creation time
- Dashboard ticket link

Requirements:

- The `idempotencyKey` must prevent duplicate IT emails on retries.
- The email send must not roll back an already-created ticket.
- Store the result in `email_log`.
- Failed sends should enter a retry queue rather than being silently lost.

## 7. Email when IT staff updates a ticket

Add automatic user email handling to every IT update path.

Modify:

- `Dashboard/dashboard-backend/src/routes/tickets.js` for per-issue status changes.
- The bulk status route for bulk updates.
- The existing manual ticket-email route.

Send holder email notifications for:

- Issue marked working or pending
- Issue marked completed
- Ticket completed
- Ticket reopened
- Custom IT update
- Ticket reraised, if you want a notification to the holder

The existing `notifyTicketResolved()` service already handles completed-ticket notifications. Expand or reuse it for other status changes.

## 8. Determine the user recipient

For ticket updates, derive the recipient from `laptop_holders.email` associated with the ticket:

1. Load the ticket and holder.
2. Verify that an email exists.
3. Validate the email address.
4. Send to the holder.
5. Log success or failure with ticket ID and holder ID.

Do not send to an unverified or user-supplied email address.

## 9. Notification queue and retry

Add or reuse a database notification queue for reliable delivery.

Recommended fields:

- `id`
- `notification_type`
- `ticket_id`
- `holder_id`
- `recipient`
- `subject`
- `html_body`
- `payload_json`
- `provider`
- `status`
- `attempt_count`
- `last_error`
- `claimed_at`
- `sent_at`
- `created_at`

Worker behavior:

1. Claim pending rows atomically.
2. Send through Microsoft Graph.
3. Mark sent on success.
4. Increment attempts and schedule retry on failure.
5. Stop retrying after a configured maximum or move to failed status.
6. Add a dashboard status view for notification failures.

## 10. Remove remaining Symnax information

Before production testing:

1. Replace deployment examples in `SUPABASE_AND_LIVE_SETUP.md` with Gllenmaxx domains.
2. Replace the old Symnax action-plan details in `ACTION_PLAN.md` or mark it as a superseded document.
3. Rename internal storage keys and package names only if a full rebrand is required.
4. Remove every email address containing `symnax.com`.
5. Confirm email templates contain no Symnax address, phone, or website.

Internal identifiers such as `symnax-theme` or folder/package names do not create email content, but renaming them avoids confusing future deployments.

## 11. Tests

Add Vitest coverage for:

- OAuth token acquisition.
- Token caching and refresh.
- Graph sendMail request format.
- Graph success and failure responses.
- Mock SMTP and mock Graph behavior.
- New-ticket IT notification.
- Deduplicated ticket creation.
- Per-issue pending/completed update.
- Bulk status update.
- Resolution email.
- Reraise notification.
- Missing holder email.
- Retry queue success and exhaustion.

Keep credentials mocked in tests. Never send real mail in the unit suite.

## 12. End-to-end test sequence

1. Confirm Entra application permissions and admin consent.
2. Set Graph environment variables.
3. Restart the dashboard backend.
4. Open Settings and send an SMTP/Graph test email to `akaram.s.saifi@gmail.com` or another test mailbox.
5. Verify the received sender is `hr@gllenmaxx.com`.
6. Create a ticket in the chatbot using `EMP1042` and `DL5420X9A1`.
7. Verify the IT mailbox receives the new-ticket email.
8. Open the ticket in the dashboard.
9. Mark one issue working or completed.
10. Verify the holder's mailbox receives the update.
11. Complete the last issue.
12. Verify the resolved-ticket email is sent once.
13. Retry a failed send and confirm it recovers through the queue.
14. Check `email_log` and ticket activity history.

## 13. Security checklist

- Never place Entra client secrets in frontend code.
- Store production secrets in a managed environment or secret store.
- Rotate the current exposed Gmail password and Supabase service-role key.
- Restrict Graph application permissions to the minimum required scope.
- Use certificate authentication for production if possible.
- Add rate limits and idempotency keys for notification endpoints.
- Redact recipients and secrets from application logs.
