import fs from 'node:fs'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import type { Client } from '@libsql/client'
import { SEED_SERVICES, getTokenPrefix } from '../lib/seed-data'
import { createScriptClient, loadScriptEnv } from './db-env'

const isCloud = process.argv.includes('--cloud')
loadScriptEnv(isCloud)

function deterministicRand(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 4294967296
  }
}

async function ensureColumn(
  client: Client,
  table: string,
  column: string,
  definition: string
): Promise<void> {
  const info = await client.execute(`PRAGMA table_info(${table})`)
  const exists = info.rows.some((r) => String(r.name) === column)
  if (!exists) {
    await client.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
    console.log(`Added column ${table}.${column}`)
  }
}

async function runSchema(client: Client): Promise<void> {
  const schemaPath = path.join(process.cwd(), 'database', 'schema.sql')
  const sqlText = fs.readFileSync(schemaPath, 'utf8')
  const statements = sqlText
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)

  for (const stmt of statements) {
    try {
      await client.execute(stmt)
    } catch (err) {
      if (stmt.toUpperCase().startsWith('PRAGMA')) continue
      throw err
    }
  }

  // Idempotent column migrations for existing databases
  await ensureColumn(client, 'services', 'department', "TEXT NOT NULL DEFAULT 'Citizen Services'")
  await ensureColumn(client, 'services', 'required_documents', "TEXT NOT NULL DEFAULT '[]'")
  await ensureColumn(client, 'services', 'keywords', "TEXT NOT NULL DEFAULT ''")
  await ensureColumn(client, 'services', 'popularity_level', "TEXT NOT NULL DEFAULT 'MEDIUM'")
  await ensureColumn(client, 'services', 'average_daily_visitors', 'INTEGER NOT NULL DEFAULT 40')
  await ensureColumn(client, 'services', 'peak_hours', "TEXT NOT NULL DEFAULT '10:00-13:00'")
  await ensureColumn(client, 'services', 'demand_profile', "TEXT NOT NULL DEFAULT 'STEADY'")
  await ensureColumn(client, 'queue', 'is_demo', 'INTEGER NOT NULL DEFAULT 0')
  await ensureColumn(client, 'queue_history', 'is_demo', 'INTEGER NOT NULL DEFAULT 0')
}

async function seedUsers(client: Client): Promise<void> {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim()
  const staffPassword = process.env.SEED_STAFF_PASSWORD?.trim()
  const nowIso = new Date().toISOString()

  if (adminPassword) {
    const existing = await client.execute({
      sql: 'SELECT id FROM users WHERE email = ? LIMIT 1',
      args: ['admin@queueless.demo'],
    })
    if (existing.rows.length === 0) {
      const hash = await bcrypt.hash(adminPassword, 10)
      await client.execute({
        sql: `INSERT INTO users (name, email, phone, password_hash, role, created_at, updated_at)
              VALUES (?, ?, ?, ?, 'ADMIN', ?, ?)`,
        args: ['QueueLess Admin', 'admin@queueless.demo', '9000000001', hash, nowIso, nowIso],
      })
      console.log('Seeded admin@queueless.demo (ADMIN).')
    }
  } else {
    console.log('Skipped admin@queueless.demo (SEED_ADMIN_PASSWORD not set).')
  }

  if (staffPassword) {
    const existing = await client.execute({
      sql: 'SELECT id FROM users WHERE email = ? LIMIT 1',
      args: ['staff@queueless.demo'],
    })
    if (existing.rows.length === 0) {
      const hash = await bcrypt.hash(staffPassword, 10)
      await client.execute({
        sql: `INSERT INTO users (name, email, phone, password_hash, role, created_at, updated_at)
              VALUES (?, ?, ?, ?, 'STAFF', ?, ?)`,
        args: ['QueueLess Counter Staff', 'staff@queueless.demo', '9000000002', hash, nowIso, nowIso],
      })
      console.log('Seeded staff@queueless.demo (STAFF).')
    }
  } else {
    console.log('Skipped staff@queueless.demo (SEED_STAFF_PASSWORD not set).')
  }
}

