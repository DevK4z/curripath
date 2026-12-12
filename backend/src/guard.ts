import type { Request, RequestHandler } from 'express';
import { ApiError, sendProblem } from './problem.js';

// cloudflared and reverse proxies always add one of these; a direct local request never has them.
const FORWARD_HEADERS = ['cf-connecting-ip', 'x-forwarded-for', 'forwarded', 'x-real-ip'];
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

export const LOCAL_RUNNER_PUBLIC_ERROR = 'LocalRunner chạy code thẳng trên máy chủ nên chỉ phục vụ request local. Khởi động backend với RUNNER=docker (hoặc RUNNER=sandbox trên Render) trước khi public qua proxy.';

export function isDirectLocal(req: Request): boolean {
  return LOOPBACK.has(req.socket.remoteAddress || '') && !FORWARD_HEADERS.some(h => req.headers[h]);
}

/**
 * Express "trust proxy" setting: how many reverse proxies in front of this server append to
 * X-Forwarded-For. Production runs behind one; local development has none. TRUST_PROXY overrides it
 * with a hop count or a list of proxy addresses ("0" when the server is exposed directly).
 * "true" would trust addresses the visitor wrote themselves, so it means one hop.
 */
export function trustProxy(env: NodeJS.ProcessEnv = process.env): number | string {
  const value = env.TRUST_PROXY?.trim();
  if (!value) return env.NODE_ENV === 'production' ? 1 : 0;
  if (value === 'true') return 1;
  if (value === 'false') return 0;
  return /^\d+$/.test(value) ? Number(value) : value;
}

// Only Cloudflare may set CF-Connecting-IP, so it counts only where every request is known to pass
// through it: TRUST_CLOUDFLARE=true, or on Render, whose edge is Cloudflare (it sits in front of
// Render's own proxies, so counting hops there would put every visitor in one bucket).
function behindCloudflare(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.TRUST_CLOUDFLARE ? env.TRUST_CLOUDFLARE === 'true' : env.RENDER === 'true';
}

function clientKey(req: Request): string {
  const cf = req.headers['cf-connecting-ip'];
  return (behindCloudflare() && typeof cf === 'string' && cf) || req.ip || 'unknown';
}

export function rateLimit(limit: number, windowMs: number, now = Date.now): RequestHandler {
  const hits = new Map<string, { count: number; reset: number }>();
  return (req, res, next) => {
    const t = now();
    const key = clientKey(req);
    let entry = hits.get(key);
    if (!entry || entry.reset <= t) {
      if (hits.size > 10000) for (const [k, v] of hits) if (v.reset <= t) hits.delete(k);
      entry = { count: 0, reset: t + windowMs };
      hits.set(key, entry);
    }
    if (++entry.count > limit) {
      const retry = Math.ceil((entry.reset - t) / 1000);
      return sendProblem(res, new ApiError(429, 'rate_limited', `Bạn gửi quá nhiều yêu cầu. Thử lại sau ${retry} giây.`, { 'Retry-After': String(retry) }));
    }
    next();
  };
}

export class BusyError extends Error { name = 'BusyError'; }

// Bounds compiler/container processes by job lifetime, so an aborted request cannot free a slot early.
export function createGate(maxActive: number, maxQueued: number) {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async function run<T>(job: () => Promise<T>): Promise<T> {
    if (active >= maxActive) {
      if (waiting.length >= maxQueued) throw new BusyError('Máy chủ đang bận chạy code khác. Thử lại sau vài giây.');
      await new Promise<void>(resolve => waiting.push(resolve));
    } else active++;
    try { return await job(); }
    finally {
      const next = waiting.shift();
      if (next) next(); else active--;
    }
  };
}
