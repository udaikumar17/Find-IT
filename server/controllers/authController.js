import { signToken } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { cleanText } from '../utils/sanitize.js';

export async function register(req, res, next) {
  try {
    const name = cleanText(req.body.name, 100);
    const email = cleanText(req.body.email, 150).toLowerCase();
    const studentId = cleanText(req.body.studentId, 32).toUpperCase();
    const password = String(req.body.password || '');
    const department = cleanText(req.body.department, 100);
    const year = cleanText(req.body.year, 32);

    if (!name || !email || !studentId || !password || !department || !year) {
      return res.status(400).json({
        error:
          'All registration fields (name, email, studentId, password, department, year) are required',
      });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 6 characters long' });
    }

    const existing = await User.findOne({
      $or: [{ email }, { studentId }],
    });
    if (existing) {
      return res.status(409).json({
        error: 'An account with this college email or student ID already exists',
      });
    }

    // Never allow self-registration as admin via public signup
    const user = await User.create({
      name,
      email,
      studentId,
      password,
      department,
      year,
      role: 'student',
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email = cleanText(req.body.email, 150).toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res
        .status(400)
        .json({ error: 'College email and password are required' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken(user);
    return res.json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res) {
  return res.json({ user: req.user.toSafeObject() });
}
