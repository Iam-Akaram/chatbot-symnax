import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/server.js';
import { getInitialGreeting } from '../src/flow/flowEngine.js';
import { formatRemaining, normalizeCode } from '../src/services/stagingService.js';

describe('chatbot-backend unit & flow checks', () => {
  it('starts with employee email login', async () => {
    const greeting = await getInitialGreeting();
    expect(greeting.messages[0]).toContain('sign in');
    expect(greeting.inputMode).toBe('text');
    expect(greeting.placeholder).toContain('email');
  });

  it('normalizes codes and formats remaining time', () => {
    expect(normalizeCode(' dl5420x9a1 ')).toBe('DL5420X9A1');
    expect(formatRemaining(110)).toBe('1 minute 50 seconds');
    expect(formatRemaining(45)).toBe('45 seconds');
  });

  it('responds ok on GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('chatbot-backend');
    expect(res.body.status).toBe('ok');
  });

  it('does not expose the manual flush route', async () => {
    const res = await request(app).post('/api/chat/flush-now');
    expect(res.status).toBe(404);
  });

  it('creates a chat session and asks for employee email', async () => {
    const res = await request(app).post('/api/chat/session').send({});
    expect(res.status).toBe(200);
    expect(res.body.sessionId).toBeTruthy();
    expect(res.body.reply.inputMode).toBe('text');
    expect(res.body.reply.placeholder).toContain('email');
  });
});
