const activeHolderEmailIds = new Set();

export function reserveHolderEmail(holderId) {
  const id = String(holderId);
  if (activeHolderEmailIds.has(id)) return false;
  activeHolderEmailIds.add(id);
  return true;
}

export function releaseHolderEmail(holderId) {
  activeHolderEmailIds.delete(String(holderId));
}

export async function sendHolderEmailBatch(
  holders,
  { sendEmail, onFailure, delayMs = 300 } = {}
) {
  let sent = 0;
  let failed = 0;

  for (let index = 0; index < holders.length; index += 1) {
    const holder = holders[index];
    try {
      const result = await sendEmail(holder);
      if (result?.sent) {
        sent += 1;
      } else {
        failed += 1;
      }
    } catch (error) {
      failed += 1;
      console.error(`[holder email failed] Holder ${holder.id}:`, error);
      try {
        await onFailure?.(holder, error);
      } catch (logError) {
        console.error(`[holder email failure log failed] Holder ${holder.id}:`, logError);
      }
    } finally {
      releaseHolderEmail(holder.id);
    }

    if (index < holders.length - 1 && delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  return { sent, failed };
}
