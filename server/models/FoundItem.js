import {
  countRows,
  deleteAllRows,
  findManyRows,
  findRowById,
  insertRow,
  updateRowById,
} from './repository.js';

const TABLE = 'found_items';

function mapFoundItem(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    finderId: row.finder_id,
    category: row.category,
    description: row.description,
    colour: row.colour,
    brand: row.brand,
    imageUrl: row.image_url,
    imageHash: row.image_hash,
    imageAnalysis: row.image_analysis,
    foundLocation: row.found_location,
    foundAt: row.found_at,
    privateCharacteristics: row.private_characteristics,
    status: row.status,
    isFlagged: row.is_flagged,
    flagReason: row.flag_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const FoundItem = {
  async create(data) {
    const row = await insertRow(TABLE, {
      finder_id: data.finderId,
      category: data.category,
      description: data.description,
      colour: data.colour,
      brand: data.brand || '',
      image_url: data.imageUrl || '',
      image_hash: data.imageHash || '',
      image_analysis: data.imageAnalysis || null,
      found_location: data.foundLocation,
      found_at: new Date(data.foundAt).toISOString(),
      private_characteristics: data.privateCharacteristics || '',
      status: data.status || 'open',
      is_flagged: Boolean(data.isFlagged),
      flag_reason: data.flagReason || '',
    });
    return mapFoundItem(row);
  },

  async findById(id) {
    return mapFoundItem(await findRowById(TABLE, id));
  },

  async findByFinderId(finderId) {
    const rows = await findManyRows(TABLE, { eq: { finder_id: finderId } });
    return rows.map(mapFoundItem);
  },

  async findMany({ category, status, search, isFlagged = false, limit = 12, page = 1 } = {}) {
    const eq = {};
    if (isFlagged !== undefined) eq.is_flagged = isFlagged;
    if (category) eq.category = category;
    if (status) eq.status = status;

    const orFilters = search
      ? [
          { type: 'ilike', col: 'description', val: search },
          { type: 'ilike', col: 'found_location', val: search },
          { type: 'ilike', col: 'colour', val: search },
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
    return rows.map(mapFoundItem);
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
    return rows.map(mapFoundItem);
  },

  async count(eq = {}) {
    return countRows(TABLE, { eq });
  },

  async updateById(id, updates) {
    const patch = {};
    if (updates.imageAnalysis !== undefined) patch.image_analysis = updates.imageAnalysis;
    if (updates.status !== undefined) patch.status = updates.status;
    if (updates.isFlagged !== undefined) patch.is_flagged = updates.isFlagged;
    if (updates.flagReason !== undefined) patch.flag_reason = updates.flagReason;
    return mapFoundItem(await updateRowById(TABLE, id, patch));
  },

  async clearAll() {
    return deleteAllRows(TABLE);
  },
};
