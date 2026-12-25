import fs from 'node:fs'
import path from 'node:path'
import dotenv from 'dotenv'
import type { Client } from '@libsql/client'
import { createQueueLessClient } from '../lib/libsql-adapter'

export function loadScriptEnv(isCloud: boolean): void {
  if (isCloud) {
    const cloudPath = path.join(process.cwd(), '.env.cloud')
    if (fs.existsSync(cloudPath)) {
      dotenv.config({ path: cloudPath, override: true })
    }
  } else {
    const localPath = path.join(process.cwd(), '.env.local')
    const envPath = path.join(process.cwd(), '.env')
    if (fs.existsSync(localPath)) dotenv.config({ path: localPath })
    if (fs.existsSync(envPath)) dotenv.config({ path: envPath })
  }
}

export async function createScriptClient(isCloud: boolean): Promise<Client> {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim()
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim()

  if (isCloud || process.env.NODE_ENV === 'production') {
    if (!tursoUrl || !tursoToken) {
      throw new Error(
        'Cloud/production database scripts require TURSO_DATABASE_URL and TURSO_AUTH_TOKEN (loaded from .env.cloud for :cloud scripts).'
      )
    }
    return createQueueLessClient({ url: tursoUrl, authToken: tursoToken })
  }

  if (tursoUrl) {
    return createQueueLessClient({ url: tursoUrl, authToken: tursoToken || undefined })
  }

  const dbDir = path.join(process.cwd(), 'database')
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true })
  }
  const fileUrl = `file:${path.join(dbDir, 'queueless.sqlite').replace(/\\/g, '/')}`
  return createQueueLessClient({ url: fileUrl })
}
