export type LocalAsset = {
  id: string
  ownerKey: string
  name: string
  type: string
  size: number
  uploadedAt: string
  blob: Blob
}

const DB_NAME = 'merkurflow.fieldTrials.assets.v1'
const STORE = 'files'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' })
        store.createIndex('ownerKey', 'ownerKey', { unique: false })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Asset storage could not be opened.'))
  })
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Asset storage request failed.'))
  })
}

export function partnerAssetKey(market: string, name: string): string {
  return `partner:${market.trim().toLowerCase()}:${name.trim().toLowerCase()}`
}

export function venueAssetKey(venueId: string): string {
  return `venue:${venueId}`
}

export function marketAssetKey(market: string): string {
  return `market:${market.trim().toLowerCase()}`
}

export async function listLocalAssets(ownerKey: string): Promise<LocalAsset[]> {
  const db = await openDb()
  try {
    const tx = db.transaction(STORE, 'readonly')
    const index = tx.objectStore(STORE).index('ownerKey')
    const rows = await requestToPromise(index.getAll(ownerKey))
    return (rows as LocalAsset[]).sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
  } finally {
    db.close()
  }
}

export async function addLocalAssets(ownerKey: string, files: File[]): Promise<LocalAsset[]> {
  if (!files.length) return listLocalAssets(ownerKey)
  const db = await openDb()
  try {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const uploadedAt = new Date().toISOString()
    for (const file of files) {
      store.put({
        id: `${ownerKey}:${uploadedAt}:${file.name}:${Math.random().toString(36).slice(2, 8)}`,
        ownerKey,
        name: file.name,
        type: file.type,
        size: file.size,
        uploadedAt,
        blob: file,
      } satisfies LocalAsset)
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('Assets could not be saved.'))
    })
  } finally {
    db.close()
  }
  return listLocalAssets(ownerKey)
}

export async function removeLocalAsset(id: string): Promise<void> {
  const db = await openDb()
  try {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('The asset could not be removed.'))
    })
  } finally {
    db.close()
  }
}

export function downloadLocalAsset(asset: LocalAsset): void {
  const url = URL.createObjectURL(asset.blob)
  const link = document.createElement('a')
  link.href = url
  link.download = asset.name
  link.click()
  URL.revokeObjectURL(url)
}

export function formatAssetSize(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}
