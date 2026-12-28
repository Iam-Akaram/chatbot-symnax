# Gllenmaxx Project Interview Guide

## 1. One-minute project summary

Gllenmaxx is a full-stack laptop support and IT ticketing system.

It has:

- An embeddable employee chatbot
- A rule-based chatbot backend
- A React IT support dashboard
- An Express dashboard API
- Supabase PostgreSQL, authentication, Realtime, functions, and migrations
- Nodemailer SMTP email support

The employee signs in with a Gmail/Supabase account, enters laptop issues, and submits a request. The request is staged for five minutes. A worker then sends the staged request to the dashboard API. The dashboard creates a permanent ticket and allows IT staff to update issues and ticket status.

## 2. Repository structure

```text
Chatbot/chatbot-frontend/src/widget.js
Chatbot/chatbot-backend/src/server.js
Chatbot/chatbot-backend/src/flow/flowEngine.js
Chatbot/chatbot-backend/src/services/stagingService.js
Chatbot/chatbot-backend/src/services/flushWorker.js
Chatbot/chatbot-backend/src/services/dashboardClient.js
Chatbot/chatbot-backend/src/services/sessionStore.js

Dashboard/dashboard-frontend/src/App.jsx
Dashboard/dashboard-frontend/src/pages/
Dashboard/dashboard-frontend/src/context/AuthContext.jsx

Dashboard/dashboard-backend/src/server.js
Dashboard/dashboard-backend/src/middleware/supabaseAuth.js
Dashboard/dashboard-backend/src/routes/chatbotBridge.js
Dashboard/dashboard-backend/src/routes/tickets.js
Dashboard/dashboard-backend/src/routes/holders.js
Dashboard/dashboard-backend/src/routes/settings.js
Dashboard/dashboard-backend/src/services/emailService.js

supabase/migrations/001_core_ticketing.sql through 013_gllenmaxx_test_users.sql
```

## 3. Architecture

```text
Employee Browser
      |
      v
Chatbot Widget (Vite, Shadow DOM)
      |
      v
Chatbot Backend (Express, port 4000)
      |
      +---- Supabase staging/session tables
      |
      +---- x-api-key --> Dashboard API (Express, port 5000)
                              |
                              +--> Supabase PostgreSQL/Auth
                              +--> SMTP email provider

IT Browser
      |
      v
Dashboard Frontend (React, Vite)
      |
      +--> Supabase bearer session
      +--> Dashboard API
```

The chatbot does not write permanent tickets directly. It stages a request and calls the dashboard API.

## 4. Dashboard backend entry point

Open `Dashboard/dashboard-backend/src/server.js`.

Explain the file line by line:

1. Express and middleware imports initialize the HTTP server.
2. `helmet()` adds HTTP security headers.
3. CORS validates host origins before allowing frontend requests.
4. JSON parsing limits dashboard payload size to 1 MB.
5. A global rate limiter allows 300 requests per minute per IP.
6. `/api/health` checks the organization settings table and reports Supabase connectivity.
7. `/api/auth/me` validates the bearer session and returns the IT profile.
8. `/api/stats` returns pending, completed, and holder counts.
9. `/api/categories` returns active issue categories.
10. Route groups register holders, tickets, settings, and chatbot bridge APIs.
11. The centralized error handler formats API failures.
12. Production mode starts Express on port 5000.

## 5. Chatbot backend entry point

Open `Chatbot/chatbot-backend/src/server.js`.

Explain:

1. Helmet, CORS, JSON parsing, and rate limiting are configured.
2. `/api/health` checks Supabase and dashboard connectivity.
3. `/api/chat/session` creates or resumes a chat session.
4. `/api/chat/message` validates session ID, text, and button ID using Zod.
5. `getSession()` restores or rejects expired sessions.
6. `processUserMessage()` executes the fixed flow engine.
7. In production, `startFlushWorker()` begins staged delivery retries.

## 6. Chatbot widget

Open `Chatbot/chatbot-frontend/src/widget.js`.

Key explanation:

- A floating button creates the chatbot host element.
- The widget uses a Shadow DOM so its CSS cannot affect the website.
- It stores a session ID in `sessionStorage`.
- Email/password login appears before chat buttons.
- Password input is hidden with `type="password"`.
- Password text is not stored in chat history or `chat_sessions`.
- Chat requests are sent to `/api/chat/session` and `/api/chat/message`.
- The widget renders server-provided messages, buttons, and input mode.

