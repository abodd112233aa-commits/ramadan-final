import { randomBytes } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** وسيط صغير بين شاشة العرض وجوال المقدّم: أحداث SSE للاستقبال وPOST للإرسال. */
function hostRemote() {
  // مفتاح لكل دور: اللاعب يضغط جرس فريقه ويرسل تقديره فقط
  const newKey = () => randomBytes(4).toString('hex')
  const keys = { host: newKey(), ahli: newKey(), nassr: newKey() }
  const clients: Record<string, Set<any>> = { tv: new Set(), host: new Set(), ahli: new Set(), nassr: new Set() }
  const last: Record<string, string> = {}
  const push = (role: string, data: unknown) => {
    const text = JSON.stringify(data)
    if (role !== 'tv') {
      if (last[role] === text) return
      last[role] = text
    }
    for (const c of clients[role]) c.write(`data: ${text}\n\n`)
  }

  const handler = (req: any, res: any, next: () => void) => {
    const url = new URL(req.url, 'http://local')
    if (!url.pathname.startsWith('/api/')) return next()
    const end = (code: number, body = '') => {
      res.statusCode = code
      res.end(body)
    }

    if (url.pathname === '/api/info') {
      // المفتاح يُعطى للجهاز المشغّل فقط
      if (!/^(::1|(::ffff:)?127\.)/.test(req.socket.remoteAddress ?? '')) return end(403)
      const ips = Object.entries(networkInterfaces())
        .filter(([name]) => !/vethernet|virtual|vmware|wsl|docker|loopback/i.test(name))
        .flatMap(([, list]) => list ?? [])
        .filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
        .map((a) => a.address)
      res.setHeader('Content-Type', 'application/json')
      return end(200, JSON.stringify({ keys, ips, port: req.socket.localPort }))
    }

    const given = url.searchParams.get('key')
    const owner = Object.entries(keys).find(([, k]) => k === given)?.[0]
    if (!owner) return end(403)

    if (url.pathname === '/api/events') {
      const role = owner === 'host' && url.searchParams.get('role') === 'tv' ? 'tv' : owner
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
      res.write(last[role] ? `data: ${last[role]}\n\n` : ':ok\n\n')
      clients[role].add(res)
      req.on('close', () => clients[role].delete(res))
      return
    }

    if (req.method !== 'POST') return end(405)
    if (url.pathname === '/api/buzz' && owner !== 'host') {
      push('tv', { type: 'buzz', team: owner })
      return end(204)
    }
    if (owner !== 'host' && url.pathname !== '/api/guess') return end(403)
    let body = ''
    req.on('data', (c: any) => {
      body += c
      if (body.length > 20000) req.destroy()
    })
    req.on('end', () => {
      let data: any
      try {
        data = JSON.parse(body)
      } catch {
        return end(400)
      }
      if (owner !== 'host') push('tv', { type: 'guess', team: owner, value: String(data?.value ?? ''), player: true })
      else if (url.pathname === '/api/state') {
        push('host', data.host)
        for (const team of ['ahli', 'nassr']) push(team, { team, ...data.player })
      } else push('tv', data)
      end(204)
    })
  }

  const attach = (server: any) => void server.middlewares.use(handler)
  return { name: 'host-remote', configureServer: attach, configurePreviewServer: attach }
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), hostRemote()],
  server: { host: true },
  preview: { host: true },
})
