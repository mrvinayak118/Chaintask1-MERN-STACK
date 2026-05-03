import jwt from 'jsonwebtoken';

export function getJwtSecret() {
  const s = process.env.JWT_SECRET;
  if (!s) {
    console.warn('JWT_SECRET missing — using dev fallback. Set JWT_SECRET in production.');
    return 'chaintask-dev-secret-change-me';
  }
  return s;
}

export function signToken(userId) {
  return jwt.sign({ sub: userId }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}
