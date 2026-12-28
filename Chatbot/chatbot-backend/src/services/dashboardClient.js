import { env } from '../config/env.js';

const DEFAULT_CATEGORIES = [
  { code: 'battery', label: 'Battery' },
  { code: 'charger', label: 'Charger' },
  { code: 'screen', label: 'Screen / Display' },
  { code: 'keyboard', label: 'Keyboard' },
  { code: 'trackpad', label: 'Trackpad' },
  { code: 'slow', label: 'Slow or Hanging' },
  { code: 'software', label: 'Software / OS' },
  { code: 'network', label: 'Network / WiFi' },
  { code: 'bluetooth', label: 'Bluetooth' },
  { code: 'overheating', label: 'Overheating / Fan' },
  { code: 'other', label: 'Other' }
];

const DEFAULT_CONTACTS = {
  company_name: 'Gllenmaxx',
  contact_phone: '+917906534729',
  support_email: 'hr@gllenmaxx.com',
  website: 'https://www.gllenmaxx.com/',
  working_hours: 'Mon to Sat 9:30AM to 6:30PM IST'
};

async function fetchJson(path, options = {}, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${env.dashboardApiUrl}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': env.dashboardApiKey,
        ...(options.headers || {})
      }
    });
    const text = await res.text();
    let json = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = { raw: text };
    }
    if (!res.ok) {
      const err = new Error(json.error || `Dashboard API HTTP ${res.status}`);
      err.statusCode = res.status;
      throw err;
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function loginChatbotHolder(email, password) {
  return fetchJson('/api/chatbot/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
}

export async function notifyTicketSubmitted(payload) {
  return fetchJson('/api/chatbot/notifications/submission', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function checkEmployee(employeeId) {
  return fetchJson(`/api/chatbot/holders/check?employeeId=${encodeURIComponent(employeeId)}`);
}

export async function verifyHolder(employeeId, serial) {
  return fetchJson(
    `/api/chatbot/holders/verify?employeeId=${encodeURIComponent(employeeId)}&serial=${encodeURIComponent(serial)}`
  );
}

export async function getPendingIssues(employeeId, serial) {
  return fetchJson(
    `/api/chatbot/issues/pending?employeeId=${encodeURIComponent(employeeId)}&serial=${encodeURIComponent(serial)}`
  );
}

export async function getTicketForReraise(employeeId, serial, ticketNumber) {
  const params = new URLSearchParams({ employeeId, serial, ticketNumber });
  return fetchJson(`/api/chatbot/tickets/lookup?${params.toString()}`);
}

export async function reraiseDashboardTicket(payload) {
  return fetchJson('/api/chatbot/tickets/reraise', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function getCategories() {
  try {
    const data = await fetchJson('/api/chatbot/categories', {}, 3000);
    return data.categories?.length ? data.categories : DEFAULT_CATEGORIES;
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export async function getContacts() {
  try {
    const data = await fetchJson('/api/chatbot/contacts', {}, 3000);
    return data.contacts || DEFAULT_CONTACTS;
  } catch {
    return DEFAULT_CONTACTS;
  }
}

export async function pingDashboardHealth() {
  try {
    const data = await fetchJson('/api/health', {}, 2500);
    return { reachable: true, ...data };
  } catch (err) {
    return { reachable: false, error: err.message };
  }
}

// Retries 3 times with backoff before the caller queues the ticket for later delivery.
export async function createDashboardTicketWithRetry(payload) {
  const delays = [500, 1500, 3000];
  let lastError = null;

  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await fetchJson('/api/chatbot/tickets', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    } catch (err) {
      lastError = err;
      // Do not retry 4xx validation/not-found errors
      if (err.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
        throw err;
      }
      if (attempt < delays.length) {
        await wait(delays[attempt]);
      }
    }
  }

  throw lastError || new Error('Dashboard API unreachable after retries');
}
