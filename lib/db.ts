import fs from 'node:fs'
import path from 'node:path'
import type { Client, InStatement, ResultSet, Transaction } from '@libsql/client'
import { createQueueLessClient } from './libsql-adapter'
import { getTokenPrefix } from './seed-data'
import { getAppTimeZone } from './utils'

export type UserRole = 'CITIZEN' | 'ADMIN' | 'STAFF'

export interface PublicUser {
  id: number
  name: string
  email: string
  phone: string | null
  role: UserRole
  created_at: string
}

export interface ServiceRow {
  id: number
  service_id: string
  service_name: string
  description: string
  category: string
  department: string
  required_documents: string[]
  keywords: string
  average_service_time: number
  popularity_level: string
  average_daily_visitors: number
  peak_hours: string
  demand_profile: string
  is_active: number
  created_at: string
  updated_at: string
}

export interface ServiceMenuRow {
  service_id: string
  service_name: string
  category: string
  description: string
}

export interface NowServingItem {
  token_number: string
  counter_number: string | null
  status: 'CALLED' | 'SERVING'
}

export interface QueueSnapshot {
  service_id: string
  service_name: string
  category: string
  department: string
  is_active: boolean
  waiting_count: number
  serving_count: number
  total_in_queue: number
  active_counters: number
  current_token: string | null
  now_serving: NowServingItem[]
  next_tokens: { token_number: string; position: number; status: string }[]
  average_service_time: number
  estimated_wait_time: number
  crowd_level: 'Low' | 'Moderate' | 'High'
  is_demo_state: boolean
  last_updated: string
}

export interface JoinQueueResult {
  id: number
  service_id: string
  service_name: string
  token_number: string
  status: string
  position: number
  estimated_wait_time: number
  joined_at: string
  snapshot: QueueSnapshot
}

export interface PredictionResult {
  id: number
  service_id: string
  service_name: string
  predicted_wait_time: number
  min_wait_time: number
  max_wait_time: number
  confidence: number
  prediction_source: 'DEMO' | 'RULE_BASED' | 'ML_MODEL'
  crowd_level: 'Low' | 'Moderate' | 'High'
  inputs: {
    waiting_count: number
    serving_count: number
    active_counters: number
    average_service_time: number
    historical_samples: number
    crowd_level: 'Low' | 'Moderate' | 'High'
  }
  explanation: string[]
  created_at: string
}

export interface ActiveVisit {
  id: number
  service_id: string
  service_name: string
  category: string
  department: string
  token_number: string
  status: 'WAITING' | 'CALLED' | 'SERVING'
  position: number
  people_ahead: number
  estimated_wait_time: number
  current_token: string | null
  counter_number: string | null
  joined_at: string
  total_in_queue: number
}

export interface CompletedVisitRow {
  id: number
  service_id: string
  service_name: string
  token_number: string
  wait_time: number
  service_time: number
  status: string
  completed_at: string | null
  joined_at: string
}

export interface CitizenDashboardData {
  active_visit: ActiveVisit | null
  recent_visits: CompletedVisitRow[]
  stats: {
    total_completed: number
    average_wait_time: number
    saved_services_count: number
  }
  suggested_service_id: string | null
  last_updated: string
}

export interface AccountData {
  user: PublicUser
  active: ActiveVisit | null
  history: CompletedVisitRow[]
  saved: {
    service_id: string
    service_name: string
    category: string
    department: string
    average_service_time: number
    saved_at: string
  }[]
  notifications: {
    id: number
    title: string
    body: string
    is_read: boolean
    created_at: string
  }[]
}

export class DomainError extends Error {
  readonly code: string
  readonly status: number
  constructor(code: string, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

type GlobalDbState = {
  queuelessClient?: Client
  queuelessClientKey?: string
}

const g = globalThis as unknown as GlobalDbState

function resolveDatabaseConfig(): { url: string; authToken?: string } {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim()
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim()

  if (process.env.NODE_ENV === 'production') {
    if (!tursoUrl || !tursoToken) {
      throw new Error(
        'Missing TURSO_DATABASE_URL or TURSO_AUTH_TOKEN in production environment.'
      )
    }
    return { url: tursoUrl, authToken: tursoToken }
  }

  if (tursoUrl) {
    return { url: tursoUrl, authToken: tursoToken || undefined }
  }

  const dbDir = path.join(process.cwd(), 'database')
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true })
  }
  return { url: `file:${path.join(dbDir, 'queueless.sqlite').replace(/\\/g, '/')}` }
}

