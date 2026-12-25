import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import bcrypt from 'bcryptjs'
import { NextResponse } from 'next/server'
import db, { DomainError, type PublicUser, type UserRole } from './db'

export const SESSION_COOKIE_NAME = 'queueless_session'
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000
const SEVEN_DAYS_SEC = 7 * 24 * 60 * 60
const EIGHT_HOURS_SEC = 8 * 60 * 60
const VALID_ROLES = new Set<UserRole>(['CITIZEN', 'ADMIN', 'STAFF'])

function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim()
  if (configured) return configured
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET environment variable is required in production.')
  }
  return 'queueless-dev-only-session-secret-change-in-production'
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10)
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash)
}

function signPayload(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex')
}

export function createSessionToken(userId: number, role: UserRole): string {
  const secret = getAuthSecret()
  const timestamp = Date.now()
  const randomHex = crypto.randomBytes(16).toString('hex')
  const payload = `${userId}.${role}.${timestamp}.${randomHex}`
  const sig = signPayload(payload, secret)
  return `${payload}.${sig}`
}

export interface SessionClaims {
  userId: number
  role: UserRole
  timestamp: number
}

export function readSession(token: string | undefined | null): SessionClaims | null {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 5) return null

  const [userIdStr, roleStr, tsStr, randomHex, sig] = parts
  if (!/^\d+$/.test(userIdStr)) return null
  if (!VALID_ROLES.has(roleStr as UserRole)) return null
  if (!/^\d+$/.test(tsStr)) return null
  if (!/^[a-f0-9]{32}$/i.test(randomHex)) return null
  if (!/^[a-f0-9]{64}$/i.test(sig)) return null

  const userId = Number(userIdStr)
  const timestamp = Number(tsStr)
  if (!Number.isSafeInteger(userId) || userId <= 0) return null
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) return null

  const age = Date.now() - timestamp
  if (age < -60_000 || age > SEVEN_DAYS_MS) return null

  let secret: string
  try {
    secret = getAuthSecret()
  } catch {
    return null
  }

  const payload = `${userIdStr}.${roleStr}.${tsStr}.${randomHex}`
  const expectedSig = signPayload(payload, secret)
  const sigBuf = Buffer.from(sig, 'hex')
  const expBuf = Buffer.from(expectedSig, 'hex')
  if (sigBuf.length !== expBuf.length) return null
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null

  return {
    userId,
    role: roleStr as UserRole,
    timestamp,
  }
}

export function attachSessionCookie(
  response: NextResponse,
  userId: number,
  role: UserRole,
  remember = true
): void {
  const token = createSessionToken(userId, role)
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: remember ? SEVEN_DAYS_SEC : EIGHT_HOURS_SEC,
  })
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 0,
    expires: new Date(0),
  })
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  try {
    const cookieStore = await cookies()
    const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value
    const claims = readSession(raw)
    if (!claims) return null

    const res = await db.execute({
      sql: 'SELECT id, name, email, phone, role, created_at FROM users WHERE id = ? LIMIT 1',
      args: [claims.userId],
    })
    const row = res.rows[0]
    if (!row) return null
    const role = String(row.role) as UserRole
    if (!VALID_ROLES.has(role) || role !== claims.role) return null

    return {
      id: Number(row.id),
      name: String(row.name),
      email: String(row.email),
      phone: row.phone ? String(row.phone) : null,
      role,
      created_at: String(row.created_at),
    }
  } catch {
    return null
  }
}

export function requireRole(
  user: PublicUser | null,
  roles: UserRole[]
): asserts user is PublicUser {
  if (!user) {
    throw new DomainError('AUTHENTICATION_REQUIRED', 'Please sign in to continue.', 401)
  }
  if (!roles.includes(user.role)) {
    throw new DomainError('FORBIDDEN', 'You do not have permission for this action.', 403)
  }
}
