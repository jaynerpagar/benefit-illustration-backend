import jwt from 'jsonwebtoken';

const unauthorized = (res) => res.status(401).json({ message: 'Unauthorized' });

const resolveSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return secret;
};

export const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization || '';

  if (!authHeader.startsWith('Bearer ')) {
    return unauthorized(res);
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = jwt.verify(token, resolveSecret());
    req.user = { id: payload.sub, ...payload };
    return next();
  } catch (error) {
    return unauthorized(res);
  }
};

export default authenticate;
