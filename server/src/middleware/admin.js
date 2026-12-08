import { supabase } from '../config/supabase.js';
import { ApiError } from '../utils/ApiError.js';
import { unwrap } from '../utils/db.js';

// Use after requireAuth. The role is read from the database on every admin request (not trusted from the JWT),
// so removing someone's admin access takes effect immediately.
export async function requireAdmin(req, _res, next) {
  const user = unwrap(await supabase.from('users').select('id, role').eq('id', req.user.id).maybeSingle());
  if (user?.role !== 'admin') throw new ApiError(403, 'Admins only.');
  req.user.role = 'admin';
  next();
}