The widget does not contain business rules. The flow engine decides conversation behavior.

## 7. Login flow

The login process is implemented in two places:

- Dashboard bridge login: `Dashboard/dashboard-backend/src/routes/chatbotBridge.js`
- Chat state: `Chatbot/chatbot-backend/src/flow/flowEngine.js`

Step by step:

1. The widget opens and asks for email.
2. User enters email.
3. Widget asks for password.
4. Backend forwards credentials to Supabase Auth.
5. Supabase verifies email/password.
6. Backend queries `laptop_holders.email`.
7. Backend confirms the account belongs to a holder record.
8. It returns the holder name, Employee ID, serial, laptop, and model.
9. Chat state stores only holder context and authentication state.
10. The four support options appear.

IT dashboard login is different:

- Supabase Auth validates the IT email/password.
- `Dashboard/dashboard-backend/src/middleware/supabaseAuth.js` validates the bearer token.
- It loads `it_users`.
- It checks `is_active`.
- It loads `admins` to grant admin role.
- Agent users get the Tickets page; admins get the Admin Panel.

## 8. Flow engine

Open `Chatbot/chatbot-backend/src/flow/flowEngine.js`.

It is a state machine.

Important state values:

- `flow`: menu, get_details, create_new, add_existing, or reraise
- `step`: current question or action
- `data`: employee, laptop, issues, priority, and login context
- `retry_count`: retry counter

Important flow transitions:

1. Main menu selection sets flow and next step.
2. Employee ID is collected and normalized.
3. Laptop serial is collected and normalized.
4. Holder name is confirmed or changed.
5. Optional phone is collected.
6. Laptop brand and model are collected.
7. Severity is converted to low, medium, or high priority.
8. Categories are displayed as buttons.
9. A description is collected for each category.
10. Summary is shown.
11. Submit creates staged data.

The flow engine is rule-based, not AI-driven.

## 9. Staging service

Open `Chatbot/chatbot-backend/src/services/stagingService.js`.

`createStagedTicket()`:

1. Creates a 5-minute expiry timestamp.
2. Generates a short staged reference code.
3. Normalizes Employee ID and serial.
4. Inserts `staged_tickets`.
5. Inserts one `staged_issues` row per issue.
6. Returns staging expiry and remaining seconds.

`findActiveStagedTicket()`:

- Finds unsent staged tickets.
- Requires expiry to be in the future.
- Returns the latest active staged request.

`appendIssuesToStagedTicket()`:

- Calls the PostgreSQL RPC `append_staged_issues_atomic`.
- Hides existing categories.
- Appends issues atomically.
- Upgrades priority to the maximum value.

The expiry is fixed and does not restart during edits.

## 10. Flush worker

Open `Chatbot/chatbot-backend/src/services/flushWorker.js`.

Every configured interval:

1. Lock the worker with `isRunning` to prevent overlapping cycles.
2. Query unsent staged tickets whose expiry is reached.
3. Build the permanent ticket payload.
4. Call the dashboard API.
5. Use `staged_ticket.id` as the idempotency key.
6. Mark the staged request sent after success.
7. Store a `pending_deliveries` row after delivery failure.
8. Mark the staged row sent once pending retry owns delivery.
9. Retry unresolved pending rows in the same worker cycle.
10. Update attempt count and last error.

The dashboard API's idempotency check prevents duplicate permanent tickets.

## 11. Dashboard chatbot bridge

Open `Dashboard/dashboard-backend/src/routes/chatbotBridge.js`.

It is protected with `apiKeyAuth`.

Important routes:

- `POST /auth/login`: Supabase employee login and holder lookup
- `POST /notifications/submission`: acknowledge employee and notify IT
- `GET /holders/check`: check Employee ID
- `GET /holders/verify`: verify employee/serial pair
- `GET /issues/pending`: return pending issues across all tickets
- `GET /tickets/lookup`: return completed ticket and reraise eligibility
- `POST /tickets/reraise`: execute issue reraises
- `POST /tickets`: create permanent ticket
- `GET /categories`: return active categories
- `GET /contacts`: return organization contact settings

Permanent ticket creation:

