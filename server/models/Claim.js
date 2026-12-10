import {
  countRows,
  deleteAllRows,
  findManyRows,
  findRowById,
  insertRow,
  updateRowById,
} from './repository.js';

const TABLE = 'claims';

function mapClaim(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    matchId: row.match_id,
    claimantId: row.claimant_id,
    verificationQuestions: row.verification_questions || [],
    verificationAnswers: row.verification_answers || [],
    verificationResults: row.verification_results || null,
    attemptCount: row.attempt_count || 0,
    lastAttemptAt: row.last_attempt_at,
    status: row.status,
    adminNotes: row.admin_notes || '',
    handoverCode: row.handover_code || '',
    recoveredAt: row.recovered_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const Claim = {
  async create(data) {
    const row = await insertRow(TABLE, {
      match_id: data.matchId,
      claimant_id: data.claimantId,
      verification_questions: data.verificationQuestions || [],
      verification_answers: data.verificationAnswers || [],
      verification_results: data.verificationResults || null,
      attempt_count: data.attemptCount || 0,
      last_attempt_at: data.lastAttemptAt || null,
      status: data.status || 'pending_questions',
      admin_notes: data.adminNotes || '',
      handover_code: data.handoverCode || '',
      recovered_at: data.recoveredAt || null,
    });
    return mapClaim(row);
  },

  async findById(id) {
    return mapClaim(await findRowById(TABLE, id));
  },

  async findActiveForMatchAndClaimant(matchId, claimantId) {
    const rows = await findManyRows(TABLE, {
      eq: { match_id: matchId, claimant_id: claimantId },
      inMap: {
        status: ['pending_questions', 'pending_review', 'approved_pending_handover'],
      },
      limit: 1,
    });
    return mapClaim(rows[0] || null);
  },

  async findByClaimantId(claimantId) {
    const rows = await findManyRows(TABLE, {
      eq: { claimant_id: claimantId },
      orderBy: 'created_at',
      ascending: false,
    });
    return rows.map(mapClaim);
  },

  async findAll({ limit = 100 } = {}) {
    const rows = await findManyRows(TABLE, {
      orderBy: 'created_at',
      ascending: false,
      limit,
    });
    return rows.map(mapClaim);
  },

  async updateById(id, updates) {
    const patch = {};
    if (updates.verificationAnswers !== undefined) patch.verification_answers = updates.verificationAnswers;
    if (updates.verificationResults !== undefined) patch.verification_results = updates.verificationResults;
    if (updates.attemptCount !== undefined) patch.attempt_count = updates.attemptCount;
    if (updates.lastAttemptAt !== undefined) {
      patch.last_attempt_at = updates.lastAttemptAt
        ? new Date(updates.lastAttemptAt).toISOString()
        : null;
    }
    if (updates.status !== undefined) patch.status = updates.status;
    if (updates.adminNotes !== undefined) patch.admin_notes = updates.adminNotes;
    if (updates.handoverCode !== undefined) patch.handover_code = updates.handoverCode;
    if (updates.recoveredAt !== undefined) {
      patch.recovered_at = updates.recoveredAt
        ? new Date(updates.recoveredAt).toISOString()
        : null;
    }
    return mapClaim(await updateRowById(TABLE, id, patch));
  },

  async count(options = {}) {
    return countRows(TABLE, options);
  },

  async clearAll() {
    return deleteAllRows(TABLE);
  },
};
