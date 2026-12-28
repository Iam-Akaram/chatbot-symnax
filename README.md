# Gllenmaxx Laptop Support and IT Ticketing System

Gllenmaxx Laptop Support is a full-stack employee support system with an embeddable chatbot and an authenticated IT dashboard.

The repository contains:

- An employee-facing chatbot widget
- A rule-based chatbot backend
- A React IT support dashboard
- A protected Express dashboard API
- Supabase PostgreSQL, authentication, Realtime, migrations, and database rules
- Nodemailer SMTP support for holder, ticket, and test emails

## Organization details

- Company: Gllenmaxx
- Website: https://www.gllenmaxx.com/
- Support email: hr@gllenmaxx.com
- Phone: +917906534729
- Address: PLOT NO. 583 SAMSHAD GARDEN, Ghaziabad, Uttar Pradesh 201001
- Working hours: Mon to Sat 9:30AM to 6:30PM IST
- Primary test laptop: DESKTOP-4VFFMB9

## Repository structure

```text
Chatbot/
  chatbot-frontend/       Embeddable Shadow DOM widget and demo host
  chatbot-backend/        Express flow engine, sessions, staging, and flush worker

Dashboard/
  dashboard-frontend/     React, Vite, Tailwind IT portal
  dashboard-backend/      Express APIs, authentication, SMTP, holders, tickets

supabase/
  migrations/             PostgreSQL tables, functions, triggers, indexes, and seed data

PROJECT_STATUS_AND_ARCHITECTURE.md
SUPABASE_AND_LIVE_SETUP.md
OAUTH2_EMAIL_NOTIFICATION_PLAN.md
ACTION_PLAN.md
implementation_plan.md
```

## Architecture

```text
Employee Browser
      |
      v
Chatbot Frontend
      |
      v
Chatbot Backend :4000
      |
      | Supabase service-role access
      | Dashboard API x-api-key access
      v
Dashboard Backend :5000
      |
      +--> Supabase PostgreSQL and Auth
      +--> SMTP / email provider

IT Browser
      |
      v
Dashboard Frontend :3000
      |
      | Supabase Auth and Dashboard API
      v
Supabase + Dashboard Backend
```

## Implemented features

### Chatbot

- Floating Shadow DOM widget
- Email/password employee login through Supabase Auth
- Fixed rule-based conversation engine
- Employee ID and laptop serial verification
- Get pending ticket details
- Create new issue
- Add issues to an active staged request
- Five-minute staged-ticket holding window
- Configurable staging and session expiry values
- Priority escalation
- Ticket reraise within a configured window
- Automatic staged-ticket flushing
- Pending delivery queue and retry worker

### IT dashboard

- Supabase email/password login
- Forgot-password/reset-password flow
- Admin and agent roles
- Knowledge Base holder management
- Holder CSV import and export
- Ticket list and grid views
- Search, sorting, and advanced filters
- Ticket status updates
- Per-issue status updates
- Bulk ticket operations
- Ticket email dialog
- Live Supabase statistics and realtime updates
- Organization settings
- Issue category management
- IT user management
- Pending-delivery and email-log views
- Light and dark themes

### Supabase database

- Organization settings
- Laptop holders
- Issue categories
- Tickets and ticket issues
- IT users and admins
- Chat sessions
- Staged tickets and staged issues
- Pending deliveries
- Email log and ticket activity log
- Ticket reraise history
- Ticket status recalculation trigger
- Atomic staged issue append function
- Ticket numbering function
- Ticket reraise function
- RLS policies and service-role permissions

## Seeded test data

| Employee ID | Serial number | Name | Laptop name |
|---|---|---|---|
| EMP1042 | DL5420X9A1 | Rahul Sharma | DESKTOP-4VFFMB9 |
| EMP1043 | HP840G9B22 | Priya Verma | HP EliteBook |
| EMP1044 | LNX1C9Z33 | Amit Patel | Lenovo ThinkPad |
| EMP1045 | DELL12345 | Akaram | Dell Laptop |
| EMP1046 | HP12346 | Akram | HP Laptop |
| EMP1047 | DELL12347 | Asjad | Dell Laptop |
| EMP1045 | DELL12345 | Akaram | Dell Laptop |
| EMP1046 | HP12346 | Akram | HP Laptop |
| EMP1047 | DELL12347 | Asjad | Dell Laptop |

