import crypto from 'crypto';
import { getMemoryTable, getSupabaseClient } from '../config/db.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

function clone(obj) {
  return obj === undefined ? undefined : JSON.parse(JSON.stringify(obj));
}

function matchesFilter(row, options = {}) {
  if (options.eq) {
    for (const [col, val] of Object.entries(options.eq)) {
      if (row[col] !== val) return false;
    }
  }
  if (options.inMap) {
    for (const [col, arr] of Object.entries(options.inMap)) {
      if (!Array.isArray(arr) || !arr.includes(row[col])) return false;
    }
  }
  if (options.orFilters && options.orFilters.length > 0) {
    const ok = options.orFilters.some((cond) => {
      if (cond.type === 'eq') return row[cond.col] === cond.val;
      if (cond.type === 'in')
        return Array.isArray(cond.val) && cond.val.includes(row[cond.col]);
      if (cond.type === 'ilike') {
        return String(row[cond.col] || '')
          .toLowerCase()
          .includes(String(cond.val || '').toLowerCase());
      }
      return false;
    });
    if (!ok) return false;
  }
  return true;
}

export async function insertRow(table, rowData) {
  const supabase = getSupabaseClient();
  const now = new Date().toISOString();
  const payload = {
    id: rowData.id || crypto.randomUUID(),
    ...rowData,
    created_at: rowData.created_at || now,
    updated_at: rowData.updated_at || now,
  };

  if (supabase) {
    const { data, error } = await supabase
      .from(table)
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  const list = getMemoryTable(table);
  const stored = clone(payload);
  list.push(stored);
  return clone(stored);
}

export async function findRowById(table, id) {
  if (!isValidUuid(id)) return null;
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data || null;
  }

  const row = getMemoryTable(table).find((r) => r.id === id);
  return row ? clone(row) : null;
}

export async function findOneRow(table, eq = {}) {
  const rows = await findManyRows(table, { eq, limit: 1 });
  return rows[0] || null;
}

export async function findManyRows(table, options = {}) {
  const {
    eq,
    inMap,
    orFilters,
    orderBy = 'created_at',
    ascending = false,
    limit,
    offset = 0,
  } = options;

  const supabase = getSupabaseClient();
  if (supabase) {
    let query = supabase.from(table).select('*');
    if (eq) {
      for (const [col, val] of Object.entries(eq)) {
        query = query.eq(col, val);
      }
    }
    if (inMap) {
      for (const [col, arr] of Object.entries(inMap)) {
        if (!Array.isArray(arr) || arr.length === 0) return [];
        query = query.in(col, arr);
      }
    }
    if (orFilters && orFilters.length > 0) {
      const expr = orFilters
        .map((cond) => {
          if (cond.type === 'eq') return `${cond.col}.eq.${cond.val}`;
          if (cond.type === 'in') {
            if (!cond.val || cond.val.length === 0) return null;
            return `${cond.col}.in.(${cond.val.join(',')})`;
          }
          if (cond.type === 'ilike') return `${cond.col}.ilike.%${cond.val}%`;
          return null;
        })
        .filter(Boolean)
        .join(',');
      if (!expr) return [];
      query = query.or(expr);
    }
    if (orderBy) {
      query = query.order(orderBy, { ascending });
    }
    if (typeof limit === 'number') {
      query = query.range(offset, offset + limit - 1);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data || [];
  }

  let rows = getMemoryTable(table).filter((r) =>
    matchesFilter(r, { eq, inMap, orFilters })
  );

  if (orderBy) {
    rows.sort((a, b) => {
      const av = a[orderBy];
      const bv = b[orderBy];
      if (av === bv) return 0;
      if (av === undefined || av === null) return 1;
      if (bv === undefined || bv === null) return -1;
      const cmp = av < bv ? -1 : 1;
      return ascending ? cmp : -cmp;
    });
  }

  if (typeof limit === 'number') {
    rows = rows.slice(offset, offset + limit);
  } else if (offset > 0) {
    rows = rows.slice(offset);
  }

  return rows.map(clone);
}

export async function countRows(table, options = {}) {
  const supabase = getSupabaseClient();
  if (supabase) {
    let query = supabase.from(table).select('*', { count: 'exact', head: true });
    if (options.eq) {
      for (const [col, val] of Object.entries(options.eq)) {
        query = query.eq(col, val);
      }
    }
    if (options.inMap) {
      for (const [col, arr] of Object.entries(options.inMap)) {
        if (!Array.isArray(arr) || arr.length === 0) return 0;
        query = query.in(col, arr);
      }
    }
    const { count, error } = await query;
    if (error) throw new Error(error.message);
    return count || 0;
  }

  return getMemoryTable(table).filter((r) => matchesFilter(r, options)).length;
}

export async function updateRowById(table, id, patch) {
  if (!isValidUuid(id)) return null;
  const payload = {
    ...patch,
    updated_at: new Date().toISOString(),
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from(table)
      .update(payload)
      .eq('id', id)
      .select()
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data || null;
  }

  const list = getMemoryTable(table);
  const idx = list.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...clone(payload) };
  return clone(list[idx]);
}

export async function updateManyRows(table, eq = {}, patch = {}) {
  const payload = {
    ...patch,
    updated_at: new Date().toISOString(),
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    let query = supabase.from(table).update(payload);
    for (const [col, val] of Object.entries(eq)) {
      query = query.eq(col, val);
    }
    const { error } = await query;
    if (error) throw new Error(error.message);
    return;
  }

  const list = getMemoryTable(table);
  for (let i = 0; i < list.length; i++) {
    if (matchesFilter(list[i], { eq })) {
      list[i] = { ...list[i], ...clone(payload) };
    }
  }
}

export async function deleteRowById(table, id) {
  if (!isValidUuid(id)) return false;
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
  }

  const list = getMemoryTable(table);
  const idx = list.findIndex((r) => r.id === id);
  if (idx === -1) return false;
  list.splice(idx, 1);
  return true;
}

export async function deleteAllRows(table) {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase
      .from(table)
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) throw new Error(error.message);
    return;
  }

  const list = getMemoryTable(table);
  list.length = 0;
}
