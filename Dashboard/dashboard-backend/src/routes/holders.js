import express from 'express';
import { getSupabaseAdmin } from '../config/supabase.js';
import { supabaseAuth } from '../middleware/supabaseAuth.js';
import { validate } from '../middleware/errorHandler.js';
import {
  holderSchema,
  bulkDeleteHoldersSchema,
  bulkImportHoldersSchema,
  bulkHolderEmailSchema
} from '../validators/schemas.js';
import { normalizeCode } from '../utils/normalize.js';
import { attachLatestHolderEmailStatus } from '../utils/holderEmailStatus.js';
import {
  sendHolderWelcomeEmail,
  sendHolderLaptopDetailsEmail,
  logHolderLaptopDetailsFailure
} from '../services/emailService.js';
import {
  reserveHolderEmail,
  releaseHolderEmail,
  sendHolderEmailBatch
} from '../services/holderEmailBatch.js';

const router = express.Router();
router.use(supabaseAuth);

// GET /api/holders?q=&page=1&limit=10
router.get('/', async (req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const q = String(req.query.q || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(500, Math.max(1, Number(req.query.limit || 20)));
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const requestedIds = req.query.ids
      ? String(req.query.ids).split(',').map(Number)
      : null;

    if (
      requestedIds &&
      (requestedIds.length === 0 ||
        requestedIds.length > 500 ||
        requestedIds.some((id) => !Number.isInteger(id) || id <= 0))
    ) {
      return res.status(400).json({ error: 'Invalid holder IDs' });
    }

    let query = supabase
      .from('laptop_holders')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (requestedIds) {
      query = query.in('id', requestedIds);
    } else {
      query = query.range(from, to);
    }

    if (q && !requestedIds) {
      const safe = q.replace(/[%_,]/g, '');
      query = query.or(
        `username.ilike.%${safe}%,employee_id.ilike.%${safe}%,laptop_serial_no.ilike.%${safe}%,laptop_name.ilike.%${safe}%,laptop_model.ilike.%${safe}%,email.ilike.%${safe}%`
      );
    }

    const { data, count, error } = await query;
    if (error) throw error;

    const holders = data || [];
    let holdersWithEmailStatus = holders;
    if (holders.length > 0) {
      const emailLogs = [];
      let emailLogFrom = 0;
      const emailLogPageSize = 1000;
      while (true) {
        const { data: emailLogPage, error: emailLogError } = await supabase
          .from('email_log')
          .select('id, holder_id, success, sent_at')
          .in('holder_id', holders.map((holder) => holder.id))
          .in('type', ['holder_added', 'laptop_details'])
          .order('id', { ascending: true })
          .range(emailLogFrom, emailLogFrom + emailLogPageSize - 1);
        if (emailLogError) throw emailLogError;
        emailLogs.push(...(emailLogPage || []));
        if ((emailLogPage || []).length < emailLogPageSize) break;
        emailLogFrom += emailLogPageSize;
      }
      holdersWithEmailStatus = attachLatestHolderEmailStatus(holders, emailLogs);
    }

    res.json({
      holders: holdersWithEmailStatus,
      total: count || 0,
      page,
      limit
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/holders
router.post('/', validate(holderSchema), async (req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const { username, employeeId, laptopSerialNo, laptopName, laptopModel, email } = req.body;
    const cleanEmployeeId = normalizeCode(employeeId);
    const cleanSerial = normalizeCode(laptopSerialNo);

    const { data, error } = await supabase
      .from('laptop_holders')
      .insert({
        username,
        employee_id: cleanEmployeeId,
        laptop_serial_no: cleanSerial,
        laptop_name: laptopName || 'Company Laptop',
        laptop_model: laptopModel || '',
        email: email.toLowerCase()
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        return res.status(409).json({
          error: 'A laptop holder with this serial number or employee-serial pair already exists.'
        });
      }
      throw error;
    }

    const emailResult = await sendHolderWelcomeEmail(data);

    res.status(201).json({
      holder: data,
      emailResult
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/holders/import
router.post('/import', validate(bulkImportHoldersSchema), async (req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const rows = req.body.holders.map((h) => ({
      username: h.username,
      employee_id: normalizeCode(h.employeeId),
      laptop_serial_no: normalizeCode(h.laptopSerialNo),
      laptop_name: h.laptopName || 'Company Laptop',
      laptop_model: h.laptopModel || '',
      email: h.email.toLowerCase(),
      inserted_via: 'excel_import'
    }));

    const { data, error } = await supabase
      .from('laptop_holders')
      .upsert(rows, { onConflict: 'laptop_serial_no', ignoreDuplicates: true })
      .select('*');

    if (error) throw error;

    res.status(201).json({
      importedCount: (data || []).length,
      skippedCount: rows.length - (data || []).length,
      holders: data || []
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/holders/send-laptop-email/bulk
router.post('/send-laptop-email/bulk', validate(bulkHolderEmailSchema), async (req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const ids = req.body.ids;
    const { data, error } = await supabase
      .from('laptop_holders')
      .select('*')
      .in('id', ids);

    if (error) throw error;
    const holdersById = new Map((data || []).map((holder) => [String(holder.id), holder]));
    if (holdersById.size !== ids.length) {
      return res.status(404).json({ error: 'One or more laptop holders were not found' });
    }

    const accepted = [];
    const alreadySendingIds = [];
    for (const id of ids) {
      const holder = holdersById.get(String(id));
      if (reserveHolderEmail(holder.id)) {
        accepted.push(holder);
      } else {
        alreadySendingIds.push(holder.id);
      }
    }

    res.status(202).json({
      acceptedIds: accepted.map((holder) => holder.id),
      alreadySendingIds
    });

    if (accepted.length > 0) {
      setImmediate(() => {
        void sendHolderEmailBatch(accepted, {
          sendEmail: sendHolderLaptopDetailsEmail,
          onFailure: logHolderLaptopDetailsFailure
        }).then(({ sent, failed }) => {
          console.info(`[bulk holder email complete] ${sent} sent, ${failed} failed`);
        }).catch((batchError) => {
          console.error('[bulk holder email batch failed]', batchError);
          accepted.forEach((holder) => releaseHolderEmail(holder.id));
        });
      });
    }
  } catch (err) {
    next(err);
  }
});

// PUT /api/holders/:id
router.put('/:id', validate(holderSchema), async (req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const id = Number(req.params.id);
    const { username, employeeId, laptopSerialNo, laptopName, laptopModel, email, notifyHolder } = req.body;
    const cleanEmployeeId = normalizeCode(employeeId);
    const cleanSerial = normalizeCode(laptopSerialNo);

    const { data, error } = await supabase
      .from('laptop_holders')
      .update({
        username,
        employee_id: cleanEmployeeId,
        laptop_serial_no: cleanSerial,
        laptop_name: laptopName || 'Company Laptop',
        laptop_model: laptopModel || '',
        email: email.toLowerCase(),
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') {
        return res.status(409).json({
          error: 'Another record already uses that laptop serial number.'
        });
      }
      throw error;
    }

    let emailResult = null;
    if (notifyHolder) {
      emailResult = await sendHolderLaptopDetailsEmail(data);
    }

    res.json({ holder: data, emailResult });
  } catch (err) {
    next(err);
  }
});

// POST /api/holders/:id/send-laptop-email (Triggered when IT clicks email icon on holder row)
router.post('/:id/send-laptop-email', async (req, res, next) => {
  try {
    const supabase = getSupabaseAdmin();
    const id = Number(req.params.id);

    const { data: holder, error } = await supabase
      .from('laptop_holders')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!holder) return res.status(404).json({ error: 'Laptop holder not found' });

    if (!reserveHolderEmail(holder.id)) {
      return res.status(409).json({ error: 'An email is already being sent to this holder' });
    }
    try {
      const emailResult = await sendHolderLaptopDetailsEmail(holder);
      res.json({
        message: `Laptop details sent to ${holder.email}`,
        emailResult
      });
    } finally {
      releaseHolderEmail(holder.id);
    }
  } catch (err) {
    next(err);
  }
});

// Helper to cascade-delete tickets by holder ID and serial number
async function deleteHoldersAndTickets(ids) {
  const supabase = getSupabaseAdmin();
  const { data: holders, error: fetchErr } = await supabase
    .from('laptop_holders')
    .select('id, laptop_serial_no')
    .in('id', ids);

  if (fetchErr) throw fetchErr;
  if (!holders || holders.length === 0) return { deletedHolders: 0, deletedTickets: 0 };

  const serials = holders.map((h) => h.laptop_serial_no);

  // Delete all tickets associated with holder_id OR laptop_serial_no (per user requirement)
  const { data: deletedTicketsByHolder } = await supabase
    .from('tickets')
    .delete()
    .in('holder_id', ids)
    .select('id');

  const { data: deletedTicketsBySerial } = await supabase
    .from('tickets')
    .delete()
    .in('laptop_serial_no', serials)
    .select('id');

  const { error: delHolderErr } = await supabase
    .from('laptop_holders')
    .delete()
    .in('id', ids);

  if (delHolderErr) throw delHolderErr;

  return {
    deletedHolders: holders.length,
    deletedTickets: (deletedTicketsByHolder?.length || 0) + (deletedTicketsBySerial?.length || 0)
  };
}

// POST /api/holders/bulk-delete
router.post('/bulk-delete', validate(bulkDeleteHoldersSchema), async (req, res, next) => {
  try {
    const result = await deleteHoldersAndTickets(req.body.ids);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/holders/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid holder id' });
    }
    const result = await deleteHoldersAndTickets([id]);
    if (result.deletedHolders === 0) {
      return res.status(404).json({ error: 'Laptop holder not found' });
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