export async function getLibsqlClient(): Promise<Client> {
  const cfg = resolveDatabaseConfig()
  const key = `${cfg.url}::${cfg.authToken ? 'tok' : 'local'}`
  if (!g.queuelessClient || g.queuelessClientKey !== key) {
    g.queuelessClient = await createQueueLessClient({
      url: cfg.url,
      authToken: cfg.authToken,
    })
    g.queuelessClientKey = key
  }
  return g.queuelessClient
}

let fkInitializedFor: Client | null = null

async function ensureForeignKeys(client: Client): Promise<void> {
  if (fkInitializedFor === client) return
  try {
    await client.execute('PRAGMA foreign_keys = ON')
  } catch {
    // Some remote HTTP libSQL proxies manage foreign keys server-side.
  }
  fkInitializedFor = client
}

export const db = {
  async execute(stmt: InStatement): Promise<ResultSet> {
    const client = await getLibsqlClient()
    await ensureForeignKeys(client)
    return client.execute(stmt)
  },
  async batch(stmts: InStatement[], mode: 'write' | 'read' | 'deferred' = 'write'): Promise<ResultSet[]> {
    const client = await getLibsqlClient()
    await ensureForeignKeys(client)
    return client.batch(stmts, mode)
  },
  async transaction(mode: 'write' | 'read' | 'deferred' = 'write'): Promise<Transaction> {
    const client = await getLibsqlClient()
    await ensureForeignKeys(client)
    return client.transaction(mode)
  },
}

function isRetryableDbError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err)
  return /SQLITE_BUSY|SQLITE_LOCKED|database is locked|UNIQUE constraint failed.*token_number|busy|timeout/i.test(msg)
}

export async function withWriteTransaction<T>(
  fn: (tx: Transaction) => Promise<T>,
  maxAttempts = 4
): Promise<T> {
  let lastError: unknown
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const tx = await db.transaction('write')
    try {
      const result = await fn(tx)
      await tx.commit()
      return result
    } catch (err) {
      lastError = err
      try {
        await tx.rollback()
      } catch {
        // Ignore rollback failure after closed transaction.
      }
      if (err instanceof DomainError || !isRetryableDbError(err) || attempt === maxAttempts) {
        throw err
      }
      await new Promise((resolve) => setTimeout(resolve, 40 * attempt + Math.floor(Math.random() * 40)))
    } finally {
      try {
        tx.close()
      } catch {
        // Ignore double-close.
      }
    }
  }
  throw lastError
}

export function parseRequiredDocuments(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean)
  }
  if (typeof raw !== 'string') return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean)
    }
  } catch {
    // Fall back safely.
  }
  return []
}

function mapServiceRow(row: Record<string, unknown>): ServiceRow {
  return {
    id: Number(row.id),
    service_id: String(row.service_id),
    service_name: String(row.service_name),
    description: String(row.description),
    category: String(row.category),
    department: String(row.department ?? 'Citizen Services'),
    required_documents: parseRequiredDocuments(row.required_documents),
    keywords: String(row.keywords ?? ''),
    average_service_time: Number(row.average_service_time),
    popularity_level: String(row.popularity_level ?? 'MEDIUM'),
    average_daily_visitors: Number(row.average_daily_visitors ?? 40),
    peak_hours: String(row.peak_hours ?? '10:00-13:00'),
    demand_profile: String(row.demand_profile ?? 'STEADY'),
    is_active: Number(row.is_active ?? 1),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  }
}

export function computeCrowdLevel(
  waitingCount: number,
  activeCounters: number
): 'Low' | 'Moderate' | 'High' {
  const denom = Math.max(activeCounters, 1)
  const ratio = waitingCount / denom
  if (ratio <= 2) return 'Low'
  if (ratio <= 5) return 'Moderate'
  return 'High'
}

export function computeEstimatedWait(
  waitingAhead: number,
  activeCounters: number,
  averageServiceTime: number
): number {
  const safeAhead = Math.max(0, Math.floor(waitingAhead))
  const safeAvg = Math.max(1, Number(averageServiceTime) || 10)
  const denom = Math.max(activeCounters, 1)
  return Math.max(0, Math.ceil(safeAhead / denom) * safeAvg)
}