async function seedServices(client: Client): Promise<void> {
  const nowIso = new Date().toISOString()
  for (const svc of SEED_SERVICES) {
    await client.execute({
      sql: `INSERT OR IGNORE INTO services (
              service_id, service_name, description, category, department,
              required_documents, keywords, average_service_time, popularity_level,
              average_daily_visitors, peak_hours, demand_profile, is_active,
              created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      args: [
        svc.service_id,
        svc.service_name,
        svc.description,
        svc.category,
        svc.department,
        JSON.stringify(svc.required_documents),
        svc.keywords,
        svc.average_service_time,
        svc.popularity_level,
        svc.average_daily_visitors,
        svc.peak_hours,
        svc.demand_profile,
        nowIso,
        nowIso,
      ],
    })
  }
  console.log(`Ensured ${SEED_SERVICES.length} seeded services.`)
}

async function seedCounters(client: Client): Promise<void> {
  const existing = await client.execute('SELECT COUNT(*) AS cnt FROM counters')
  if (Number(existing.rows[0]?.cnt ?? 0) > 0) {
    console.log('Counters already exist; skipping counter seed.')
    return
  }

  const staffRes = await client.execute({
    sql: "SELECT id FROM users WHERE email = 'staff@queueless.demo' LIMIT 1",
  })
  const staffId = staffRes.rows[0] ? Number(staffRes.rows[0].id) : null
  const nowIso = new Date().toISOString()

  let created = 0
  for (const svc of SEED_SERVICES) {
    const count = svc.popularity_level === 'HIGH' ? 3 : 2
    for (let i = 1; i <= count; i++) {
      const counterNum = `Counter ${String(i).padStart(2, '0')}`
      const status = i === 1 ? 'BUSY' : 'AVAILABLE'
      await client.execute({
        sql: `INSERT OR IGNORE INTO counters (counter_number, service_id, staff_user_id, status, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?)`,
        args: [counterNum, svc.service_id, i === 1 ? staffId : null, status, nowIso, nowIso],
      })
      created++
    }
  }
  console.log(`Seeded ${created} counters across services.`)
}

async function seedQueueRows(client: Client): Promise<void> {
  const existing = await client.execute('SELECT COUNT(*) AS cnt FROM queue')
  if (Number(existing.rows[0]?.cnt ?? 0) > 0) {
    console.log('Queue rows already exist; skipping queue seed.')
    return
  }

  const now = Date.now()
  const popular = SEED_SERVICES.filter((s) => s.popularity_level === 'HIGH').slice(0, 6)
  const rng = deterministicRand(20261225)
  let totalInserted = 0

  for (const svc of popular) {
    const cRes = await client.execute({
      sql: 'SELECT id, status FROM counters WHERE service_id = ? ORDER BY counter_number ASC',
      args: [svc.service_id],
    })
    const busyCounterId = cRes.rows.find((c) => String(c.status) === 'BUSY')?.id ?? cRes.rows[0]?.id ?? null
    const activeCount = cRes.rows.filter((c) => String(c.status) !== 'OFFLINE').length || 1
    const prefix = getTokenPrefix(svc.category)

    const itemsInService = 5 + Math.floor(rng() * 3) // 5-7 each -> 30-42 total across 6 services
    for (let idx = 1; idx <= itemsInService; idx++) {
      const token = `${prefix}-${String(idx).padStart(3, '0')}`
      let status: string = 'WAITING'
      let calledAt: string | null = null
      let counterId: number | null = null
      const joinedAt = new Date(now - (itemsInService - idx + 2) * 8 * 60_000).toISOString()

      if (idx === 1) {
        status = 'SERVING'
        calledAt = new Date(now - 6 * 60_000).toISOString()
        counterId = busyCounterId ? Number(busyCounterId) : null
      } else if (idx === 2) {
        status = 'CALLED'
        calledAt = new Date(now - 2 * 60_000).toISOString()
        counterId = cRes.rows[1]?.id ? Number(cRes.rows[1].id) : null
      }

      const estWait =
        status === 'SERVING'
          ? 0
          : Math.ceil(idx / activeCount) * svc.average_service_time

      await client.execute({
        sql: `INSERT OR IGNORE INTO queue (
                service_id, user_id, token_number, status, position,
                joined_at, called_at, counter_id, estimated_wait_time, is_demo, created_at, updated_at
              ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        args: [
          svc.service_id,
          token,
          status,
          idx,
          joinedAt,
          calledAt,
          counterId,
          estWait,
          joinedAt,
          new Date(now).toISOString(),
        ],
      })
      totalInserted++
    }
  }
  console.log(`Seeded ${totalInserted} demo live queue rows.`)
}

