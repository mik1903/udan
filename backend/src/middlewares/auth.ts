import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env';

export interface AuthenticatedUser {
  userId: string;
  orgId: string;
  role: 'OWNER' | 'ADMIN' | 'MANAGER' | 'CASHIER';
  isOwner?: boolean;
  name: string;
  phone: string;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

const supabaseAuthCache = new Map<string, { user: AuthenticatedUser; expiresAt: number }>();
const CACHE_TTL_MS = 3 * 60 * 1000;

async function verifySupabaseToken(token: string, requestedOrgId?: string): Promise<AuthenticatedUser | null> {
  const cacheKey = `${token}:${requestedOrgId || ''}`;
  const cached = supabaseAuthCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }

  try {
    const userRes = await fetch(`${ENV.SUPABASE_URL}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: ENV.SUPABASE_ANON_KEY,
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!userRes.ok) return null;

    const supaUser = (await userRes.json()) as {
      id?: string;
      email?: string;
      user_metadata?: Record<string, any>;
    };
    if (!supaUser?.id) return null;

    const meta = supaUser.user_metadata || {};

    // Fetch authoritative profile row from Supabase REST using user's JWT
    let profile: { org_id?: string; role?: string; name?: string; phone?: string } | null = null;
    try {
      const profRes = await fetch(
        `${ENV.SUPABASE_URL}/rest/v1/profiles?id=eq.${supaUser.id}&select=org_id,role,name,phone&limit=1`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            apikey: ENV.SUPABASE_ANON_KEY,
          },
          signal: AbortSignal.timeout(5000),
        }
      );
      if (profRes.ok) {
        const rows = (await profRes.json()) as any[];
        profile = rows?.[0] || null;
      }
    } catch {
      // Fallback to metadata if profiles query fails
    }

    const resolvedOrgId = profile?.org_id || meta.orgId || requestedOrgId || supaUser.id;
    let orgOwnerId: string | undefined;
    if (resolvedOrgId) {
      try {
        const orgRes = await fetch(
          `${ENV.SUPABASE_URL}/rest/v1/organizations?id=eq.${resolvedOrgId}&select=id,owner_id&limit=1`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              apikey: ENV.SUPABASE_ANON_KEY,
            },
            signal: AbortSignal.timeout(5000),
          }
        );
        if (orgRes.ok) {
          const orgRows = (await orgRes.json()) as any[];
          orgOwnerId = orgRows?.[0]?.owner_id;
        }
      } catch {
        // Ignore org lookup errors
      }
    }

    const rawRole = String(profile?.role || meta.role || 'CASHIER').toUpperCase();
    const isOwner = Boolean(
      meta.isOwner ||
      rawRole === 'OWNER' ||
      (orgOwnerId && orgOwnerId === supaUser.id)
    );
    const role: AuthenticatedUser['role'] = isOwner
      ? 'OWNER'
      : rawRole === 'ADMIN'
        ? 'ADMIN'
        : rawRole === 'MANAGER'
          ? 'MANAGER'
          : 'CASHIER';

    const resolved: AuthenticatedUser = {
      userId: supaUser.id,
      orgId: resolvedOrgId,
      role,
      isOwner,
      name: profile?.name || meta.name || supaUser.email || 'Store User',
      phone: profile?.phone || meta.phone || '',
    };

    supabaseAuthCache.set(cacheKey, { user: resolved, expiresAt: Date.now() + CACHE_TTL_MS });
    return resolved;
  } catch {
    return null;
  }
}

export async function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization token required' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, ENV.JWT_SECRET) as AuthenticatedUser;
    req.user = decoded;
    return next();
  } catch {
    // Fallback to Supabase JWT verification
    const requestedOrgId = typeof req.headers['x-org-id'] === 'string' ? req.headers['x-org-id'] : undefined;
    const supaUser = await verifySupabaseToken(token, requestedOrgId);
    if (supaUser) {
      req.user = supaUser;
      return next();
    }
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function optionalAuthenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, ENV.JWT_SECRET) as AuthenticatedUser;
      req.user = decoded;
    } catch {
      // Ignore invalid token in optional auth
    }
  }
  next();
}

export function requireRole(...allowedRoles: Array<'OWNER' | 'ADMIN' | 'MANAGER' | 'CASHIER'>) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Forbidden: requires one of [${allowedRoles.join(', ')}] role`,
      });
    }
    next();
  };
}
