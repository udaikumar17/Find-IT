import {
  countRows,
  deleteAllRows,
  findOneRow,
  insertRow,
} from './repository.js';

const TABLE = 'image_analysis_cache';

function mapCache(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    imageHash: row.image_hash,
    analysis: row.analysis,
    provider: row.provider,
    createdAt: row.created_at,
  };
}

export const ImageAnalysisCache = {
  async findByHash(imageHash) {
    if (!imageHash) return null;
    return mapCache(await findOneRow(TABLE, { image_hash: imageHash }));
  },

  async saveIfMissing({ imageHash, analysis, provider }) {
    if (!imageHash) return null;
    const existing = await findOneRow(TABLE, { image_hash: imageHash });
    if (existing) return mapCache(existing);
    return mapCache(
      await insertRow(TABLE, {
        image_hash: imageHash,
        analysis,
        provider,
      })
    );
  },

  async count() {
    return countRows(TABLE);
  },

  async clearAll() {
    return deleteAllRows(TABLE);
  },
};