Seeded organization admin email:

```text
hr@gllenmaxx.com
```

Create this email as a Supabase Auth user and give it an authentication password. The seed migration creates the matching `it_users` profile and admin relationship.

## Prerequisites

- Node.js 20 or newer
- npm
- A Supabase project
- Supabase project URL
- Supabase publishable/anon key
- Supabase service-role key
- Optional SMTP or Microsoft 365 mailbox credentials

Do not place the Supabase service-role key or email password in frontend code or commit it to Git.

## Environment configuration

Copy each example file to `.env`:

```powershell
Copy-Item Dashboard/dashboard-backend/.env.example Dashboard/dashboard-backend/.env
Copy-Item Dashboard/dashboard-frontend/.env.example Dashboard/dashboard-frontend/.env
Copy-Item Chatbot/chatbot-backend/.env.example Chatbot/chatbot-backend/.env
Copy-Item Chatbot/chatbot-frontend/.env.example Chatbot/chatbot-frontend/.env
```

### Dashboard backend

```env
PORT=5000
NODE_ENV=development

SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
CHATBOT_API_KEY=long-random-secret-used-by-chatbot
RERAISE_WINDOW_DAYS=7
CORS_ORIGINS=http://localhost:3000,http://localhost:4173

SMTP_HOST=smtp.your-provider.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=hr@gllenmaxx.com
SMTP_PASS=your-mailbox-password-or-app-password
MAIL_FROM="Gllenmaxx IT Support <hr@gllenmaxx.com>"
SMTP_MOCK=true
```

Use `SMTP_MOCK=false` only after valid mailbox credentials are configured.

For GoDaddy Workspace email or another SMTP mailbox:

- Use the exact SMTP server supplied by the mailbox provider
- Use the provider-supported port and SSL/TLS setting
- `SMTP_SECURE=true` is normally used with port 465
- STARTTLS on port 587 normally uses `SMTP_SECURE=false`
- Outlook's mailbox setup alone does not give the backend an email password or OAuth token

### Chatbot backend

```env
PORT=4000
NODE_ENV=development

STAGING_MINUTES=5
FLUSH_INTERVAL_SECONDS=15
SESSION_WARN_MIN=5
SESSION_EXPIRE_MIN=15
SESSION_MAX_MIN=60

SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY

DASHBOARD_API_URL=http://localhost:5000
DASHBOARD_API_KEY=same-value-as-Dashboard-CHATBOT_API_KEY
CORS_ORIGINS=http://localhost:4173,http://localhost:3000
```

### Dashboard frontend

