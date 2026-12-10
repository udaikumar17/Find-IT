import bcrypt from 'bcryptjs';
import {
  countRows,
  deleteAllRows,
  findManyRows,
  findOneRow,
  findRowById,
  insertRow,
} from './repository.js';

const TABLE = 'users';

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    name: row.name,
    email: row.email,
    studentId: row.student_id,
    department: row.department,
    year: row.year,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const User = {
  async create({ name, email, studentId, password, department, year, role = 'student' }) {
    if (!password || String(password).length < 6) {
      const err = new Error('Password must be at least 6 characters long');
      err.name = 'ValidationError';
      throw err;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(String(password), salt);

    const row = await insertRow(TABLE, {
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      student_id: String(studentId).trim().toUpperCase(),
      password_hash: passwordHash,
      department: String(department).trim(),
      year: String(year).trim(),
      role: role === 'admin' ? 'admin' : 'student',
    });

    return mapUser(row);
  },

  async findById(id) {
    return mapUser(await findRowById(TABLE, id));
  },

  async findByEmailOrStudentId(email, studentId) {
    const rows = await findManyRows(TABLE, {
      orFilters: [
        { type: 'eq', col: 'email', val: String(email).toLowerCase() },
        { type: 'eq', col: 'student_id', val: String(studentId).toUpperCase() },
      ],
      limit: 1,
    });
    return mapUser(rows[0] || null);
  },

  async findByEmailWithPassword(email) {
    const row = await findOneRow(TABLE, {
      email: String(email).trim().toLowerCase(),
    });
    if (!row) return null;
    return {
      ...mapUser(row),
      passwordHash: row.password_hash,
      comparePassword(candidate) {
        return bcrypt.compare(String(candidate || ''), row.password_hash);
      },
    };
  },

  async findAdmins() {
    const rows = await findManyRows(TABLE, { eq: { role: 'admin' } });
    return rows.map(mapUser);
  },

  async count() {
    return countRows(TABLE);
  },

  async clearAll() {
    return deleteAllRows(TABLE);
  },
};
