import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '..');

const env = process.env;
const isProd = env.NODE_ENV === 'production';
const isTest = env.NODE_ENV === 'test';

if (isProd && (!env.JWT_SECRET || env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET must be set to at least 32 characters in production');
}

function resolveDbPath(p) {
  if (!p) return path.join(SERVER_ROOT, 'data', 'torah-time.db');
  if (p === ':memory:') return p;
  return path.isAbsolute(p) ? p : path.join(SERVER_ROOT, p);
}

export const config = {
  env: env.NODE_ENV || 'development',
  isProd,
  isTest,
  port: Number(env.PORT) || 4000,
  jwtSecret: env.JWT_SECRET || 'dev-only-secret-do-not-use-in-production',
  jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
  dbPath: resolveDbPath(isTest ? ':memory:' : env.DB_PATH),
  clientOrigin: env.CLIENT_ORIGIN || 'http://localhost:5173',
  textCacheTtlMs: (Number(env.TEXT_CACHE_TTL_HOURS) || 168) * 3600 * 1000,
  sefariaBase: 'https://www.sefaria.org',
};
