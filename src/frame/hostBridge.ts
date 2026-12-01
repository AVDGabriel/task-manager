/**
 * Frame side of the host <-> remote bridge (security-wiki-gate T07/T08).
 *
 * The website shows this app in a sandboxed <iframe> on the app's own origin, so the app cannot
 * read the website's cookies, storage or page. Everything it needs from the website goes through
 * postMessage, checked on both sides:
 *  - props from the website (functions become calls the website answers),
 *  - theme / language / signed-in user (public fields only),
 *  - `/api/...` requests: `fetch` is patched so same-origin `/api/` calls are made by the website
 *    with its own session, only for the paths the website allows this app,
 *  - mfe-bus events the app emits (the website re-emits only the allowed ones),
 *  - content height, so the iframe grows with the app.
 *
 * Keep this file identical in every remote until it moves into @avdgabriel/mfe-bus.
 */

export const BRIDGE_VERSION = 1

/** Websites allowed to embed this app. */
const ALLOWED_HOST_ORIGINS = [
  'https://gabriel-avadani.com',
  'https://www.gabriel-avadani.com',
  'https://uat.gabriel-avadani.com',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]

type Props = Record<string, unknown>

interface BusLike {
  emit: (event: string, payload?: unknown) => void
  setState: (key: string, value: unknown) => void
}

interface InitMessage {
  type: 'init'
  props: Props
  fns: string[]
  state: Record<string, unknown>
  storage?: Record<string, string>
}

type HostMessage =
  | InitMessage
  | { type: 'props'; props: Props; fns: string[] }
  | { type: 'state'; state: Record<string, unknown> }
  | { type: 'call:result'; id: number; ok: boolean; value?: unknown; error?: string; reason?: string }
  | { type: 'api:result'; id: number; ok: boolean; status?: number; contentType?: string; body?: string; error?: string }

export interface ConnectOptions {
  /** Called with the website's props every time they change. */
  onProps: (props: Props) => void
  /** The app's mfe-bus (getMFEBus()). */
  bus?: BusLike
}

const SEED_MARKER = '__host_storage_seeded__'

export function isFramed(): boolean {
  try {
    return window.parent !== window
  } catch {
    return true
  }
}

export function connectToHost({ onProps, bus }: ConnectOptions): void {
  if (!isFramed()) return

  let hostOrigin: string | null = null
  let nextId = 1
  const pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>()

  const post = (msg: Record<string, unknown>) => {
    if (!hostOrigin) return
    window.parent.postMessage({ source: 'gav-frame', v: BRIDGE_VERSION, ...msg }, hostOrigin)
  }

  const request = <T>(msg: Record<string, unknown>): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const id = nextId++
      pending.set(id, { resolve, reject })
      post({ ...msg, id })
    })

  const buildProps = (raw: Props, fns: string[]): Props => {
    const props: Props = { ...raw }
    for (const name of fns) {
      props[name] = (...args: unknown[]) => request({ type: 'call', name, args: toPlain(args) })
    }
    return props
  }

  const applyState = (state: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(state)) {
      if (key === 'theme' && (value === 'light' || value === 'dark')) {
        const root = document.documentElement
        root.classList.toggle('dark', value === 'dark')
        root.classList.toggle('light', value === 'light')
        root.style.colorScheme = value
        bus?.setState('theme', value)
        bus?.emit('theme:changed', { theme: value })
      } else if (key === 'i18n:locale' && typeof value === 'string') {
        try {
          localStorage.setItem('avd.i18n.locale', value)
        } catch {
          /* storage blocked */
        }
        document.documentElement.lang = value
        window.dispatchEvent(new CustomEvent('avd:i18n-locale', { detail: value }))
        bus?.setState('i18n:locale', value)
      } else {
        bus?.setState(key, value)
      }
    }
  }

  const seedStorage = (storage: Record<string, string> | undefined) => {
    if (!storage) return
    try {
      if (localStorage.getItem(SEED_MARKER)) return
      for (const [k, v] of Object.entries(storage)) {
        if (localStorage.getItem(k) === null) localStorage.setItem(k, v)
      }
      localStorage.setItem(SEED_MARKER, new Date().toISOString())
    } catch {
      /* storage blocked */
    }
  }

  // mfe-bus events go up; the website decides which ones count.
  if (bus) {
    const original = bus.emit.bind(bus)
    bus.emit = (event: string, payload?: unknown) => {
      original(event, payload)
      if (event === 'theme:changed') return
      post({ type: 'bus', event, payload: toPlain(payload) })
    }
  }

  // Same-origin /api/ calls are made by the website.
  const realFetch = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? String(input) : input.url, location.href)
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return realFetch(input, init)
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
    let body: string | undefined
    if (init?.body != null) {
      if (typeof init.body !== 'string') throw new TypeError('Only text bodies can be sent through the website.')
      body = init.body
    }
    const res = await request<{ status: number; contentType?: string; body?: string }>({
      type: 'api',
      path: url.pathname + url.search,
      method,
      body,
      contentType: new Headers(init?.headers).get('content-type') ?? undefined,
    })
    return new Response(res.status === 204 ? null : (res.body ?? ''), {
      status: res.status,
      headers: res.contentType ? { 'content-type': res.contentType } : {},
    })
  }

  window.addEventListener('message', (event: MessageEvent) => {
    if (event.source !== window.parent) return
    if (!ALLOWED_HOST_ORIGINS.includes(event.origin)) return
    if (hostOrigin && event.origin !== hostOrigin) return
    const data = event.data as (HostMessage & { source?: string }) | null
    if (!data || data.source !== 'gav-host') return

    switch (data.type) {
      case 'init':
        hostOrigin = event.origin
        seedStorage(data.storage)
        applyState(data.state)
        onProps(buildProps(data.props, data.fns))
        startResizeReports(post)
        break
      case 'props':
        onProps(buildProps(data.props, data.fns))
        break
      case 'state':
        applyState(data.state)
        break
      case 'call:result':
      case 'api:result': {
        const p = pending.get(data.id)
        if (!p) return
        pending.delete(data.id)
        if (!data.ok) {
          const err = new Error(data.error ?? 'Request refused by the website.') as Error & { reason?: string }
          if (data.type === 'call:result' && typeof data.reason === 'string') err.reason = data.reason
          p.reject(err)
        }
        else p.resolve(data.type === 'call:result' ? data.value : data)
        break
      }
    }
  })

  // The website answers with init. '*' is fine here: the message carries nothing.
  window.parent.postMessage({ source: 'gav-frame', v: BRIDGE_VERSION, type: 'ready' }, '*')
}

function startResizeReports(post: (msg: Record<string, unknown>) => void) {
  let last = 0
  let frame = 0
  const report = () => {
    frame = 0
    const h = Math.ceil(document.documentElement.scrollHeight)
    if (h !== last) {
      last = h
      post({ type: 'resize', height: h })
    }
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(report)
  }
  new ResizeObserver(schedule).observe(document.body)
  schedule()
}

/** Drops functions / DOM objects so a value can be posted. */
function toPlain(value: unknown): unknown {
  try {
    return JSON.parse(JSON.stringify(value ?? null))
  } catch {
    return null
  }
}
