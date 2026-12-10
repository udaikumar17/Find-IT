import {
  deleteAllRows,
  findManyRows,
  findOneRow,
  insertRow,
  updateManyRows,
  updateRowById,
} from './repository.js';

const TABLE = 'notifications';

function mapNotification(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    userId: row.user_id,
    title: row.title,
    message: row.message,
    type: row.type,
    link: row.link,
    relatedMatchId: row.related_match_id,
    relatedClaimId: row.related_claim_id,
    isRead: row.is_read,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const Notification = {
  async create(data) {
    const row = await insertRow(TABLE, {
      user_id: data.userId,
      title: data.title,
      message: data.message,
      type: data.type || 'system',
      link: data.link || '/matches',
      related_match_id: data.relatedMatchId || null,
      related_claim_id: data.relatedClaimId || null,
      is_read: Boolean(data.isRead),
    });
    return mapNotification(row);
  },

  async findByUserId(userId, limit = 50) {
    const rows = await findManyRows(TABLE, {
      eq: { user_id: userId },
      orderBy: 'created_at',
      ascending: false,
      limit,
    });
    return rows.map(mapNotification);
  },

  async markAsRead(id, userId) {
    const existing = await findOneRow(TABLE, { id, user_id: userId });
    if (!existing) return null;
    return mapNotification(await updateRowById(TABLE, id, { is_read: true }));
  },

  async markAllRead(userId) {
    return updateManyRows(TABLE, { user_id: userId, is_read: false }, { is_read: true });
  },

  async clearAll() {
    return deleteAllRows(TABLE);
  },
};
