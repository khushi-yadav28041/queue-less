import type { Transaction } from '@libsql/client'
import db, {
  DomainError,
  computeEstimatedWait,
  getQueueSnapshot,
  getZonedDateTimeParts,
  parseRequiredDocuments,
  withWriteTransaction,
} from './db'

export interface CounterRow {
  id: number
  counter_number: string
  service_id: string
  staff_user_id: number | null
  status: 'AVAILABLE' | 'BUSY' | 'OFFLINE'
}

export interface AdminQueueItem {
  id: number
  service_id: string
  token_number: string
  status: 'WAITING' | 'CALLED' | 'SERVING'
  position: number
  joined_at: string
  called_at: string | null
  counter_id: number | null
  counter_number: string | null
  estimated_wait_time: number
  citizen_name: string | null
  is_demo: boolean
}

export interface AdminServiceStats {
  waiting: number
  serving: number
  completed_today: number
  avg_wait: number
  avg_service: number
  available_counters: number
  busy_counters: number
  offline_counters: number
  active_counters: number
}

export interface AdminQueueGroup {
  service_id: string
  service_name: string
  category: string
  department: string
  is_active: boolean
  average_service_time: number
  stats: AdminServiceStats
  counters: CounterRow[]
  waiting_list: AdminQueueItem[]
  serving_list: AdminQueueItem[]
}

export interface AdminOverviewData {
  stats: {
    active_counters: number
    currently_serving: number
    waiting_now: number
    completed_today: number
  }
  services_under_pressure: {
    service_id: string
    service_name: string
    waiting: number
    active_counters: number
    estimated_wait: number
    crowd_level: 'Low' | 'Moderate' | 'High'
  }[]
  up_next: {
    id: number
    service_id: string
    service_name: string
    token_number: string
    status: string
    position: number
  }[]
  audit_feed: {
    id: number
    action: string
    entity_type: string
    entity_id: string
    actor_name: string | null
    created_at: string
  }[]
  generated_at: string
}

async function reindexServiceQueue(tx: Transaction, serviceId: string): Promise<void> {
  const svcRes = await tx.execute({
    sql: 'SELECT average_service_time FROM services WHERE service_id = ? LIMIT 1',
    args: [serviceId],
  })
  const avgServiceTime = Number(svcRes.rows[0]?.average_service_time ?? 10)

  const countersRes = await tx.execute({
    sql: `SELECT COUNT(*) AS cnt FROM counters WHERE service_id = ? AND status != 'OFFLINE'`,
    args: [serviceId],
  })
  const activeCounters = Number(countersRes.rows[0]?.cnt ?? 0)

  const rowsRes = await tx.execute({
    sql: `SELECT id, status FROM queue
          WHERE service_id = ? AND status IN ('SERVING', 'CALLED', 'WAITING')
          ORDER BY
            CASE status WHEN 'SERVING' THEN 1 WHEN 'CALLED' THEN 2 ELSE 3 END,
            position ASC,
            joined_at ASC,
            id ASC`,
    args: [serviceId],
  })

  const nowIso = new Date().toISOString()
  let pos = 1
  for (const r of rowsRes.rows) {
    const id = Number(r.id)
    const status = String(r.status)
    const est = status === 'SERVING' ? 0 : computeEstimatedWait(pos, activeCounters, avgServiceTime)
    await tx.execute({
      sql: 'UPDATE queue SET position = ?, estimated_wait_time = ?, updated_at = ? WHERE id = ?',
      args: [pos, est, nowIso, id],
    })
    pos++
  }
}

function diffMinutes(startIso: string | null, endIso: string): number {
  if (!startIso) return 0
  const start = new Date(startIso).getTime()
  const end = new Date(endIso).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0
  return Math.max(0, Math.round((end - start) / 60_000))
}