export function getZonedDateTimeParts(date = new Date()): {
  dateKey: string
  hour: number
  minute: number
  isoLocal: string
} {
  const tz = getAppTimeZone()
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const lookup = (type: string) => parts.find((p) => p.type === type)?.value ?? '00'
  const y = lookup('year')
  const m = lookup('month')
  const d = lookup('day')
  const hhRaw = Number(lookup('hour'))
  const hour = hhRaw === 24 ? 0 : hhRaw
  const minute = Number(lookup('minute'))
  const hh = String(hour).padStart(2, '0')
  const mm = String(minute).padStart(2, '0')
  return {
    dateKey: `${y}-${m}-${d}`,
    hour,
    minute,
    isoLocal: `${y}-${m}-${d} ${hh}:${mm}`,
  }
}

export async function listServices(filters?: {
  q?: string
  category?: string
  department?: string
}): Promise<ServiceRow[]> {
  const clauses: string[] = ['is_active = 1']
  const args: (string | number)[] = []

  const q = filters?.q?.trim().toLowerCase()
  if (q) {
    const pattern = `%${q}%`
    clauses.push(
      '(LOWER(service_name) LIKE ? OR LOWER(description) LIKE ? OR LOWER(keywords) LIKE ? OR LOWER(category) LIKE ?)'
    )
    args.push(pattern, pattern, pattern, pattern)
  }

  const category = filters?.category?.trim()
  if (category && category !== 'All') {
    clauses.push('category = ?')
    args.push(category)
  }

  const department = filters?.department?.trim()
  if (department && department !== 'All') {
    clauses.push('department = ?')
    args.push(department)
  }

  const res = await db.execute({
    sql: `SELECT * FROM services WHERE ${clauses.join(' AND ')} ORDER BY
      CASE popularity_level WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END,
      service_name ASC`,
    args,
  })
  return res.rows.map((r) => mapServiceRow(r as unknown as Record<string, unknown>))
}

export async function listServiceMenu(): Promise<ServiceMenuRow[]> {
  const res = await db.execute(
    `SELECT service_id, service_name, category, description
     FROM services
     WHERE is_active = 1
     ORDER BY service_name ASC`
  )
  return res.rows.map((row) => ({
    service_id: String(row.service_id),
    service_name: String(row.service_name),
    category: String(row.category),
    description: String(row.description),
  }))
}

export async function findService(serviceId: string): Promise<ServiceRow | undefined> {
  const res = await db.execute({
    sql: 'SELECT * FROM services WHERE service_id = ? AND is_active = 1 LIMIT 1',
    args: [serviceId.trim()],
  })
  const row = res.rows[0]
  return row ? mapServiceRow(row as unknown as Record<string, unknown>) : undefined
}

export async function findServiceAny(serviceId: string): Promise<ServiceRow | undefined> {
  const res = await db.execute({
    sql: 'SELECT * FROM services WHERE service_id = ? LIMIT 1',
    args: [serviceId.trim()],
  })
  const row = res.rows[0]
  return row ? mapServiceRow(row as unknown as Record<string, unknown>) : undefined
}

