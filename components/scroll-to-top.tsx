'use client'

import { useLayoutEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

function resetScrollImmediate() {
  const root = document.documentElement
  const scrollingElement = document.scrollingElement ?? root
  const previousBehavior = root.style.scrollBehavior
  root.style.scrollBehavior = 'auto'
  scrollingElement.scrollTop = 0
  root.scrollTop = 0
  document.body.scrollTop = 0
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  for (const el of document.querySelectorAll<HTMLElement>('[data-scroll-container]')) {
    el.scrollTop = 0
  }
  root.style.scrollBehavior = previousBehavior
}

export function ScrollToTop() {
  const pathname = usePathname()
  const prevPathRef = useRef<string | null>(null)

  useLayoutEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }

    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname
      resetScrollImmediate()
    }

    const onPopState = () => {
      const nextPath = window.location.pathname
      if (nextPath !== prevPathRef.current) {
        prevPathRef.current = nextPath
        resetScrollImmediate()
      }
    }

    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('popstate', onPopState)
    }
  }, [pathname])

  return null
}
