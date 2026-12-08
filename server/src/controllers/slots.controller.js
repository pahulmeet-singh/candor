import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import { generateSlots, slotConfig } from '../services/slot.service.js';
import { unwrap } from '../utils/db.js';

// One query tells us which slots in the window are taken (by anyone) and which of those are the caller's own.
export async function list(req, res) {
  const days = generateSlots();
  const all = days.flatMap((day) => day.slots);
  const taken = new Map();
  const blocked = new Set(); // slots an admin has closed

  if (all.length) {
    const rows = unwrap(
      await supabase
        .from('interviews')
        .select('scheduled_at, user_id')
        .neq('status', 'cancelled')
        .gte('scheduled_at', all[0])
        .lte('scheduled_at', all[all.length - 1]),
    );
    for (const row of rows) taken.set(new Date(row.scheduled_at).toISOString(), row.user_id);

    const closed = unwrap(await supabase.from('blocked_slots').select('starts_at').gte('starts_at', all[0]).lte('starts_at', all[all.length - 1]));
    for (const row of closed) blocked.add(new Date(row.starts_at).toISOString());
  }

  res.json({
    timezone: slotConfig.tz,
    slotMinutes: slotConfig.slotMinutes,
    sessionMinutes: env.SESSION_MINUTES,
    days: days.map((day) => ({
      date: day.date,
      slots: day.slots.map((startsAt) => ({
        startsAt,
        status: taken.has(startsAt) ? (taken.get(startsAt) === req.user.id ? 'mine' : 'taken') : blocked.has(startsAt) ? 'blocked' : 'open',
      })),
    })),
  });
}
