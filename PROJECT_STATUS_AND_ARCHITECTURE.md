# Symnax Laptop Support Project Status

## 1. Executive summary

The project has implemented the main requested system as four applications plus Supabase migrations:

1. A chatbot widget and chatbot API.
2. A dashboard web application for IT staff.
3. A dashboard API for authentication, holders, tickets, settings, and email operations.
4. Supabase database tables, functions, triggers, indexes, and reraise delivery features.

The implementation is substantial and code-complete for the primary local workflows. The remaining work is mainly environment setup, live deployment, end-to-end verification, and production hardening. The code also extends the original plan with multiple tickets per laptop, a fixed five-minute staging window, pending delivery retries, and issue-level ticket reraise.

## 2. Architecture

```text
Employee browser
      |
      | widget.js
      v
Chatbot frontend (Vite, port 4173)
      |
      | HTTP API
      v
Chatbot backend (Express, port 4000)
      |                 |
      | Supabase service-role access
      v                 |
Supabase                 | dashboard API with x-api-key
(PostgreSQL/Auth)        v
IT browser                Dashboard backend (Express, port 5000)
      |                           |
      +---- JWT / bearer auth -->|
                                  |
                                  v
                         Supabase and SMTP
```

The chatbot backend uses the Dashboard backend API for holder verification and ticket delivery. It does not directly create dashboard tickets through the dashboard database API; only the chatbot staging tables are owned directly by the chatbot backend.

## 3. What has been built

### 3.1 Chatbot frontend

Main file: `Chatbot/chatbot-frontend/src/widget.js`

Built:

- Floating chatbot button and popup.
- Shadow DOM isolation for host websites.
- Session ID saved in `sessionStorage`.
- Button, text-input, and chat message rendering.
- Calls to the chatbot backend `/api/chat/session` and `/api/chat/message`.
- Configurable API URL through the script host attribute or environment configuration.

The widget is currently the embeddable customer interface. It does not contain business rules itself; it sends choices and text to the rule-based flow engine.

### 3.2 Chatbot backend

Main entry: `Chatbot/chatbot-backend/src/server.js`

Built:

- Express API with Helmet, CORS, JSON limits, and rate limiting.
- Health endpoint for Supabase and dashboard reachability.
- Chat session creation and resume handling.
- Rule-based fixed conversation flow.
- Employee and serial validation through the Dashboard API.
- Category and laptop detail collection.
- Priority collection and priority escalation.
- Five-minute staging, with a deadline that does not restart during edits.
- Add-to-existing or create-separate staged request choices.
- Get-details flow across all pending tickets.
- Issue-level ticket reraise flow with configured eligibility window.
- Automatic staging flush worker.
- Pending delivery queue and automatic retry worker.

Important files:

- `src/flow/flowEngine.js`: controls every conversation step.
- `src/services/stagingService.js`: creates and appends staged tickets.
- `src/services/flushWorker.js`: flushes expired staged tickets and retries pending deliveries.
- `src/services/dashboardClient.js`: calls the Dashboard API.
- `src/services/sessionStore.js`: loads and updates chat sessions.

### 3.3 Dashboard frontend

Main entry: `Dashboard/dashboard-frontend/src/App.jsx`

Built:

- Supabase email/password login and forgot-password flow.
- Authenticated route shell and role-based page navigation.
- Admin users are sent directly to the Admin Panel.
- Light/dark theme support.
- Real-time ticket, issue, and holder updates through Supabase Realtime.
- Realtime overview statistics.
- Sidebar, help drawer, support details, and sign-out controls.

Main pages:

- `LoginPage.jsx`: login, password reset, branded login UI.
- `KnowledgeBasePage.jsx`: laptop holder management, search, CSV import/export, bulk and single email, and bulk/single deletion.
- `TicketsPage.jsx`: list/grid views, filters, sorting, search, ticket selection, bulk status/delete operations, ticket details, issue status updates, and email dialog.
- `SettingsPage.jsx`: organization settings, issue categories, integration health, email testing, and pending delivery visibility.
- `AdminPanelPage.jsx`: IT user add/edit/activate/deactivate/delete operations.

