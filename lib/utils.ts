import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getAppTimeZone(): string {
  const tz = process.env.APP_TIME_ZONE?.trim()
  if (!tz) return 'Asia/Kolkata'
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz })
    return tz
  } catch {
    return 'Asia/Kolkata'
  }
}

export function safeNextPath(value: string | null | undefined, fallback = '/account'): string {
  if (!value || typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback
  }
  if (/[\r\n]/.test(trimmed)) return fallback
  return trimmed
}

export function buildServiceHref(path: string, serviceId?: string | null): string {
  if (!serviceId) return path
  const encoded = encodeURIComponent(serviceId)
  const sep = path.includes('?') ? '&' : '?'
  return `${path}${sep}service=${encoded}`
}
