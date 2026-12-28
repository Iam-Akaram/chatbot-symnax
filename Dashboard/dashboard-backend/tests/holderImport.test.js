import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getSupabaseAdmin: vi.fn(),
  sendHolderWelcomeEmail: vi.fn(),
  sendHolderLaptopDetailsEmail: vi.fn(),
  logHolderLaptopDetailsFailure: vi.fn()
}));

vi.mock('../src/config/supabase.js', () => ({
  getSupabaseAdmin: mocks.getSupabaseAdmin
}));

vi.mock('../src/middleware/supabaseAuth.js', () => ({
  supabaseAuth: (req, res, next) => next()
}));

vi.mock('../src/services/emailService.js', () => ({
  sendHolderWelcomeEmail: mocks.sendHolderWelcomeEmail,
  sendHolderLaptopDetailsEmail: mocks.sendHolderLaptopDetailsEmail,
  logHolderLaptopDetailsFailure: mocks.logHolderLaptopDetailsFailure
}));

import holdersRouter from '../src/routes/holders.js';

describe('Excel holder import endpoint', () => {
  let insertedRows;
  let app;

  beforeEach(() => {
    vi.clearAllMocks();
    insertedRows = [];
    const upsert = vi.fn((rows) => {
      insertedRows = rows;
      return {
        select: vi.fn().mockResolvedValue({
          data: rows.map((row, index) => ({ ...row, id: index + 1 })),
          error: null
        })
      };
    });
    mocks.getSupabaseAdmin.mockReturnValue({
      from: vi.fn(() => ({ upsert }))
    });
    app = express();
    app.use(express.json(), holdersRouter);
  });

  it('inserts rows without sending any email and marks them as Excel imports', async () => {
    const response = await request(app)
      .post('/import')
      .send({
        holders: [
          {
            username: 'Employee One',
            employeeId: '000104',
            laptopSerialNo: '000DL001',
            laptopName: 'Dell Latitude',
            laptopModel: '5430',
            email: 'employee@example.test'
          }
        ]
      });

    expect(response.status).toBe(201);
    expect(response.body.importedCount).toBe(1);
    expect(insertedRows[0]).toMatchObject({
      employee_id: '000104',
      laptop_serial_no: '000DL001',
      inserted_via: 'excel_import'
    });
    expect(mocks.sendHolderWelcomeEmail).not.toHaveBeenCalled();
    expect(mocks.sendHolderLaptopDetailsEmail).not.toHaveBeenCalled();
  });
});
