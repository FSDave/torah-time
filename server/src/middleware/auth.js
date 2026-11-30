import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError } from '../utils/http.js';
import { findUserById } from '../models/userModel.js';

export const AUTH_COOKIE = 'tt_token';

export function signToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: 7 * 24 * 3600 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, { path: '/' });
}

function readUser(req) {
  const header = req.get('authorization');
  const token = req.cookies?.[AUTH_COOKIE] || (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    return findUserById(Number(payload.sub)) || null;
  } catch {
    return null;
  }
}

/** Attaches req.user if a valid token is present; never rejects. */
export function optionalAuth(req, _res, next) {
  req.user = readUser(req);
  next();
}

/** Rejects with 401 unless a valid token is present. */
export function requireAuth(req, _res, next) {
  req.user = readUser(req);
  if (!req.user) return next(HttpError.unauthorized());
  next();
}

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') return next(HttpError.forbidden('Admin access required'));
  next();
}
