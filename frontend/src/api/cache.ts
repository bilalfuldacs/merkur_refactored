type CacheEntry = {
  expires: number
  value: unknown
}

const store = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<unknown>>()
let generation = 0

export function cacheGeneration(): number {
  return generation
}

const MINUTE = 60_000

export function cacheTtlMs(path: string): number {
  if (path.startsWith('/translations')) {
    return 60 * MINUTE
  }
  if (path.includes('/view') || path.endsWith('/lookups') || path === '/tables-catalog' || path === '/reports-catalog') {
    return 5 * MINUTE
  }
  if (path === '/home-dashboard' || path.startsWith('/reports/latest-changes') || path === '/scout/events') {
    return 20_000
  }
  if (path.startsWith('/search')) {
    return 10_000
  }
  return 15_000
}

export function readGetCache<T>(key: string): T | undefined {
  const hit = store.get(key)
  if (!hit) {
    return undefined
  }
  if (hit.expires <= Date.now()) {
    store.delete(key)
    return undefined
  }
  return hit.value as T
}

export function writeGetCache(key: string, value: unknown, ttlMs: number): void {
  store.set(key, { value, expires: Date.now() + ttlMs })
}

export function readInflight<T>(key: string): Promise<T> | undefined {
  return inflight.get(key) as Promise<T> | undefined
}

export function writeInflight<T>(key: string, promise: Promise<T>): Promise<T> {
  inflight.set(key, promise)
  const clear = () => {
    if (inflight.get(key) === promise) {
      inflight.delete(key)
    }
  }
  void promise.then(clear, clear)
  return promise
}

export function clearApiCache(): void {
  generation += 1
  store.clear()
  inflight.clear()
}
