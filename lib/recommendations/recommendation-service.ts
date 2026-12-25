import db, {
  DomainError,
  findServiceAny,
  getQueueSnapshot,
  getZonedDateTimeParts,
} from '../db'

export const OPERATING_HOURS = {
  start: 9,
  end: 18,
  windowMinutes: 30,
}

export interface RecommendedWindow {
  start: string
  end: string
  expected_wait_min: number
  expected_wait_max: number
  crowd_level: 'Low' | 'Moderate' | 'High'
}

export interface RecommendationResult {
  service_id: string
  service_name: string
  recommended_window: RecommendedWindow | null
  current_comparison: {
    waiting_count: number
    active_counters: number
    estimated_wait_time: number
    crowd_level: 'Low' | 'Moderate' | 'High'
  }
  confidence: number
  reasons: string[]
  no_remaining_window: boolean
  is_demo_data: boolean
  generated_at: string
}

function parsePeakRange(peakHours: string): { startHour: number; endHour: number } {
  const match = peakHours.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/)
  if (!match) return { startHour: 10, endHour: 13 }
  return {
    startHour: Number(match[1]) + Number(match[2]) / 60,
    endHour: Number(match[3]) + Number(match[4]) / 60,
  }
}

function formatClock(totalMinutes: number): string {
  const hh = Math.floor(totalMinutes / 60)
  const mm = totalMinutes % 60
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

export async function generateRecommendation(serviceId: string): Promise<RecommendationResult> {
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
    sql: `SELECT wait_time, joined_at, is_demo
          FROM queue_history
          WHERE service_id = ? AND created_at >= ?
          ORDER BY created_at DESC
          LIMIT 300`,
    args: [cleanId, cutoffIso],
  })

  const hourBuckets = new Map<number, number[]>()
  let hasRealHistory = false
  for (const row of histRes.rows) {
    if (Number(row.is_demo ?? 0) === 0) hasRealHistory = true
    const joinedAt = String(row.joined_at ?? '')
    const wait = Number(row.wait_time ?? 0)
    if (!Number.isFinite(wait) || wait < 0) continue
    const parsed = new Date(joinedAt)
    if (Number.isNaN(parsed.getTime())) continue
    const hour = getZonedDateTimeParts(parsed).hour
    const list = hourBuckets.get(hour) ?? []
    list.push(wait)
    hourBuckets.set(hour, list)
  }

  const peak = parsePeakRange(service.peak_hours)
  const nowParts = getZonedDateTimeParts()
  const nowMinutes = nowParts.hour * 60 + nowParts.minute

  const startMin = OPERATING_HOURS.start * 60
  const endMin = OPERATING_HOURS.end * 60
  const step = OPERATING_HOURS.windowMinutes

  const candidates: {
    startMin: number
    endMin: number
    score: number
    crowd: 'Low' | 'Moderate' | 'High'
    histCount: number
    histAvg: number | null
  }[] = []

  for (let m = startMin; m + step <= endMin; m += step) {
    // Skip windows already past today.
    if (m + step <= nowMinutes) continue

    const midHour = (m + step / 2) / 60
    const bucketHour = Math.floor(midHour)
    const bucketVals = hourBuckets.get(bucketHour) ?? []
    const histAvg =
      bucketVals.length > 0
        ? bucketVals.reduce((sum, v) => sum + v, 0) / bucketVals.length
        : null

    // Peak-hours crowd curve: higher score means more crowded.
    const inPeak = midHour >= peak.startHour && midHour <= peak.endHour
    const distFromPeak = inPeak
      ? 0
      : Math.min(Math.abs(midHour - peak.startHour), Math.abs(midHour - peak.endHour))
    const peakPenalty = inPeak ? 1.0 : Math.max(0.15, 0.75 - distFromPeak * 0.2)

    // Mild midday lunch dip adjustment around 14:30-16:30 tends to be calmer.
    const calmBonus = midHour >= 14.5 && midHour <= 16.5 ? -0.15 : 0
    const nearNowPenalty = m <= nowMinutes + 45 ? (snapshot.crowd_level === 'High' ? 0.6 : snapshot.crowd_level === 'Moderate' ? 0.25 : 0) : 0

    const baselineWait = service.average_service_time * (1 + peakPenalty * 2.2)
    const blendedWait = histAvg !== null ? histAvg * 0.55 + baselineWait * 0.45 : baselineWait
    const score = blendedWait + (calmBonus + nearNowPenalty) * service.average_service_time

    const crowd: 'Low' | 'Moderate' | 'High' =
      score <= service.average_service_time * 1.9
        ? 'Low'
        : score <= service.average_service_time * 3.1
          ? 'Moderate'
          : 'High'

    candidates.push({
      startMin: m,
      endMin: m + step,
      score: Math.max(service.average_service_time * 0.75, score),
      crowd,
      histCount: bucketVals.length,
      histAvg,
    })
  }

  const snapshotAdjustment = snapshot.waiting_count > 0 ? 6 : -4
  const confidence = Math.min(
    96,
    Math.max(45, Math.round(52 + Math.min(histRes.rows.length, 100) * 0.25 + snapshotAdjustment))
  )

  if (candidates.length === 0) {
    return {
      service_id: service.service_id,
      service_name: service.service_name,
      recommended_window: null,
      current_comparison: {
        waiting_count: snapshot.waiting_count,
        active_counters: snapshot.active_counters,
        estimated_wait_time: snapshot.estimated_wait_time,
        crowd_level: snapshot.crowd_level,
      },
      confidence,
      reasons: [
        'All operating windows for today (09:00–18:00) have already passed.',
        'Please check back tomorrow morning before peak hours begin.',
        'Current numbers reflect labelled demo state data.',
      ],
      no_remaining_window: true,
      is_demo_data: !hasRealHistory,
      generated_at: new Date().toISOString(),
    }
  }

  candidates.sort((a, b) => a.score - b.score)
  const best = candidates[0]
  const expectedMin = Math.max(0, Math.floor(best.score * 0.8))
  const expectedMax = Math.max(expectedMin + 5, Math.ceil(best.score * 1.2))

  const reasons: string[] = [
    `Lower expected wait during ${formatClock(best.startMin)}–${formatClock(best.endMin)} compared with typical peak hours (${service.peak_hours}).`,
    best.histAvg !== null
      ? `Based on ${best.histCount} demo historical check-in${best.histCount === 1 ? '' : 's'} around this hour (avg ${Math.round(best.histAvg)} min).`
      : 'Derived from the service demand profile and current live counter snapshot.',
    snapshot.estimated_wait_time > expectedMax
      ? `Waiting now is estimated at ~${snapshot.estimated_wait_time} min; visiting in this window may save roughly ${snapshot.estimated_wait_time - expectedMax}–${Math.max(snapshot.estimated_wait_time - expectedMin, snapshot.estimated_wait_time - expectedMax)} min.`
      : `Current crowd level is ${snapshot.crowd_level}; this window keeps expected waits steadier.`,
  ]

  return {
    service_id: service.service_id,
    service_name: service.service_name,
    recommended_window: {
      start: formatClock(best.startMin),
      end: formatClock(best.endMin),
      expected_wait_min: expectedMin,
      expected_wait_max: expectedMax,
      crowd_level: best.crowd,
    },
    current_comparison: {
      waiting_count: snapshot.waiting_count,
      active_counters: snapshot.active_counters,
      estimated_wait_time: snapshot.estimated_wait_time,
      crowd_level: snapshot.crowd_level,
    },
    confidence,
    reasons,
    no_remaining_window: false,
    is_demo_data: !hasRealHistory,
    generated_at: new Date().toISOString(),
  }
}
