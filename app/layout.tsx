import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
})

const metadataBaseUrl = process.env.APP_URL?.trim()

export const metadata: Metadata = {
  title: {
    default: 'QueueLess — Know the queue before you go',
    template: '%s · QueueLess',
  },
  description:
    'Check live public-service queues, estimate waiting times, and plan a calmer visit window with QueueLess.',
  keywords: ['QueueLess', 'public service queue', 'waiting time prediction', 'visit window', 'citizen services'],
  ...(metadataBaseUrl ? { metadataBase: new URL(metadataBaseUrl) } : {}),
  openGraph: {
    title: 'QueueLess — Know the queue before you go',
    description:
      'Choose a service, check the queue, then decide when to go. Prototype data clearly labelled.',
    type: 'website',
    siteName: 'QueueLess',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-light-32x32.png', sizes: '32x32', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark-32x32.png', sizes: '32x32', media: '(prefers-color-scheme: dark)' },
    ],
    apple: [{ url: '/apple-icon.png', sizes: '180x180' }],
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#129d98',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased min-h-dvh flex flex-col">
        {children}
      </body>
    </html>
  )
}