export async function getQueueSnapshot(
  serviceId: string,
  executor: Client | Transaction | typeof db = db
): Promise<QueueSnapshot | null> {
  const svcRes = await executor.execute({
    sql: 'SELECT service_id, service_name, category, department, average_service_time, is_active FROM services WHERE service_id = ? LIMIT 1',
    args: [serviceId.trim()],
  })
  const svc = svcRes.rows[0]
  if (!svc) return null

  const queueRes = await executor.execute({
    sql: `SELECT q.token_number, q.status, q.position, q.is_demo, c.counter_number
          FROM queue q
          LEFT JOIN counters c ON c.id = q.counter_id
          WHERE q.service_id = ? AND q.status IN ('WAITING', 'CALLED', 'SERVING')
          ORDER BY
            CASE q.status WHEN 'SERVING' THEN 1 WHEN 'CALLED' THEN 2 ELSE 3 END,
            q.position ASC,
            q.id ASC`,
    args: [String(svc.service_id)],
  })

  const countersRes = await executor.execute({
    sql: `SELECT COUNT(*) AS cnt FROM counters WHERE service_id = ? AND status != 'OFFLINE'`,
    args: [String(svc.service_id)],
  })

  const activeCounters = Number(countersRes.rows[0]?.cnt ?? 0)
  let waitingCount = 0
  let servingCount = 0
  let hasDemo = false
  const nowServing: NowServingItem[] = []
  const nextTokens: { token_number: string; position: number; status: string }[] = []

  for (const row of queueRes.rows) {
    const status = String(row.status)
    const token = String(row.token_number)
    const counter = row.counter_number ? String(row.counter_number) : null
    if (Number(row.is_demo ?? 0) === 1) hasDemo = true

    if (status === 'SERVING') {
      servingCount++
      nowServing.push({ token_number: token, counter_number: counter, status: 'SERVING' })
    } else if (status === 'CALLED') {
      waitingCount++
      nowServing.push({ token_number: token, counter_number: counter, status: 'CALLED' })
    } else {
      waitingCount++
      nextTokens.push({ token_number: token, position: Number(row.position), status })
    }
  }

  const currentToken =
    nowServing.find((item) => item.status === 'SERVING')?.token_number ??
    nowServing.find((item) => item.status === 'CALLED')?.token_number ??
    null

  const avgTime = Number(svc.average_service_time)
  const estimatedWait = computeEstimatedWait(waitingCount, activeCounters, avgTime)
  const crowdLevel = computeCrowdLevel(waitingCount, activeCounters)

  return {
    service_id: String(svc.service_id),
    service_name: String(svc.service_name),
    category: String(svc.category),
    department: String(svc.department),
    is_active: Number(svc.is_active) === 1,
    waiting_count: waitingCount,
    serving_count: servingCount,
    total_in_queue: waitingCount + servingCount,
    active_counters: activeCounters,
    current_token: currentToken,
    now_serving: nowServing,
    next_tokens: nextTokens.slice(0, 8),
    average_service_time: avgTime,
    estimated_wait_time: estimatedWait,
    crowd_level: crowdLevel,
    is_demo_state: hasDemo || queueRes.rows.length === 0,
    last_updated: new Date().toISOString(),
  }
}

export async function joinQueue(serviceId: string, userId: number): Promise<JoinQueueResult> {
  const cleanServiceId = serviceId.trim()
  if (!cleanServiceId) {
    throw new DomainError('SERVICE_REQUIRED', 'Please choose a service to join.', 400)
  }

  return withWriteTransaction(async (tx) => {
    const svcRes = await tx.execute({
      sql: 'SELECT service_id, service_name, category, average_service_time, is_active FROM services WHERE service_id = ? LIMIT 1',
      args: [cleanServiceId],
    })
    const svc = svcRes.rows[0]
    if (!svc) {
      throw new DomainError('SERVICE_NOT_FOUND', 'The selected service could not be found.', 400)
    }
    if (Number(svc.is_active) !== 1) {
      throw new DomainError(
        'QUEUE_UNAVAILABLE',
        'This service queue is currently paused or unavailable.',
        409
      )
    }

    const dupRes = await tx.execute({
      sql: `SELECT id, token_number FROM queue
            WHERE service_id = ? AND user_id = ? AND status IN ('WAITING', 'CALLED', 'SERVING')
            LIMIT 1`,
      args: [cleanServiceId, userId],
    })
    if (dupRes.rows.length > 0) {
      throw new DomainError(
        'ALREADY_IN_QUEUE',
        'You are already active in this service queue.',
        409
      )
    }

    const activeCountRes = await tx.execute({
      sql: `SELECT COUNT(*) AS cnt FROM queue
            WHERE service_id = ? AND status IN ('WAITING', 'CALLED', 'SERVING')`,
      args: [cleanServiceId],
    })
    const position = Number(activeCountRes.rows[0]?.cnt ?? 0) + 1

    const countersRes = await tx.execute({
      sql: `SELECT COUNT(*) AS cnt FROM counters WHERE service_id = ? AND status != 'OFFLINE'`,
      args: [cleanServiceId],
    })
    const activeCounters = Number(countersRes.rows[0]?.cnt ?? 0)
    const waitingAheadRes = await tx.execute({
      sql: `SELECT COUNT(*) AS cnt FROM queue
            WHERE service_id = ? AND status IN ('WAITING', 'CALLED')`,
      args: [cleanServiceId],
    })
    const estimatedWait = computeEstimatedWait(
      Number(waitingAheadRes.rows[0]?.cnt ?? 0) + 1,
      activeCounters,
      Number(svc.average_service_time)
    )

    const prefix = getTokenPrefix(String(svc.category))
    const existingTokensRes = await tx.execute({
      sql: 'SELECT token_number FROM queue WHERE service_id = ?',
      args: [cleanServiceId],
    })
    let maxNum = 0
    for (const r of existingTokensRes.rows) {
      const m = String(r.token_number).match(/(\d+)$/)
      if (m) {
        const n = Number(m[1])
        if (Number.isFinite(n) && n > maxNum) maxNum = n
      }
    }
    const tokenNumber = `${prefix}-${String(maxNum + 1).padStart(3, '0')}`
    const nowIso = new Date().toISOString()

    const insertRes = await tx.execute({
      sql: `INSERT INTO queue (
              service_id, user_id, token_number, status, position,
              joined_at, estimated_wait_time, is_demo, created_at, updated_at
            ) VALUES (?, ?, ?, 'WAITING', ?, ?, ?, 0, ?, ?)`,
      args: [cleanServiceId, userId, tokenNumber, position, nowIso, estimatedWait, nowIso, nowIso],
    })
    const queueId = Number(insertRes.lastInsertRowid)

    await tx.execute({
      sql: `INSERT INTO notifications (user_id, title, body, is_read, created_at)
            VALUES (?, ?, ?, 0, ?)`,
      args: [
        userId,
        `Joined queue: ${String(svc.service_name)}`,
        `Your token is ${tokenNumber} at position #${position}. Estimated wait: ${estimatedWait} min (demo estimate).`,
        nowIso,
      ],
    })

    await tx.execute({
      sql: `INSERT INTO audit_log (user_id, action, entity_type, entity_id, created_at)
            VALUES (?, 'QUEUE_JOIN', 'queue', ?, ?)`,
      args: [userId, `${cleanServiceId}:${tokenNumber}`, nowIso],
    })

    const snapshot = await getQueueSnapshot(cleanServiceId, tx)
    if (!snapshot) {
      throw new DomainError('SERVICE_NOT_FOUND', 'The selected service could not be found.', 400)
    }

    return {
      id: queueId,
      service_id: cleanServiceId,
      service_name: String(svc.service_name),
      token_number: tokenNumber,
      status: 'WAITING',
      position,
      estimated_wait_time: estimatedWait,
      joined_at: nowIso,
      snapshot,
    }
  })
}

