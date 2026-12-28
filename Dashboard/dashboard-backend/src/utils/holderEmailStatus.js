export function attachLatestHolderEmailStatus(holders, emailLogs) {
  const latestStatusByHolder = new Map();

  for (const log of emailLogs) {
    const holderId = String(log.holder_id);
    const current = latestStatusByHolder.get(holderId);
    const logTime = Date.parse(log.sent_at);
    const currentTime = current ? Date.parse(current.sent_at) : -Infinity;
    if (
      !current ||
      logTime > currentTime ||
      (logTime === currentTime && Number(log.id) > Number(current.id))
    ) {
      latestStatusByHolder.set(holderId, log);
    }
  }

  return holders.map((holder) => {
    const latestLog = latestStatusByHolder.get(String(holder.id));
    const status = latestLog
      ? latestLog.success
        ? 'sent'
        : 'failed'
      : holder.inserted_via === 'excel_import'
        ? 'imported_pending'
        : null;
    return {
      ...holder,
      laptop_email_status: status,
      laptop_email_status_log_id: latestLog?.id ?? null
    };
  });
}