```env
VITE_API_URL=http://localhost:5000
VITE_CHATBOT_API_URL=http://localhost:4000
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

### Chatbot frontend

```env
VITE_CHATBOT_API_URL=http://localhost:4000
```

## Supabase setup

1. Create a Supabase project near the expected users.
2. Open the SQL Editor.
3. Run the migration files in exact numeric order:

```text
001_core_ticketing.sql
002_chatbot_staging.sql
003_indexes_triggers_rls.sql
004_seed_symnax.sql
005_fix_grants_and_permissions.sql
005_service_role_permissions.sql
006_admin_membership_and_delivery_queue.sql
007_ticket_resolution_email.sql
008_ticket_reraise.sql
009_ticket_reraise_window.sql
010_holder_import_origin.sql
011_gllenmaxx_organization.sql
012_gllenmaxx_contact_details.sql
013_gllenmaxx_test_users.sql
```

Migration `004_seed_symnax.sql` retains an historical filename, but its organization and holder seed values are Gllenmaxx values.

4. Open Supabase Authentication and enable the Email provider.
5. Create the IT user in Supabase Auth.
6. Confirm or auto-confirm the test user.
7. Confirm that a matching active `it_users` row exists.
8. Confirm the user has admin or agent role access.

For a clean test user, use:

```text
Email: hr@gllenmaxx.com
```

The password is chosen when the user is created and must be entered only in the login page.

## Install dependencies

Run this once in each application folder:

```powershell
Set-Location Dashboard/dashboard-backend; npm install
Set-Location ../../Chatbot/chatbot-backend; npm install
Set-Location ../../Dashboard/dashboard-frontend; npm install
Set-Location ../../Chatbot/chatbot-frontend; npm install
Set-Location ../../
```

## Start locally

Open four terminals.

### Dashboard backend

```powershell
cd Dashboard/dashboard-backend
npm start
```

Runs on http://localhost:5000.

### Chatbot backend

```powershell
cd Chatbot/chatbot-backend
npm start
```

Runs on http://localhost:4000.

### Dashboard frontend

```powershell
cd Dashboard/dashboard-frontend
npm run dev
```

Runs on http://localhost:3000.

### Chatbot frontend

```powershell
cd Chatbot/chatbot-frontend
npm run dev
```

Runs on http://localhost:4173.

## Local verification

Check API health:

```text
http://localhost:5000/api/health
http://localhost:4000/api/health
```

A healthy dashboard should show:

```json
{
  "status": "ok",
  "databaseConnected": true,
  "supabaseConfigured": true
}
```

A healthy chatbot should show:

```json
{
  "service": "chatbot-backend",
  "supabaseConfigured": true,
  "databaseConnected": true
}
```

## Chatbot login and test flow

Before using the chatbot, create a Supabase Auth user for each holder email and auto-confirm it:

- `akaram.s.saifi@gmail.com`
- `as36193@gmail.com`
- `asjad.s.saifi@gmail.com`

Each account password is created in Supabase Auth and is not stored in `laptop_holders`.

1. Open http://localhost:4173.
2. Enter the holder Gmail address.
3. Enter the Supabase Auth password.
4. Continue only after the holder email matches `laptop_holders.email`.

### Test without a password

The chatbot cannot log in until the Gmail account exists in Supabase Auth and is confirmed. The popup opens on an email/password sign-in screen before the chat menu is displayed. Akaram already exists in the current Supabase Auth account list; Asjad and Akram must be created before login testing.

### Issue test flow
2. Open the floating chatbot.
3. Select **Create new issue**.
4. Enter `EMP1042`.
5. Enter `DL5420X9A1`.
6. Confirm `Rahul Sharma`.
7. Select a category and description.
8. Select priority.
9. Submit.
10. Wait for the configured staging window or force the flush through the running worker.
11. Verify the ticket in the dashboard.

The staged ticket does not become a permanent dashboard ticket immediately. It waits for the configured holding window, then the flush worker delivers it.

## IT dashboard test flow

1. Open http://localhost:3000.
2. Login using the Supabase Auth IT account.
3. Open Knowledge Base.
4. Verify `EMP1042` and `DESKTOP-4VFFMB9`.
5. Add or edit a test holder.
6. Open Tickets.
7. Change an issue status.
8. Complete all issues and verify the ticket status recalculates.
9. Use the ticket email dialog to send a test update.
10. Verify activity and email logs.

## Email behavior

The dashboard backend implements Nodemailer SMTP through GoDaddy/Outlook mailbox settings.

Automatic submission emails are triggered when the user presses Submit:

- Employee receives a ticket/reference acknowledgement at `laptop_holders.email`
- Gllenmaxx IT receives the full ticket details at `hr@gllenmaxx.com`
- Submission notifications are deduplicated by their reference subject and `email_log` success record

Automatic issue updates are also sent to the holder after IT changes a pending issue.

Current behavior:

- Welcome/laptop-detail emails can be sent from holder operations
- Manual ticket status emails can be sent from the ticket dialog
- Resolved-ticket emails can be sent automatically when a ticket becomes completed
- Email attempts are recorded in `email_log`
- `SMTP_MOCK=true` only logs/mock-processes email and does not send real mail

Not implemented yet:

- Microsoft Entra/Microsoft Graph OAuth2
- Automatic IT email immediately after every chatbot ticket submission
- Automatic user email after every intermediate issue update
- Notification retry queue
- OAuth token refresh and Graph sendMail

For the planned implementation, follow [OAUTH2_EMAIL_NOTIFICATION_PLAN.md](OAUTH2_EMAIL_NOTIFICATION_PLAN.md). If the GoDaddy mailbox uses SMTP, no Microsoft Entra application is required.

## Database migrations

Migration responsibilities:

1. Core tables
2. Chat staging tables
3. Indexes, triggers, RLS, and atomic staged append
4. Organization, category, and holder seed data
5. Permission fixes
6. Service-role permissions
7. Admin membership
8. Ticket resolution email
9. Ticket reraise
10. Reraise window
11. Holder import origin
12. Gllenmaxx organization update

Run migration `012_gllenmaxx_contact_details.sql` after migration `001` and `011` for the live contact/holder update.

## Tests

Dashboard backend:

```powershell
cd Dashboard/dashboard-backend
npm test
```

Chatbot backend:

```powershell
cd Chatbot/chatbot-backend
npm test
```

Dashboard frontend:

```powershell
cd Dashboard/dashboard-frontend
npm run build
```

Chatbot frontend:

```powershell
cd Chatbot/chatbot-frontend
npm run build
```

## Deployment

Deploy four separate applications:

1. `dashboard-backend` as a Node web service
2. `chatbot-backend` as a Node web service
3. `dashboard-frontend` as a static Vite site
4. `chatbot-frontend` as a static Vite/hosted widget

Use HTTPS and update:

- Dashboard CORS origins
- Chatbot CORS origins
- Dashboard API URL
- Chatbot API URL
- Supabase public URL and publishable key
- Supabase service-role key only in backend environment variables
- SMTP credentials only in the dashboard backend
- Shared chatbot/dashboard API key

Detailed deployment instructions are in [SUPABASE_AND_LIVE_SETUP.md](SUPABASE_AND_LIVE_SETUP.md).

## Security

- Never commit `.env` files
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in frontend code
- Never place mailbox passwords or app passwords in the frontend
- Regenerate credentials that have been shared or exposed in logs or chat
- Use separate credentials for development and production
- Restrict Supabase service-role access to trusted backend servers
- Rotate API keys and mailbox credentials periodically
- Store production secrets in a managed environment or secret manager

## Troubleshooting

### Supabase keys missing

Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `dashboard-frontend/.env`.

### Dashboard API database disconnected

Check:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- Migration `001` through `012` status
- `organization_settings` and required tables

### Login says account has no dashboard access

Confirm:

- The Supabase Auth user email exists
- A matching active `it_users` row exists
- The user role is `admin` or `agent`
- Migration `006_admin_membership_and_delivery_queue.sql` was applied

### Chatbot cannot find the laptop

Verify exact Employee ID and serial in `laptop_holders`. Dummy values:

```text
EMP1042
DL5420X9A1
Rahul Sharma
```

Spaces are trimmed and values are normalized to uppercase.

### Email is not sent

Check:

- `SMTP_MOCK=false`
- Valid SMTP host, port, username, and password
- SMTP port and TLS settings
- Sender address allowed by the provider
- `email_log` for success or error details
- Firewall or outbound SMTP restrictions

## Documentation

- [SUPABASE_AND_LIVE_SETUP.md](SUPABASE_AND_LIVE_SETUP.md)
- [PROJECT_STATUS_AND_ARCHITECTURE.md](PROJECT_STATUS_AND_ARCHITECTURE.md)
- [OAUTH2_EMAIL_NOTIFICATION_PLAN.md](OAUTH2_EMAIL_NOTIFICATION_PLAN.md)
- [implementation_plan.md](implementation_plan.md)
- [ACTION_PLAN.md](ACTION_PLAN.md)