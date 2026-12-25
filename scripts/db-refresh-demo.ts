import { createScriptClient, loadScriptEnv } from './db-env'

const isCloud = process.argv.includes('--cloud')
loadScriptEnv(isCloud)

function getDaysBetweenUtc(olderIso: string, newerMs: number): number {
  const older = new Date(olderIso).getTime()
  if (!Number.isFinite(older)) return 0
  return Math.floor((newerMs - older) / (24 * 60 * 60 * 1000))
}

async function main(): Promise<void> {
  const client = await createScriptClient(isCloud)
  try {
    console.log(`Refreshing demo timestamps (${isCloud ? 'cloud' : 'local'})...`)
    const nowMs = Date.now()
    const nowIso = new Date(nowMs).toISOString()

    // Shift ONLY seeded demo queue_history rows forward so the most recent demo record is today.
    const latestHist = await client.execute(
      'SELECT MAX(completed_at) AS max_dt FROM queue_history WHERE is_demo = 1'
    )
    const maxHist = latestHist.rows[0]?.max_dt ? String(latestHist.rows[0].max_dt) : null
    if (maxHist) {
      const shiftDays = getDaysBetweenUtc(maxHist, nowMs)
      if (shiftDays > 0) {
        const shiftExpr = `+${shiftDays} days`
        await client.execute({
          sql: `UPDATE queue_history
                SET joined_at = strftime('%Y-%m-%dT%H:%M:%SZ', joined_at, ?),
                    served_at = CASE WHEN served_at IS NOT NULL THEN strftime('%Y-%m-%dT%H:%M:%SZ', served_at, ?) ELSE NULL END,
                    completed_at = CASE WHEN completed_at IS NOT NULL THEN strftime('%Y-%m-%dT%H:%M:%SZ', completed_at, ?) ELSE NULL END,
                    created_at = strftime('%Y-%m-%dT%H:%M:%SZ', created_at, ?)
                WHERE is_demo = 1`,
          args: [shiftExpr, shiftExpr, shiftExpr, shiftExpr],
        })
        console.log(`Shifted demo queue_history rows forward by ${shiftDays} day(s).`)
      } else {
        console.log('Demo queue_history rows are already current.')
      }
    }

    // Refresh ONLY seeded demo active queue rows relative to now.
    const demoQueue = await client.execute(
      "SELECT id, position, status FROM queue WHERE is_demo = 1 AND status IN ('WAITING','CALLED','SERVING')"
    )
    for (const row of demoQueue.rows) {
      const pos = Number(row.position)
      const status = String(row.status)
      const joinedAt = new Date(nowMs - Math.max(2, (8 - pos) * 7) * 60_000).toISOString()
      const calledAt =
        status === 'SERVING'
          ? new Date(nowMs - 5 * 60_000).toISOString()
          : status === 'CALLED'
            ? new Date(nowMs - 2 * 60_000).toISOString()
            : null
      await client.execute({
        sql: 'UPDATE queue SET joined_at = ?, called_at = ?, updated_at = ? WHERE id = ? AND is_demo = 1',
        args: [joinedAt, calledAt, nowIso, Number(row.id)],
      })
    }
    console.log(`Refreshed ${demoQueue.rows.length} demo queue rows.`)
  } finally {
    client.close()
  }
}

main().catch((err) => {
  console.error('db:refresh-demo failed:', err instanceof Error ? err.message : err)
  process.exit(1)
})
