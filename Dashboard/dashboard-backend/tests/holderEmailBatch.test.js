import { describe, expect, it, vi } from 'vitest';
import {
  releaseHolderEmail,
  reserveHolderEmail,
  sendHolderEmailBatch
} from '../src/services/holderEmailBatch.js';

describe('holder email batch sending', () => {
  it('does not stop after one failed result', async () => {
    const sendEmail = vi.fn(async (holder) => ({ sent: holder.id === 2 }));
    const holders = [{ id: 1 }, { id: 2 }];

    const result = await sendHolderEmailBatch(holders, {
      sendEmail,
      delayMs: 0
    });

    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ sent: 1, failed: 1 });
  });

  it('continues after an unexpected send exception and logs the failed attempt', async () => {
    const onFailure = vi.fn();
    const sendEmail = vi.fn(async (holder) => {
      if (holder.id === 1) throw new Error('connection timeout');
      return { sent: true };
    });

    const result = await sendHolderEmailBatch([{ id: 1 }, { id: 2 }], {
      sendEmail,
      onFailure,
      delayMs: 0
    });

    expect(onFailure).toHaveBeenCalledWith(
      { id: 1 },
      expect.objectContaining({ message: 'connection timeout' })
    );
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ sent: 1, failed: 1 });
  });

  it('reserves an active holder only once', () => {
    expect(reserveHolderEmail(45)).toBe(true);
    expect(reserveHolderEmail('45')).toBe(false);
    releaseHolderEmail(45);
    expect(reserveHolderEmail(45)).toBe(true);
    releaseHolderEmail(45);
  });
});