export async function getAdminQueues(filterServiceId?: string): Promise<AdminQueueGroup[]> {
  const svcRes = filterServiceId?.trim()
    ? await db.execute({
        sql: 'SELECT * FROM services WHERE service_id = ? ORDER BY service_name ASC',
        args: [filterServiceId.trim()],
      })
    : await db.execute(
        `SELECT * FROM services ORDER BY is_active DESC, CASE popularity_level WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END, service_name ASC`
      )

  const todayPrefix = getZonedDateTimeParts().dateKey

  const groups: AdminQueueGroup[] = []
  for (const s of svcRes.rows) {
    const sid = String(s.service_id)
    const [qRes, cRes, hRes] = await Promise.all([
      db.execute({
        sql: `SELECT q.id, q.service_id, q.token_number, q.status, q.position,
                     q.joined_at, q.called_at, q.counter_id, q.estimated_wait_time, q.is_demo,
                     c.counter_number, u.name AS citizen_name
              FROM queue q
              LEFT JOIN counters c ON c.id = q.counter_id
              LEFT JOIN users u ON u.id = q.user_id
              WHERE q.service_id = ? AND q.status IN ('WAITING', 'CALLED', 'SERVING')
              ORDER BY
                CASE q.status WHEN 'SERVING' THEN 1 WHEN 'CALLED' THEN 2 ELSE 3 END,
                q.position ASC, q.id ASC`,
        args: [sid],
      }),
      db.execute({
        sql: 'SELECT id, counter_number, service_id, staff_user_id, status FROM counters WHERE service_id = ? ORDER BY counter_number ASC',
        args: [sid],
      }),
      db.execute({
        sql: `SELECT wait_time, service_time, completed_at, created_at
              FROM queue_history WHERE service_id = ? ORDER BY created_at DESC LIMIT 60`,
        args: [sid],
      }),
    ])

    const counters: CounterRow[] = cRes.rows.map((c) => ({
      id: Number(c.id),
      counter_number: String(c.counter_number),
      service_id: String(c.service_id),
      staff_user_id: c.staff_user_id ? Number(c.staff_user_id) : null,
      status: String(c.status) as CounterRow['status'],
    }))

    const waitingList: AdminQueueItem[] = []
    const servingList: AdminQueueItem[] = []
    for (const r of qRes.rows) {
      const item: AdminQueueItem = {
        id: Number(r.id),
        service_id: String(r.service_id),
        token_number: String(r.token_number),
        status: String(r.status) as AdminQueueItem['status'],
        position: Number(r.position),
        joined_at: String(r.joined_at),
        called_at: r.called_at ? String(r.called_at) : null,
        counter_id: r.counter_id ? Number(r.counter_id) : null,
        counter_number: r.counter_number ? String(r.counter_number) : null,
        estimated_wait_time: Number(r.estimated_wait_time ?? 0),
        citizen_name: r.citizen_name ? String(r.citizen_name) : null,
        is_demo: Number(r.is_demo ?? 0) === 1,
      }
      if (item.status === 'SERVING' || item.status === 'CALLED') {
        servingList.push(item)
      } else {
        waitingList.push(item)
      }
    }

    const completedToday = hRes.rows.filter((r) => {
      const dt = String(r.completed_at ?? r.created_at ?? '')
      return dt.startsWith(todayPrefix)
    }).length

    const avgWait =
      hRes.rows.length > 0
        ? Math.round(hRes.rows.reduce((sum, r) => sum + Number(r.wait_time ?? 0), 0) / hRes.rows.length)
        : 0
    const avgService =
      hRes.rows.length > 0
        ? Math.round(hRes.rows.reduce((sum, r) => sum + Number(r.service_time ?? 0), 0) / hRes.rows.length)
        : Number(s.average_service_time)

    const availableCounters = counters.filter((c) => c.status === 'AVAILABLE').length
    const busyCounters = counters.filter((c) => c.status === 'BUSY').length
    const offlineCounters = counters.filter((c) => c.status === 'OFFLINE').length

    groups.push({
      service_id: sid,
      service_name: String(s.service_name),
      category: String(s.category),
      department: String(s.department),
      is_active: Number(s.is_active) === 1,
      average_service_time: Number(s.average_service_time),
      stats: {
        waiting: waitingList.length + servingList.filter((i) => i.status === 'CALLED').length,
        serving: servingList.filter((i) => i.status === 'SERVING').length,
        completed_today: completedToday,
        avg_wait: avgWait,
        avg_service: avgService,
        available_counters: availableCounters,
        busy_counters: busyCounters,
        offline_counters: offlineCounters,
        active_counters: availableCounters + busyCounters,
      },
      counters,
      waiting_list: waitingList,
      serving_list: servingList,
    })
  }

  return groups
}

