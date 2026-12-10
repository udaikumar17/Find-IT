import {
  countRows,
  deleteAllRows,
  findManyRows,
  findOneRow,
  findRowById,
  insertRow,
  updateRowById,
} from './repository.js';

const TABLE = 'matches';

function mapMatch(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    lostItemId: row.lost_item_id,
    foundItemId: row.found_item_id,
    imageScore: row.image_score,
    descriptionScore: row.description_score,
    locationScore: row.location_score,
    timeScore: row.time_score,
    overallScore: row.overall_score,
    confidenceTier: row.confidence_tier,
    explanation: row.explanation,
    status: row.status,
    agentResults: row.agent_results || {},
    isSimulatedAI: row.is_simulated_ai,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const Match = {
  async upsertPair({ lostItemId, foundItemId, ...fields }) {
    const existing = await findOneRow(TABLE, {
      lost_item_id: lostItemId,
      found_item_id: foundItemId,
    });

    const payload = {
      image_score: fields.imageScore,
      description_score: fields.descriptionScore,
      location_score: fields.locationScore,
      time_score: fields.timeScore,
      overall_score: fields.overallScore,
      confidence_tier: fields.confidenceTier,
      explanation: fields.explanation,
      agent_results: fields.agentResults || {},
      is_simulated_ai: Boolean(fields.isSimulatedAI),
    };

    if (existing) {
      return mapMatch(await updateRowById(TABLE, existing.id, payload));
    }

    return mapMatch(
      await insertRow(TABLE, {
        lost_item_id: lostItemId,
        found_item_id: foundItemId,
        status: 'pending',
        ...payload,
      })
    );
  },

  async findById(id) {
    return mapMatch(await findRowById(TABLE, id));
  },

  async findOneByPair(lostItemId, foundItemId) {
    return mapMatch(
      await findOneRow(TABLE, {
        lost_item_id: lostItemId,
        found_item_id: foundItemId,
      })
    );
  },

  async findAll({ limit = 50 } = {}) {
    const rows = await findManyRows(TABLE, {
      orderBy: 'overall_score',
      ascending: false,
      limit,
    });
    return rows.map(mapMatch);
  },

  async findByItemIds(lostIds = [], foundIds = []) {
    const orFilters = [];
    if (lostIds.length > 0) {
      orFilters.push({ type: 'in', col: 'lost_item_id', val: lostIds });
    }
    if (foundIds.length > 0) {
      orFilters.push({ type: 'in', col: 'found_item_id', val: foundIds });
    }
    if (orFilters.length === 0) return [];

    const rows = await findManyRows(TABLE, {
      orFilters,
      orderBy: 'overall_score',
      ascending: false,
      limit: 50,
    });
    return rows.map(mapMatch);
  },

  async updateById(id, updates) {
    const patch = {};
    if (updates.status !== undefined) patch.status = updates.status;
    return mapMatch(await updateRowById(TABLE, id, patch));
  },

  async count(eq = {}) {
    return countRows(TABLE, { eq });
  },

  async clearAll() {
    return deleteAllRows(TABLE);
  },
};