export async function createPrediction(serviceId: string): Promise<PredictionResult> {
  const cleanId = serviceId.trim()
  const service = await findServiceAny(cleanId)
  if (!service) {
    throw new DomainError('SERVICE_NOT_FOUND', 'Service not found.', 400)
  }

  const snapshot = await getQueueSnapshot(cleanId)
  if (!snapshot) {
    throw new DomainError('SERVICE_NOT_FOUND', 'Service not found.', 400)
  }

  const cutoffIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  const histRes = await db.execute({
    sql: `SELECT wait_time, service_time, is_demo
          FROM queue_history
          WHERE service_id = ? AND created_at >= ?
          ORDER BY created_at DESC
          LIMIT 300`,
    args: [cleanId, cutoffIso],
  })

  const waitSamples = histRes.rows
    .map((r) => Number(r.wait_time))
    .filter((v) => Number.isFinite(v) && v >= 0)
  const realCount = histRes.rows.filter((r) => Number(r.is_demo ?? 0) === 0).length
  const totalSamples = waitSamples.length

  const histAvg =
    totalSamples > 0
      ? waitSamples.reduce((acc, v) => acc + v, 0) / totalSamples
      : snapshot.estimated_wait_time

  const variance =
    totalSamples > 1
      ? waitSamples.reduce((acc, v) => acc + (v - histAvg) ** 2, 0) / totalSamples
      : 0
  const stdDev = Math.sqrt(variance)
  const volatility = histAvg > 0 ? stdDev / histAvg : 0.25

  const liveEst = snapshot.estimated_wait_time
  const blended =
    totalSamples > 0
      ? Math.max(service.average_service_time, Math.round(liveEst * 0.65 + histAvg * 0.35))
      : Math.max(service.average_service_time, liveEst)

  const bandPct = volatility > 0.4 ? 0.25 : 0.2
  const minWait = Math.max(0, Math.floor(blended * (1 - bandPct)))
  const maxWait = Math.max(blended + (blended === 0 ? 5 : 1), Math.ceil(blended * (1 + bandPct)))
  const predictedWait = Math.min(maxWait, Math.max(minWait, blended))

  const rawConfidence = 0.52 + Math.min(totalSamples, 120) / 350 - Math.min(volatility, 0.7) * 0.22
  const confidence = Number(Math.max(0.45, Math.min(0.96, rawConfidence)).toFixed(2))

  // Seeded history is marked is_demo = 1, so prototype predictions stay honestly labelled DEMO.
  const source: 'DEMO' | 'RULE_BASED' = realCount >= 5 ? 'RULE_BASED' : 'DEMO'

  const nowIso = new Date().toISOString()
  const insertRes = await db.execute({
    sql: `INSERT INTO predictions (
            service_id, predicted_wait_time, min_wait_time, max_wait_time,
            confidence, prediction_source, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [cleanId, predictedWait, minWait, maxWait, confidence, source, nowIso],
  })

  const explanation: string[] = [
    `${snapshot.waiting_count} citizen${snapshot.waiting_count === 1 ? '' : 's'} currently waiting across ${Math.max(snapshot.active_counters, 0)} active counter${snapshot.active_counters === 1 ? '' : 's'}.`,
    `Average handling time is ${service.average_service_time} minutes per token for ${service.service_name}.`,
    totalSamples > 0
      ? `Blended with ${totalSamples} demo historical records (avg ${Math.round(histAvg)} min) from the last 30 days.`
      : 'Not enough historical data yet; using live queue math as a labelled DEMO estimate.',
    `Range reflects a ±${Math.round(bandPct * 100)}% buffer for counter variability — not a guarantee.`,
  ]

  return {
    id: Number(insertRes.lastInsertRowid),
    service_id: cleanId,
    service_name: service.service_name,
    predicted_wait_time: predictedWait,
    min_wait_time: minWait,
    max_wait_time: maxWait,
    confidence,
    prediction_source: source,
    crowd_level: snapshot.crowd_level,
    inputs: {
      waiting_count: snapshot.waiting_count,
      serving_count: snapshot.serving_count,
      active_counters: snapshot.active_counters,
      average_service_time: service.average_service_time,
      historical_samples: totalSamples,
      crowd_level: snapshot.crowd_level,
    },
    explanation,
    created_at: nowIso,
  }
}

async function getActiveVisitForUser(userId: number): Promise<ActiveVisit | null> {
  const res = await db.execute({
    sql: `SELECT q.id, q.service_id, q.token_number, q.status, q.position,
                 q.estimated_wait_time, q.joined_at,
                 s.service_name, s.category, s.department,
                 c.counter_number
          FROM queue q
          INNER JOIN services s ON s.service_id = q.service_id
          LEFT JOIN counters c ON c.id = q.counter_id
          WHERE q.user_id = ? AND q.status IN ('WAITING', 'CALLED', 'SERVING')
          ORDER BY q.joined_at DESC
          LIMIT 1`,
    args: [userId],
  })
  const row = res.rows[0]
  if (!row) return null

  const serviceId = String(row.service_id)
  const snapshot = await getQueueSnapshot(serviceId)
  const aheadRes = await db.execute({
    sql: `SELECT COUNT(*) AS cnt FROM queue
          WHERE service_id = ? AND status IN ('WAITING', 'CALLED') AND position < ?`,
    args: [serviceId, Number(row.position)],
  })
  const status = String(row.status) as 'WAITING' | 'CALLED' | 'SERVING'
  const peopleAhead = status === 'SERVING' ? 0 : Number(aheadRes.rows[0]?.cnt ?? 0)
  const estimatedWait =
    status === 'SERVING'
      ? 0
      : computeEstimatedWait(
          peopleAhead + 1,
          snapshot?.active_counters ?? 1,
          snapshot?.average_service_time ?? 10
        )

  return {
    id: Number(row.id),
    service_id: serviceId,
    service_name: String(row.service_name),
    category: String(row.category),
    department: String(row.department),
    token_number: String(row.token_number),
    status,
    position: Number(row.position),
    people_ahead: peopleAhead,
    estimated_wait_time: estimatedWait,
    current_token: snapshot?.current_token ?? null,
    counter_number: row.counter_number ? String(row.counter_number) : null,
    joined_at: String(row.joined_at),
    total_in_queue: snapshot?.total_in_queue ?? 1,
  }
}

async function getRecentVisitsForUser(userId: number, limit = 10): Promise<CompletedVisitRow[]> {
  const res = await db.execute({
    sql: `SELECT h.id, h.service_id, s.service_name, h.token_number,
                 h.wait_time, h.service_time, h.status, h.completed_at, h.joined_at
          FROM queue_history h
          INNER JOIN services s ON s.service_id = h.service_id
          WHERE h.user_id = ?
          ORDER BY COALESCE(h.completed_at, h.created_at) DESC
          LIMIT ?`,
    args: [userId, limit],
  })
  return res.rows.map((r) => ({
    id: Number(r.id),
    service_id: String(r.service_id),
    service_name: String(r.service_name),
    token_number: String(r.token_number),
    wait_time: Number(r.wait_time ?? 0),
    service_time: Number(r.service_time ?? 0),
    status: String(r.status),
    completed_at: r.completed_at ? String(r.completed_at) : null,
    joined_at: String(r.joined_at),
  }))
}

export async function getCitizenDashboard(userId: number): Promise<CitizenDashboardData> {
  const [activeVisit, recentVisits, savedRes] = await Promise.all([
    getActiveVisitForUser(userId),
    getRecentVisitsForUser(userId, 10),
    db.execute({
      sql: 'SELECT COUNT(*) AS cnt FROM saved_services WHERE user_id = ?',
      args: [userId],
    }),
  ])

  const avgWait =
    recentVisits.length > 0
      ? Math.round(recentVisits.reduce((sum, v) => sum + v.wait_time, 0) / recentVisits.length)
      : 0

  return {
    active_visit: activeVisit,
    recent_visits: recentVisits,
    stats: {
      total_completed: recentVisits.length,
      average_wait_time: avgWait,
      saved_services_count: Number(savedRes.rows[0]?.cnt ?? 0),
    },
    suggested_service_id: activeVisit?.service_id ?? recentVisits[0]?.service_id ?? 'aadhaar-services',
    last_updated: new Date().toISOString(),
  }
}

export async function getAccountData(userId: number): Promise<AccountData | null> {
  const userRes = await db.execute({
    sql: 'SELECT id, name, email, phone, role, created_at FROM users WHERE id = ? LIMIT 1',
    args: [userId],
  })
  const u = userRes.rows[0]
  if (!u) return null

  const [active, history, savedRes, notifRes] = await Promise.all([
    getActiveVisitForUser(userId),
    getRecentVisitsForUser(userId, 10),
    db.execute({
      sql: `SELECT ss.service_id, s.service_name, s.category, s.department,
                   s.average_service_time, ss.created_at AS saved_at
            FROM saved_services ss
            INNER JOIN services s ON s.service_id = ss.service_id
            WHERE ss.user_id = ?
            ORDER BY ss.created_at DESC`,
      args: [userId],
    }),
    db.execute({
      sql: `SELECT id, title, body, is_read, created_at
            FROM notifications
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 20`,
      args: [userId],
    }),
  ])

  return {
    user: {
      id: Number(u.id),
      name: String(u.name),
      email: String(u.email),
      phone: u.phone ? String(u.phone) : null,
      role: String(u.role) as UserRole,
      created_at: String(u.created_at),
    },
    active,
    history,
    saved: savedRes.rows.map((r) => ({
      service_id: String(r.service_id),
      service_name: String(r.service_name),
      category: String(r.category),
      department: String(r.department),
      average_service_time: Number(r.average_service_time),
      saved_at: String(r.saved_at),
    })),
    notifications: notifRes.rows.map((r) => ({
      id: Number(r.id),
      title: String(r.title),
      body: String(r.body),
      is_read: Number(r.is_read) === 1,
      created_at: String(r.created_at),
    })),
  }
}

export async function saveServiceForUser(userId: number, serviceId: string): Promise<void> {
  const service = await findService(serviceId)
  if (!service) {
    throw new DomainError('SERVICE_NOT_FOUND', 'Service not found or inactive.', 400)
  }
  await db.execute({
    sql: 'INSERT OR IGNORE INTO saved_services (user_id, service_id, created_at) VALUES (?, ?, ?)',
    args: [userId, service.service_id, new Date().toISOString()],
  })
}

export async function removeSavedService(userId: number, serviceId: string): Promise<void> {
  await db.execute({
    sql: 'DELETE FROM saved_services WHERE user_id = ? AND service_id = ?',
    args: [userId, serviceId.trim()],
  })
}

export default db