export async function getAdminOverview(): Promise<AdminOverviewData> {
  const [groups, auditRes] = await Promise.all([
    getAdminQueues(),
    db.execute(
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.created_at, u.name AS actor_name
       FROM audit_log a
       LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT 15`
    ),
  ])

  let activeCounters = 0
  let currentlyServing = 0
  let waitingNow = 0
  let completedToday = 0

  const pressure = groups
    .filter((g) => g.is_active)
    .map((g) => {
      activeCounters += g.stats.active_counters
      currentlyServing += g.stats.serving
      waitingNow += g.stats.waiting
      completedToday += g.stats.completed_today
      const denom = Math.max(g.stats.active_counters, 1)
      const ratio = g.stats.waiting / denom
      const crowd_level: 'Low' | 'Moderate' | 'High' =
        ratio <= 2 ? 'Low' : ratio <= 5 ? 'Moderate' : 'High'
      return {
        service_id: g.service_id,
        service_name: g.service_name,
        waiting: g.stats.waiting,
        active_counters: g.stats.active_counters,
        estimated_wait: computeEstimatedWait(
          g.stats.waiting,
          g.stats.active_counters,
          g.average_service_time
        ),
        crowd_level,
      }
    })
    .filter((p) => p.waiting > 0 || p.active_counters > 0)
    .sort((a, b) => b.waiting - a.waiting || b.estimated_wait - a.estimated_wait)
    .slice(0, 6)

  const upNext = groups
    .flatMap((g) =>
      g.waiting_list.slice(0, 2).map((w) => ({
        id: w.id,
        service_id: g.service_id,
        service_name: g.service_name,
        token_number: w.token_number,
        status: w.status,
        position: w.position,
      }))
    )
    .slice(0, 8)

  return {
    stats: {
      active_counters: activeCounters,
      currently_serving: currentlyServing,
      waiting_now: waitingNow,
      completed_today: completedToday,
    },
    services_under_pressure: pressure,
    up_next: upNext,
    audit_feed: auditRes.rows.map((r) => ({
      id: Number(r.id),
      action: String(r.action),
      entity_type: String(r.entity_type),
      entity_id: String(r.entity_id),
      actor_name: r.actor_name ? String(r.actor_name) : null,
      created_at: String(r.created_at),
    })),
    generated_at: new Date().toISOString(),
  }
}

export type AdminQueueActionInput =
  | { action: 'call_next'; service_id: string; counter_id?: number }
  | { action: 'start_service'; queue_id: number; service_id?: string }
  | { action: 'complete'; queue_id: number; service_id?: string }
  | { action: 'no_show'; queue_id: number; service_id?: string }
  | { action: 'cancel'; queue_id: number; service_id?: string }
  | { action: 'set_counter_status'; counter_id: number; status: 'AVAILABLE' | 'BUSY' | 'OFFLINE' }

export async function performAdminQueueAction(
  actorUserId: number,
  input: AdminQueueActionInput
) {
  return withWriteTransaction(async (tx) => {
    const nowIso = new Date().toISOString()

    if (input.action === 'set_counter_status') {
      const cRes = await tx.execute({
        sql: 'SELECT id, service_id, counter_number FROM counters WHERE id = ? LIMIT 1',
        args: [input.counter_id],
      })
      const counter = cRes.rows[0]
      if (!counter) {
        throw new DomainError('COUNTER_NOT_FOUND', 'Counter not found.', 404)
      }
      await tx.execute({
        sql: 'UPDATE counters SET status = ?, updated_at = ? WHERE id = ?',
        args: [input.status, nowIso, input.counter_id],
      })
      await tx.execute({
        sql: `INSERT INTO audit_log (user_id, action, entity_type, entity_id, created_at)
              VALUES (?, ?, 'counter', ?, ?)`,
        args: [
          actorUserId,
          `COUNTER_${input.status}`,
          `${String(counter.service_id)}:${String(counter.counter_number)}`,
          nowIso,
        ],
      })
      await reindexServiceQueue(tx, String(counter.service_id))
      return {
        ok: true,
        service_id: String(counter.service_id),
        snapshot: await getQueueSnapshot(String(counter.service_id), tx),
      }
    }

    if (input.action === 'call_next') {
      const sid = input.service_id.trim()
      const nextRes = await tx.execute({
        sql: `SELECT id, token_number, user_id FROM queue
              WHERE service_id = ? AND status = 'WAITING'
              ORDER BY position ASC, joined_at ASC, id ASC
              LIMIT 1`,
        args: [sid],
      })
      const next = nextRes.rows[0]
      if (!next) {
        throw new DomainError('NO_WAITING_TOKEN', 'No waiting tokens for this service.', 409)
      }

      let counterId: number | null = null
      let counterNumber: string | null = null
      if (input.counter_id) {
        const cRes = await tx.execute({
          sql: `SELECT id, counter_number, status FROM counters WHERE id = ? AND service_id = ? LIMIT 1`,
          args: [input.counter_id, sid],
        })
        if (!cRes.rows[0]) {
          throw new DomainError('COUNTER_NOT_FOUND', 'Counter does not belong to this service.', 400)
        }
        if (String(cRes.rows[0].status) === 'OFFLINE') {
          throw new DomainError('COUNTER_OFFLINE', 'Cannot assign an offline counter.', 409)
        }
        counterId = Number(cRes.rows[0].id)
        counterNumber = String(cRes.rows[0].counter_number)
      } else {
        const freeRes = await tx.execute({
          sql: `SELECT id, counter_number FROM counters
                WHERE service_id = ? AND status = 'AVAILABLE'
                ORDER BY counter_number ASC
                LIMIT 1`,
          args: [sid],
        })
        if (freeRes.rows[0]) {
          counterId = Number(freeRes.rows[0].id)
          counterNumber = String(freeRes.rows[0].counter_number)
        }
      }

      await tx.execute({
        sql: `UPDATE queue SET status = 'CALLED', called_at = ?, counter_id = ?, updated_at = ? WHERE id = ?`,
        args: [nowIso, counterId, nowIso, Number(next.id)],
      })
      if (counterId) {
        await tx.execute({
          sql: `UPDATE counters SET status = 'BUSY', updated_at = ? WHERE id = ?`,
          args: [nowIso, counterId],
        })
      }
      if (next.user_id) {
        await tx.execute({
          sql: `INSERT INTO notifications (user_id, title, body, is_read, created_at)
                VALUES (?, ?, ?, 0, ?)`,
          args: [
            Number(next.user_id),
            `Token ${String(next.token_number)} called`,
            counterNumber
              ? `Please proceed to ${counterNumber}.`
              : 'Please proceed to the service desk.',
            nowIso,
          ],
        })
      }
      await tx.execute({
        sql: `INSERT INTO audit_log (user_id, action, entity_type, entity_id, created_at)
              VALUES (?, 'QUEUE_CALL_NEXT', 'queue', ?, ?)`,
        args: [actorUserId, `${sid}:${String(next.token_number)}`, nowIso],
      })
      await reindexServiceQueue(tx, sid)
      return {
        ok: true,
        service_id: sid,
        token_number: String(next.token_number),
        snapshot: await getQueueSnapshot(sid, tx),
      }
    }

    const qRes = await tx.execute({
      sql: `SELECT id, service_id, user_id, token_number, status, joined_at, called_at, counter_id, is_demo
            FROM queue WHERE id = ? LIMIT 1`,
      args: [input.queue_id],
    })
    const row = qRes.rows[0]
    if (!row) {
      throw new DomainError('QUEUE_ITEM_NOT_FOUND', 'Queue entry not found.', 404)
    }
    const sid = String(row.service_id)
    if (input.service_id && input.service_id.trim() !== sid) {
      throw new DomainError('SERVICE_MISMATCH', 'Queue entry does not belong to that service.', 400)
    }
    const currentStatus = String(row.status)
    const counterId = row.counter_id ? Number(row.counter_id) : null
    const tokenNumber = String(row.token_number)

    if (input.action === 'start_service') {
      if (currentStatus !== 'CALLED') {
        throw new DomainError('INVALID_TRANSITION', 'Only CALLED tokens can start serving.', 409)
      }
      await tx.execute({
        sql: `UPDATE queue SET status = 'SERVING', called_at = COALESCE(called_at, ?), updated_at = ? WHERE id = ?`,
        args: [nowIso, nowIso, Number(row.id)],
      })
      if (counterId) {
        await tx.execute({
          sql: `UPDATE counters SET status = 'BUSY', updated_at = ? WHERE id = ?`,
          args: [nowIso, counterId],
        })
      }
      await tx.execute({
        sql: `INSERT INTO audit_log (user_id, action, entity_type, entity_id, created_at)
              VALUES (?, 'QUEUE_START_SERVICE', 'queue', ?, ?)`,
        args: [actorUserId, `${sid}:${tokenNumber}`, nowIso],
      })
    } else if (input.action === 'complete') {
      if (currentStatus !== 'SERVING' && currentStatus !== 'CALLED') {
        throw new DomainError(
          'INVALID_TRANSITION',
          'Only CALLED or SERVING tokens can be completed.',
          409
        )
      }
      const joinedAt = String(row.joined_at)
      const calledAt = row.called_at ? String(row.called_at) : nowIso
      const waitTime = diffMinutes(joinedAt, calledAt)
      const serviceTime = Math.max(1, diffMinutes(calledAt, nowIso))

      await tx.execute({
        sql: `UPDATE queue SET status = 'COMPLETED', completed_at = ?, updated_at = ? WHERE id = ?`,
        args: [nowIso, nowIso, Number(row.id)],
      })
      await tx.execute({
        sql: `INSERT INTO queue_history (
                queue_id, service_id, user_id, token_number, counter_id,
                wait_time, service_time, status, joined_at, served_at, completed_at, is_demo, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?, ?, ?, ?)`,
        args: [
          Number(row.id),
          sid,
          row.user_id ? Number(row.user_id) : null,
          tokenNumber,
          counterId,
          waitTime,
          serviceTime,
          joinedAt,
          calledAt,
          nowIso,
          Number(row.is_demo ?? 0),
          nowIso,
        ],
      })
      if (counterId) {
        await tx.execute({
          sql: `UPDATE counters SET status = 'AVAILABLE', updated_at = ? WHERE id = ? AND status != 'OFFLINE'`,
          args: [nowIso, counterId],
        })
      }
      await tx.execute({
        sql: `INSERT INTO audit_log (user_id, action, entity_type, entity_id, created_at)
              VALUES (?, 'QUEUE_COMPLETE', 'queue', ?, ?)`,
        args: [actorUserId, `${sid}:${tokenNumber}`, nowIso],
      })
    } else if (input.action === 'no_show' || input.action === 'cancel') {
      if (!['WAITING', 'CALLED', 'SERVING'].includes(currentStatus)) {
        throw new DomainError('INVALID_TRANSITION', 'Token is already closed.', 409)
      }
      const nextStatus = input.action === 'no_show' ? 'NO_SHOW' : 'CANCELLED'
      await tx.execute({
        sql: `UPDATE queue SET status = ?, completed_at = ?, updated_at = ? WHERE id = ?`,
        args: [nextStatus, nowIso, nowIso, Number(row.id)],
      })
      if (counterId) {
        await tx.execute({
          sql: `UPDATE counters SET status = 'AVAILABLE', updated_at = ? WHERE id = ? AND status != 'OFFLINE'`,
          args: [nowIso, counterId],
        })
      }
      await tx.execute({
        sql: `INSERT INTO audit_log (user_id, action, entity_type, entity_id, created_at)
              VALUES (?, ?, 'queue', ?, ?)`,
        args: [actorUserId, `QUEUE_${nextStatus}`, `${sid}:${tokenNumber}`, nowIso],
      })
    }

    await reindexServiceQueue(tx, sid)
    return {
      ok: true,
      service_id: sid,
      token_number: tokenNumber,
      snapshot: await getQueueSnapshot(sid, tx),
    }
  })
}

export async function listAdminServicesWithStats() {
  const res = await db.execute(
    `SELECT s.*,
            (SELECT COUNT(*) FROM queue q WHERE q.service_id = s.service_id AND q.status IN ('WAITING','CALLED')) AS waiting_count,
            (SELECT COUNT(*) FROM queue q WHERE q.service_id = s.service_id AND q.status = 'SERVING') AS serving_count,
            (SELECT COUNT(*) FROM counters c WHERE c.service_id = s.service_id AND c.status != 'OFFLINE') AS active_counters,
            (SELECT COUNT(*) FROM queue q WHERE q.service_id = s.service_id) AS total_queue_rows
     FROM services s
     ORDER BY s.is_active DESC, s.service_name ASC`
  )
  return res.rows.map((r) => ({
    id: Number(r.id),
    service_id: String(r.service_id),
    service_name: String(r.service_name),
    description: String(r.description),
    category: String(r.category),
    department: String(r.department),
    required_documents: parseRequiredDocuments(r.required_documents),
    keywords: String(r.keywords ?? ''),
    average_service_time: Number(r.average_service_time),
    popularity_level: String(r.popularity_level ?? 'MEDIUM'),
    average_daily_visitors: Number(r.average_daily_visitors ?? 40),
    peak_hours: String(r.peak_hours ?? '10:00-13:00'),
    demand_profile: String(r.demand_profile ?? 'STEADY'),
    is_active: Number(r.is_active) === 1,
    waiting_count: Number(r.waiting_count ?? 0),
    serving_count: Number(r.serving_count ?? 0),
    active_counters: Number(r.active_counters ?? 0),
    total_queue_rows: Number(r.total_queue_rows ?? 0),
  }))
}

export async function deleteOrDeactivateService(actorUserId: number, serviceId: string) {
  return withWriteTransaction(async (tx) => {
    const cleanId = serviceId.trim()
    const svcRes = await tx.execute({
      sql: 'SELECT service_id, service_name FROM services WHERE service_id = ? LIMIT 1',
      args: [cleanId],
    })
    if (!svcRes.rows[0]) {
      throw new DomainError('SERVICE_NOT_FOUND', 'Service not found.', 404)
    }

    const [qCnt, hCnt, sCnt, cCnt] = await Promise.all([
      tx.execute({ sql: 'SELECT COUNT(*) AS cnt FROM queue WHERE service_id = ?', args: [cleanId] }),
      tx.execute({ sql: 'SELECT COUNT(*) AS cnt FROM queue_history WHERE service_id = ?', args: [cleanId] }),
      tx.execute({ sql: 'SELECT COUNT(*) AS cnt FROM saved_services WHERE service_id = ?', args: [cleanId] }),
      tx.execute({ sql: 'SELECT COUNT(*) AS cnt FROM counters WHERE service_id = ?', args: [cleanId] }),
    ])

    const referenced =
      Number(qCnt.rows[0]?.cnt ?? 0) > 0 ||
      Number(hCnt.rows[0]?.cnt ?? 0) > 0 ||
      Number(sCnt.rows[0]?.cnt ?? 0) > 0 ||
      Number(cCnt.rows[0]?.cnt ?? 0) > 0

    const nowIso = new Date().toISOString()
    if (referenced) {
      await tx.execute({
        sql: 'UPDATE services SET is_active = 0, updated_at = ? WHERE service_id = ?',
        args: [nowIso, cleanId],
      })
      await tx.execute({
        sql: `INSERT INTO audit_log (user_id, action, entity_type, entity_id, created_at)
              VALUES (?, 'SERVICE_DEACTIVATE', 'service', ?, ?)`,
        args: [actorUserId, cleanId, nowIso],
      })
      return { ok: true, deactivated: true }
    }

    await tx.execute({
      sql: 'DELETE FROM predictions WHERE service_id = ?',
      args: [cleanId],
    })
    await tx.execute({
      sql: 'DELETE FROM services WHERE service_id = ?',
      args: [cleanId],
    })
    await tx.execute({
      sql: `INSERT INTO audit_log (user_id, action, entity_type, entity_id, created_at)
            VALUES (?, 'SERVICE_DELETE', 'service', ?, ?)`,
      args: [actorUserId, cleanId, nowIso],
    })
    return { ok: true, deactivated: false }
  })
}