1. Checks existing `idempotency_key`.
2. Verifies holder owns the serial.
3. Resolves category codes to category IDs.
4. Calls `next_ticket_number()`.
5. Inserts the ticket.
6. Inserts all issue rows.
7. Logs customer activity.
8. Returns `201` or `200 deduplicated`.

## 12. IT authentication middleware

Open `Dashboard/dashboard-backend/src/middleware/supabaseAuth.js`.

Step by step:

1. Read `Authorization: Bearer <token>`.
2. Call `supabase.auth.getUser(token)`.
3. Return 401 if the token is invalid or missing.
4. Read `auth_user_id` from `it_users`.
5. Fall back to matching email.
6. Return 403 if no IT profile exists.
7. Read `admins` membership.
8. Return 403 if the profile is inactive.
9. Link missing `auth_user_id` where needed.
10. Assign `admin` or `agent` role to `req.itUser`.

## 13. Tickets backend

Open `Dashboard/dashboard-backend/src/routes/tickets.js`.

Important functions:

- Counts for all, pending, and completed tickets
- Ticket filtering and search
- List/grid data
- Issue detail lookup
- Per-issue status updates
- Bulk status updates
- Bulk delete
- Manual ticket email
- Resolution email

When a single issue changes:

1. Update issue status.
2. Set `resolved_at` or clear it.
3. Set `resolved_by` for completed issues.
4. Insert ticket activity.
5. Reload the ticket and holder.
6. Trigger resolution email if all issues are completed.

When all issues are completed, `notifyTicketResolved()` prevents duplicate resolution emails using database claim fields.

## 14. Holder backend

Open `Dashboard/dashboard-backend/src/routes/holders.js`.

It implements:

- Holder list and search
- Add holder
- Edit holder
- Delete holder and related tickets
- Bulk delete
- Excel import
- Individual laptop-details email
- Bulk laptop-details email
- Holder origin tracking

Holder deletion also deletes related tickets when no longer needed.

## 15. Email implementation

Open `Dashboard/dashboard-backend/src/services/emailService.js`.

Current implementation uses Nodemailer SMTP.

Environment values:

- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASS`
- `MAIL_FROM`
- `SMTP_MOCK`

Current behavior:

- `getTransporter()` creates Nodemailer transport.
- `sendEmail()` sends and logs the result.
- SMTP mock mode does not send external email.
- Holder welcome and laptop-details emails exist.
- Manual ticket status emails exist.
- Automatic resolution emails exist.
- Submission acknowledgement and IT notification exist.
- Per-issue status updates send a holder email.

`email_log` stores recipient, subject, success, failure, ticket or holder ID, and timestamp.

Important interview caveat:

Email delivery currently does not have a complete persistent notification retry queue.

## 16. Supabase schema

### Core tables

`laptop_holders`

- Employee name
- Employee ID
- Unique serial
- Laptop name/model
- Email

`issue_categories`

- Category code and label
- Active status
- Sort order

`tickets`

- Ticket number
- Holder ID
- Employee and serial
- Raised-by name
- Phone
- Brand and model
- Priority
- Status
- Idempotency key

`ticket_issues`

- Ticket ID
- Category ID
- Description
- Issue status
- Resolution timestamp and resolver

`it_users` and `admins`

- Supabase Auth linkage
- Active state
- Role
- Admin membership

### Staging tables

- `chat_sessions`
- `staged_tickets`
- `staged_issues`
- `pending_deliveries`

### Audit and email tables

- `ticket_activity_log`
- `email_log`
- `ticket_reraises`

## 17. Migrations

Read migrations in order:

1. `001_core_ticketing.sql`: core tables and sequences
2. `002_chatbot_staging.sql`: sessions, staging, and pending deliveries
3. `003_indexes_triggers_rls.sql`: indexes, status trigger, staging RPC, RLS
4. `004_seed_symnax.sql`: Gllenmaxx-compatible seed data and demo holders
5. `005_fix_grants_and_permissions.sql`: service and IT permissions
6. `005_service_role_permissions.sql`: service-role table and function access
7. `006_admin_membership_and_delivery_queue.sql`: admins and delivery queue updates
8. `007_ticket_resolution_email.sql`: resolution-email tracking
9. `008_ticket_reraise.sql`: reraised issue history and function
10. `009_ticket_reraise_window.sql`: reraising time window
11. `010_holder_import_origin.sql`: manual versus import origin
12. `011_gllenmaxx_organization.sql`: Gllenmaxx organization update
13. `013_gllenmaxx_test_users.sql`: Gmail test holders

The file name `004_seed_symnax.sql` is historical. It now contains Gllenmaxx seed values.

## 18. Database business rules

1. Serial number must be unique.
2. Employee and serial pair must match.
3. Multiple tickets can exist for one laptop.
4. One category can appear once within a ticket.
5. Ticket status is pending unless every active issue is completed.
6. Priority can be low, medium, or high.
7. Later priority upgrades use the highest value.
8. Staging expiry does not restart.
9. Permanent delivery uses an idempotency key.
10. Resolved issues can be reraised within the configured window.
11. Deleting a holder removes related tickets where foreign-key behavior applies.

## 19. Dashboard frontend

Open `Dashboard/dashboard-frontend/src/App.jsx`.

Explain:

- `AuthProvider` loads Supabase session.
- `ThemeProvider` manages dark/light theme.
- `DashboardShell` chooses login or dashboard.
- Admin users default to Admin Panel.
- Agent users default to Tickets.
- Realtime channels listen for tickets, issues, and holders.
- Polling checks new tickets every ten seconds.
- Live pending/completed/holder stats are refreshed.
- Page components handle Knowledge Base, Tickets, Settings, and Admin.

## 20. Complete demo script

Use this for interviews:

1. Open the IT dashboard.
2. Sign in as `hr@gllenmaxx.com`.
3. Show the Admin Panel or Tickets page.
4. Open the chatbot.
5. Sign in as `akaram.s.saifi@gmail.com`.
6. Select Create New Issue.
7. Enter `EMP1045` and `DELL12345`.
8. Confirm Akaram.
9. Select Battery.
10. Enter a short description.
11. Select Medium or High priority.
12. Submit.
13. Explain that it creates staged data.
14. Explain the five-minute worker and permanent ticket.
15. Return to dashboard and show the ticket.
16. Change issue status.
17. Explain ticket recalculation.
18. Show resolution email behavior.
19. Explain pending delivery retries if dashboard is unavailable.

## 21. Production improvements

Explain these accurately:

- Add persistent notification retry queue.
- Add OAuth2 or a transactional email provider if required.
- Add MFA or stronger IT login policy.
- Add chatbot login attempt throttling.
- Add automated browser tests.
- Add monitoring, logs, and alerts.
- Add backup and restore testing.
- Add CI/CD pipelines.
- Add Docker and Docker Compose.
- Add secret manager or managed environment variables.
- Review RLS for authenticated employee and IT contexts.
- Add correlation IDs to trace one request across services.
- Test provider restrictions and IP reputation for GoDaddy SMTP.
- Add queue metrics and dead-letter handling.

## 22. Interviewer questions

**What is the biggest challenge?**

Maintaining consistency across staged chatbot records, permanent dashboard tickets, issue status, email notifications, retries, and realtime UI updates.

**How did you prevent duplicate tickets?**

I used a unique idempotency key based on the staged ticket ID and checked existing tickets before insert.

**Why staged tickets?**

It gives employees five minutes to combine related issues without creating multiple permanent tickets.

**Why an API bridge?**

It centralizes dashboard data rules and keeps Supabase service-role credentials out of the chatbot frontend.

**Why Shadow DOM?**

It isolates widget CSS and JavaScript from the host website.

**How is status calculated?**

A database trigger recalculates ticket status after issue changes.

**How is authentication done?**

Supabase Email/Password authentication provides bearer sessions. The backend validates IT profiles and active/admin status.

**How is realtime implemented?**

Supabase Realtime listens for ticket, issue, and holder changes. API refresh and polling provide fallback updates.

**How is delivery failure handled?**

The staged ticket goes to `pending_deliveries` and is retried by the flush worker.

**How are email notifications triggered?**

On submission, acknowledgement and IT notification functions send through Nodemailer SMTP. On ticket/issue status changes, holder notification functions send status or resolution email.

**What would you improve first?**

Persistent email retries, production email provider validation, browser automation, secret rotation, and monitoring.

## 23. Honest closing statement

“The core application flow is implemented and tested. It has local and live Supabase integration, staged ticket delivery, IT authentication, email, ticket updates, and realtime UI behavior.

Before public production use, I would strengthen notification retry reliability, browser test coverage, secrets management, monitoring, backups, and deployment automation.”
