import fs from 'node:fs'
import { createClient as createWebClient } from '@libsql/client/web'
import type { Client, InArgs, InStatement, ResultSet, Row, Transaction } from '@libsql/client'

type NodeSqliteStatement = {
  all: (...params: unknown[]) => Record<string, unknown>[]
  run: (...params: unknown[]) => { changes: number; lastInsertRowid: number | bigint }
}

type NodeSqliteDb = {
  exec: (sql: string) => void
  prepare: (sql: string) => NodeSqliteStatement
  close: () => void
}

function normalizeStatement(stmt: InStatement): { sql: string; args: unknown[] } {
  if (typeof stmt === 'string') {
    return { sql: stmt, args: [] }
  }
  const rawArgs: InArgs | undefined = stmt.args
  if (!rawArgs) return { sql: stmt.sql, args: [] }
  if (Array.isArray(rawArgs)) return { sql: stmt.sql, args: rawArgs }
  return { sql: stmt.sql, args: Object.values(rawArgs) }
}

function isReadSql(sql: string): boolean {
  const head = sql.trimStart().toUpperCase()
  return (
    head.startsWith('SELECT') ||
    head.startsWith('PRAGMA') ||
    head.startsWith('WITH') ||
    head.startsWith('EXPLAIN')
  )
}

function toResultSet(
  rowsData: Record<string, unknown>[],
  changes = 0,
  lastInsertRowid?: number | bigint
): ResultSet {
  const columns = rowsData.length > 0 ? Object.keys(rowsData[0]) : []
  const rows: Row[] = rowsData.map((obj) => {
    const out: Record<string, unknown> = { ...obj }
    columns.forEach((col, i) => {
      out[i] = obj[col]
    })
    Object.defineProperty(out, 'length', { value: columns.length, enumerable: false })
    return out as unknown as Row
  })
  return {
    columns,
    columnTypes: columns.map(() => ''),
    rows,
    rowsAffected: Number(changes),
    lastInsertRowid: lastInsertRowid !== undefined ? BigInt(lastInsertRowid) : undefined,
    toJSON() {
      return {
        columns: this.columns,
        columnTypes: this.columnTypes,
        rows: rowsData,
        rowsAffected: this.rowsAffected,
        lastInsertRowid: this.lastInsertRowid?.toString(),
      }
    },
  }
}

function createNodeSqliteAdapter(fileUrl: string): Client {
  const filePath = fileUrl.replace(/^file:/i, '')
  const req = eval('require') as NodeRequire
  const sqlite = req('node:sqlite') as { DatabaseSync: new (path: string) => NodeSqliteDb }
  const nativeDb = new sqlite.DatabaseSync(filePath)
  nativeDb.exec('PRAGMA foreign_keys = ON')
  nativeDb.exec('PRAGMA busy_timeout = 5000')

  const executeOne = async (stmt: InStatement): Promise<ResultSet> => {
    const { sql, args } = normalizeStatement(stmt)
    const trimmed = sql.trim()
    if (!trimmed) return toResultSet([])

    const prepared = nativeDb.prepare(trimmed)
    const safeArgs = args.map((v) => (v === undefined ? null : v))
    if (isReadSql(trimmed)) {
      const data = prepared.all(...safeArgs)
      return toResultSet(data)
    }
    const info = prepared.run(...safeArgs)
    return toResultSet([], info.changes, info.lastInsertRowid)
  }

  let closed = false

  const adapter = {
    closed,
    protocol: 'file',
    execute: executeOne,
    async batch(stmts: InStatement[]) {
      const results: ResultSet[] = []
      nativeDb.exec('BEGIN IMMEDIATE')
      try {
        for (const s of stmts) {
          results.push(await executeOne(s))
        }
        nativeDb.exec('COMMIT')
        return results
      } catch (err) {
        try {
          nativeDb.exec('ROLLBACK')
        } catch {
          // ignore
        }
        throw err
      }
    },
    async executeMultiple(sql: string) {
      nativeDb.exec(sql)
    },
    async migrate(stmts: InStatement[]) {
      return adapter.batch(stmts)
    },
    async transaction(mode: 'write' | 'read' | 'deferred' = 'write') {
      nativeDb.exec(mode === 'write' ? 'BEGIN IMMEDIATE' : 'BEGIN')
      let txClosed = false
      const tx = {
        closed: false,
        execute: executeOne,
        async batch(stmts: InStatement[]) {
          const out: ResultSet[] = []
          for (const s of stmts) out.push(await executeOne(s))
          return out
        },
        async executeMultiple(sql: string) {
          nativeDb.exec(sql)
        },
        async commit() {
          if (txClosed) return
          nativeDb.exec('COMMIT')
          txClosed = true
          tx.closed = true
        },
        async rollback() {
          if (txClosed) return
          nativeDb.exec('ROLLBACK')
          txClosed = true
          tx.closed = true
        },
        close() {
          if (!txClosed) {
            try {
              nativeDb.exec('ROLLBACK')
            } catch {
              // ignore
            }
            txClosed = true
            tx.closed = true
          }
        },
      }
      return tx as unknown as Transaction
    },
    async sync() {
      return { frame_no: null, frames_synced: 0 }
    },
    async reconnect() {
      // no-op for local file
    },
    close() {
      if (!closed) {
        closed = true
        adapter.closed = true
        nativeDb.close()
      }
    },
  }

  return adapter as unknown as Client
}

function isRemoteLibsqlUrl(url: string): boolean {
  return /^(libsql|https?|wss?):\/\//i.test(url.trim())
}

function canLoadNativeLibsqlOnWindows(): boolean {
  if (process.platform !== 'win32') return true
  const sysRoot = process.env.SystemRoot || 'C:\\Windows'
  return (
    fs.existsSync(`${sysRoot}\\System32\\vcruntime140.dll`) &&
    fs.existsSync(`${sysRoot}\\System32\\msvcp140.dll`)
  )
}

export async function createQueueLessClient(config: {
  url: string
  authToken?: string
}): Promise<Client> {
  if (isRemoteLibsqlUrl(config.url)) {
    return createWebClient({
      url: config.url,
      authToken: config.authToken,
    })
  }

  // Avoid calling dlopen on Windows when MSVC runtime DLLs are absent, because
  // Next.js Turbopack dev server treats native dlopen failure as a fatal error.
  if (!canLoadNativeLibsqlOnWindows()) {
    return createNodeSqliteAdapter(config.url)
  }

  try {
    const localMod = await import('@libsql/client')
    return localMod.createClient({
      url: config.url,
      authToken: config.authToken,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const code = (err as { code?: string })?.code ?? ''
    if (
      code === 'ERR_DLOPEN_FAILED' ||
      /specified module could not be found|win32-x64-msvc/i.test(msg)
    ) {
      return createNodeSqliteAdapter(config.url)
    }
    throw err
  }
}
