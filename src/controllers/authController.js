import bcrypt from 'bcrypt';
import Joi from 'joi';
import jwt from 'jsonwebtoken';
import User from '../models/user.js';
import { encrypt, maskMobile } from '../utils/cryptoUtil.js';

const registerSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  mobile: Joi.string().pattern(/^[0-9+()\s-]{7,20}$/).required(),
  dob: Joi.date().iso().less('now').required(),
  password: Joi.string().min(8).max(128).required()
}).prefs({ abortEarly: false, stripUnknown: true });

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
}).prefs({ abortEarly: false, stripUnknown: true });

const resolveJwtSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return secret;
};

const buildErrorResponse = (details) => ({
  message: 'Validation failed',
  details
});

const normalizeEmail = (email) => email.trim().toLowerCase();

const signToken = (userId) => jwt.sign({ sub: userId }, resolveJwtSecret(), { expiresIn: '1h' });

export const register = async (req, res, next) => {
  try {
    const { error, value } = registerSchema.validate(req.body);

    if (error) {
      const details = error.details.map((detail) => detail.message);
      return res.status(400).json(buildErrorResponse(details));
    }

    const { name, email, mobile, dob, password } = value;
    const normalizedEmail = normalizeEmail(email);

    const existingUser = await User.findOne({ where: { email: normalizedEmail } });
    if (existingUser) {
      return res.status(409).json({ message: 'Email is already registered.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const maskedMobile = maskMobile(mobile);
    const dobIsoString = value.dob instanceof Date ? value.dob.toISOString() : new Date(dob).toISOString();
    const encryptedDob = encrypt(dobIsoString);

    const user = await User.create({
      name,
      email: normalizedEmail,
      mobile_masked: maskedMobile,
      dob_encrypted: encryptedDob,
      password_hash: passwordHash
    });

    const token = signToken(user.id);

    return res.status(201).json({
      token,
      user: {
        id: user.id,
        mobile_masked: user.mobile_masked
      }
    });
  } catch (err) {
    return next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { error, value } = loginSchema.validate(req.body);

    if (error) {
      const details = error.details.map((detail) => detail.message);
      return res.status(400).json(buildErrorResponse(details));
    }

    const { email, password } = value;
    const normalizedEmail = normalizeEmail(email);

    const user = await User.findOne({ where: { email: normalizedEmail } });

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatches) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user.id);

    return res.status(200).json({
      token,
      user: {
        id: user.id,
        mobile_masked: user.mobile_masked
      }
    });
  } catch (err) {
    return next(err);
  }
};

export default {
  register,
  login
};