### 3.4 Dashboard backend

Main entry: `Dashboard/dashboard-backend/src/server.js`

Built:

- Express API with Helmet, CORS, JSON limits, rate limiting, and centralized error handling.
- Supabase Auth verification middleware.
- Role and active-user verification.
- Shared overview stats and category endpoints.
- Holder CRUD and bulk import/delete.
- Holder laptop-detail emails.
- Ticket listing, counts, filtering, details, bulk status changes, bulk deletion, and ticket emails.
- Per-issue status changes.
- API-key-protected chatbot bridge routes.
- Settings and IT user administration.
- Issue category administration.
- Pending delivery visibility and retry-related settings views.
- Ticket resolution emails and ticket reraise support.

Important route areas:

- `routes/holders.js`
- `routes/tickets.js`
- `routes/settings.js`
- `routes/chatbotBridge.js`

### 3.5 Supabase database

The migrations implement:

- Organization settings.
- IT users and admins.
- Laptop holders.
- Issue categories.
- Tickets and ticket issues.
- Chat sessions.
- Staged tickets and staged issues.
- Pending deliveries.
- Email log and ticket activity log.
- Ticket reraise history and resolution-email fields.
- One-active-category index per ticket.
- Ticket status recalculation trigger.
- Atomic staged issue append function.
- Atomic ticket reraise function.
- Ticket numbering function.
- Selected RLS policies and service-role permissions.

The implementation now supports multiple tickets per laptop serial. The active category uniqueness rule remains within a ticket, rather than across all open tickets.

## 4. Main implemented flows

### 4.1 Create a new issue

1. Employee enters the Employee ID.
2. The Dashboard API verifies that the Employee ID exists.
3. Employee enters the laptop serial number.
4. The Dashboard API verifies that the serial belongs to that employee.
5. Employee confirms or changes their name.
6. Employee selects one or more issue categories.
7. A description is collected for each category.
8. Employee selects Low, Medium, or High priority.
9. The request is saved in staged tables in Supabase.
10. It expires exactly `STAGING_MINUTES` after creation.
11. The expiry deadline is not restarted when issues are appended.
12. After expiry, a background worker sends the staged request to the Dashboard API.
13. On success, the staged request is marked delivered and a real ticket is created.
14. On failure, the payload is stored in `pending_deliveries` and retried by the worker.

### 4.2 Add to an existing staged issue

1. Employee verifies the Employee ID and serial.
2. The backend finds an active staged ticket for that pair.
3. Existing categories are hidden to prevent duplicate categories in the staged ticket.
4. New categories and descriptions are appended atomically.
5. Priority is upgraded to the maximum of old and new priority.

### 4.3 Get details

1. Employee verifies the Employee ID and serial.
2. The Dashboard API returns pending issues from every matching ticket.
3. Active staged issues are also included with a clear staging label.
4. The chatbot shows the issue categories and ticket details.

### 4.4 Resolve or reraise tickets

1. An IT operator updates individual issue statuses in the ticket slide-over.
2. Ticket status is recalculated from all active issues.
3. When all issues are completed, the ticket is completed.
4. A completed issue can be selected from the chatbot for reraise within the configured window.
5. The reraise RPC updates issue status, records reraise history and activity, and resets resolution email state.

### 4.5 Holder administration

1. IT staff add, edit, search, import, and delete laptop holders.
2. Excel import validates required columns and supported row limits.
3. Holder deletion warns about and removes related tickets.
4. Laptop details can be emailed to the holder individually or in bulk.

## 5. Test coverage present

Backend test files exist for:

- Chatbot flows.
- 5-minute staging and reraise flows.
- Flush worker behavior.
- Dashboard authentication.
- Holder import and email status/batch behavior.
- Ticket filtering and bulk schemas.
- Ticket reraise and resolution email behavior.
- Reraise-window environment behavior.

