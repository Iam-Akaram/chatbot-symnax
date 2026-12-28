import { describe, expect, it } from 'vitest';
import { attachLatestHolderEmailStatus } from '../src/utils/holderEmailStatus.js';

describe('latest holder email status', () => {
  it('marks a successful latest attempt as sent', () => {
    const [holder] = attachLatestHolderEmailStatus(
      [{ id: 1, inserted_via: 'manual' }],
      [{ id: 10, holder_id: 1, success: true, sent_at: '2026-12-01T10:00:00Z' }]
    );

    expect(holder.laptop_email_status).toBe('sent');
    expect(holder.laptop_email_status_log_id).toBe(10);
  });

  it('marks a failed latest attempt as failed', () => {
    const [holder] = attachLatestHolderEmailStatus(
      [{ id: 1, inserted_via: 'manual' }],
      [{ id: 10, holder_id: 1, success: false, sent_at: '2026-12-01T10:00:00Z' }]
    );

    expect(holder.laptop_email_status).toBe('failed');
  });

  it('marks an Excel-imported holder without an email attempt as pending', () => {
    const [holder] = attachLatestHolderEmailStatus(
      [{ id: 1, inserted_via: 'excel_import' }],
      []
    );

    expect(holder.laptop_email_status).toBe('imported_pending');
  });

  it('does not mark a manually added holder that has no email log', () => {
    const [holder] = attachLatestHolderEmailStatus(
      [{ id: 1, inserted_via: 'manual' }],
      []
    );

    expect(holder.laptop_email_status).toBeNull();
  });

  it('uses the newest attempt so a retry after failure becomes sent', () => {
    const [holder] = attachLatestHolderEmailStatus(
      [{ id: 1, inserted_via: 'excel_import' }],
      [
        { id: 10, holder_id: 1, success: false, sent_at: '2026-12-01T10:00:00Z' },
        { id: 11, holder_id: 1, success: true, sent_at: '2026-12-01T10:01:00Z' }
      ]
    );

    expect(holder.laptop_email_status).toBe('sent');
    expect(holder.laptop_email_status_log_id).toBe(11);
  });
});