async function seedHistory(client: Client): Promise<void> {
  const existing = await client.execute('SELECT COUNT(*) AS cnt FROM queue_history')
  if (Number(existing.rows[0]?.cnt ?? 0) > 0) {
    console.log('Queue history already exists; skipping history seed.')
    return
  }

  const rng = deterministicRand(420420)
  const now = Date.now()
  let count = 0

  for (const svc of SEED_SERVICES) {
    const prefix = getTokenPrefix(svc.category)
    // 32 days of demo history per service
    for (let day = 31; day >= 0; day--) {
      const hour = 9 + Math.floor(rng() * 8) // 09..16
      const minute = Math.floor(rng() * 60)
      const joinedMs = now - day * 24 * 60 * 60 * 1000
      const joinedDate = new Date(joinedMs)
      joinedDate.setUTCHours(Math.max(3, hour - 5), minute, 0, 0) // align roughly to IST 09:00-17:00

      const isPeak = hour >= 10 && hour <= 13
      const waitMult = isPeak ? 2.2 + rng() * 1.4 : 0.9 + rng() * 1.1
      const waitTime = Math.max(4, Math.round(svc.average_service_time * waitMult))
      const serviceTime = Math.max(
        4,
        Math.round(svc.average_service_time * (0.8 + rng() * 0.45))
      )
      const servedDate = new Date(joinedDate.getTime() + waitTime * 60_000)
      const completedDate = new Date(servedDate.getTime() + serviceTime * 60_000)
      const token = `${prefix}-H${String(32 - day).padStart(2, '0')}`

      await client.execute({
        sql: `INSERT INTO queue_history (
                queue_id, service_id, user_id, token_number, counter_id,
                wait_time, service_time, status, joined_at, served_at, completed_at, is_demo, created_at
              ) VALUES (NULL, ?, NULL, ?, NULL, ?, ?, 'COMPLETED', ?, ?, ?, 1, ?)`,
        args: [
          svc.service_id,
          token,
          waitTime,
          serviceTime,
          joinedDate.toISOString(),
          servedDate.toISOString(),
          completedDate.toISOString(),
          completedDate.toISOString(),
        ],
      })
      count++
    }
  }
  console.log(`Seeded ${count} demo historical records (32 days x ${SEED_SERVICES.length} services).`)
}

async function main(): Promise<void> {
  const client = await createScriptClient(isCloud)
  try {
    console.log(`Running QueueLess db:setup (${isCloud ? 'cloud' : 'local'})...`)
    await runSchema(client)
    await seedUsers(client)
    await seedServices(client)
    await seedCounters(client)
    await seedQueueRows(client)
    await seedHistory(client)
    console.log('QueueLess db:setup completed successfully.')
  } finally {
    client.close()
  }
}

main().catch((err) => {
  console.error('db:setup failed:', err instanceof Error ? err.message : err)
  process.exit(1)
})