The test suites are implemented with Vitest/Supertest. Node.js 26.15.1 and npm 11.21.3 are now installed locally, and the suites passed: 39 dashboard-backend tests and 12 chatbot-backend tests.

## 6. Confirmed remaining work

### Local runtime status

The following local processes are running:

- Dashboard frontend: `http://localhost:3000`
- Dashboard backend: `http://localhost:5000`
- Chatbot demo frontend: `http://localhost:4173`
- Chatbot backend: `http://localhost:4000`

Both frontend production builds pass. Both API health endpoints respond, but Supabase is not configured because no local `.env` files or credentials exist in the repository. The dashboard therefore shows a missing-Supabase-key warning and login cannot complete. Holder, ticket, staging, and realtime database operations require real Supabase credentials.

### Required before live use

- Create the Supabase project and apply migrations `001` through `010` in order.
- Create the Supabase Auth users and ensure matching `it_users` rows exist.
- Configure `.env` files in all four applications using the `.env.example` templates.
- Configure a real SMTP account and sender address for holder/ticket notifications.
- Start and verify all four local applications.
- Verify the real staging-to-ticket flush against a live Supabase project.
- Verify pending-delivery queue recovery by intentionally stopping and restarting the dashboard API.
- Verify Supabase Realtime in the deployed dashboard.
- Verify admin membership and role synchronization.
- Verify ticket reraise and resolution email behavior with real dates and users.

### Deployment

- Choose Render, Railway, Vercel, Netlify, or a VPS deployment model.
- Deploy dashboard backend and chatbot backend as separate services.
- Deploy dashboard frontend and chatbot frontend as separate static sites.
- Configure production CORS origins.
- Configure HTTPS and domain names.
- Configure the chatbot script with the production API URL.
- Run persistent backend processes and configure process restart behavior.
- Configure Supabase production RLS and service-role usage safely.

### Verification and hardening

- Run both backend test suites.
- Run both frontend production builds.
- Add browser automation for login, holder CRUD, ticket operations, and chatbot flows.
- Test mobile and desktop layouts.
- Test rate-limit and authentication failures.
- Add centralized production logging and alerting.
- Add database backups and restore procedures.
- Rotate API keys and Supabase keys if they have been exposed.
- Confirm no secret or service-role key is present in frontend environment variables or source files.

## 7. Recommended build sequence for remaining work

1. Install Node.js and npm on the execution machine.
2. Run all backend tests and frontend builds.
3. Create a dedicated Supabase development project.
4. Run migrations `001` through `010`.
5. Set up local environment variables.
6. Create one admin and one normal IT user.
7. Run all four applications locally.
8. Exercise the complete chatbot-to-dashboard flow.
9. Exercise holder import, email, ticket resolution, reraise, and delivery retry flows.
10. Fix any test or integration failures found.
11. Configure live infrastructure and production secrets.
12. Deploy, smoke-test, and monitor the live system.

## 8. Practical code-reading order

To understand the project from the code itself:

1. Start with `Dashboard/dashboard-backend/src/server.js` to see backend routes and health/auth setup.
2. Read `Dashboard/dashboard-backend/src/routes/holders.js` for Knowledge Base behavior.
3. Read `Dashboard/dashboard-backend/src/routes/tickets.js` for ticket lifecycle behavior.
4. Read `Dashboard/dashboard-backend/src/routes/chatbotBridge.js` for chatbot integration rules.
5. Read `Chatbot/chatbot-backend/src/server.js` for chatbot HTTP endpoints.
6. Read `Chatbot/chatbot-backend/src/flow/flowEngine.js` for the complete conversation state machine.
7. Read `Chatbot/chatbot-backend/src/services/stagingService.js` and `flushWorker.js` for the five-minute holding and retry mechanism.
8. Read `Dashboard/dashboard-frontend/src/App.jsx`, then the five page components.
9. Read migrations `001` through `010` in order to see the database state and business rules.
