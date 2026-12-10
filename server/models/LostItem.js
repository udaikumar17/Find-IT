import {
  countRows,
  deleteAllRows,
  deleteRowById,
  findManyRows,
  findRowById,
  insertRow,
  updateRowById,
} from './repository.js';

const TABLE = 'lost_items';

function mapLostItem(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    userId: row.user_id,
    itemName: row.item_name,
    category: row.category,
    description: row.description,
    colour: row.colour,
    brand: row.brand,
    imageUrl: row.image_url,
    imageHash: row.image_hash,
    imageAnalysis: row.image_analysis,
    lastSeenLocation: row.last_seen_location,
    lostAt: row.lost_at,
    privateVerificationFacts: row.private_verification_facts,
    status: row.status,
    isFlagged: row.is_flagged,
    flagReason: row.flag_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const LostItem = {
  async create(data) {
    const row = await insertRow(TABLE, {
      user_id: data.userId,
      item_name: data.itemName,
      category: data.category,
      description: data.description,
      colour: data.colour,
      brand: data.brand || '',
      image_url: data.imageUrl || '',
      image_hash: data.imageHash || '',
      image_analysis: data.imageAnalysis || null,
      last_seen_location: data.lastSeenLocation,
      lost_at: new Date(data.lostAt).toISOString(),
      private_verification_facts: data.privateVerificationFacts || '',
      status: data.status || 'open',
      is_flagged: Boolean(data.isFlagged),
      flag_reason: data.flagReason || '',
    });
    return mapLostItem(row);
  },

  async findById(id) {
    return mapLostItem(await findRowById(TABLE, id));
  },

  async findByUserId(userId) {
    const rows = await findManyRows(TABLE, { eq: { user_id: userId } });
    return rows.map(mapLostItem);
  },

  async findMany({ category, status, search, isFlagged = false, limit = 12, page = 1 } = {}) {
    const eq = {};
    if (isFlagged !== undefined) eq.is_flagged = isFlagged;
    if (category) eq.category = category;
    if (status) eq.status = status;

    const orFilters = search
      ? [
          { type: 'ilike', col: 'item_name', val: search },
          { type: 'ilike', col: 'description', val: search },
          { type: 'ilike', col: 'last_seen_location', val: search },
        ]
      : undefined;

    const rows = await findManyRows(TABLE, {
      eq,
      orFilters,
      orderBy: 'created_at',
      ascending: false,
      limit,
      offset: (page - 1) * limit,
    });
    return rows.map(mapLostItem);
  },

  async findCandidatesForCategory(category) {
    const rows = await findManyRows(TABLE, {
      eq: { is_flagged: false },
      inMap: { status: ['open', 'matched'] },
      orFilters: [
        { type: 'eq', col: 'category', val: category },
        { type: 'eq', col: 'category', val: 'Other Accessories' },
      ],
      limit: 20,
    });
    return rows.map(mapLostItem);
  },

  async count(eq = {}) {
    return countRows(TABLE, { eq });
  },

  async updateById(id, updates) {
    const patch = {};
    if (updates.itemName !== undefined) patch.item_name = updates.itemName;
    if (updates.description !== undefined) patch.description = updates.description;
    if (updates.colour !== undefined) patch.colour = updates.colour;
    if (updates.brand !== undefined) patch.brand = updates.brand;
    if (updates.lastSeenLocation !== undefined) patch.last_seen_location = updates.lastSeenLocation;
    if (updates.privateVerificationFacts !== undefined) patch.private_verification_facts = updates.privateVerificationFacts;
    if (updates.imageAnalysis !== undefined) patch.image_analysis = updates.imageAnalysis;
    if (updates.status !== undefined) patch.status = updates.status;
    if (updates.isFlagged !== undefined) patch.is_flagged = updates.isFlagged;
    if (updates.flagReason !== undefined) patch.flag_reason = updates.flagReason;

    return mapLostItem(await updateRowById(TABLE, id, patch));
  },

  async deleteById(id) {
    return deleteRowById(TABLE, id);
  },

  async clearAll() {
    return deleteAllRows(TABLE);
  },
};
