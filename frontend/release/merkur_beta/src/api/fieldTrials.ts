import { apiFile, apiRequest } from './client'
import type { Catalog, LookupsPayload } from '@/fieldTrials/types'
import type { FieldTrialAsset } from '@/fieldTrials/assets'

export function getFieldTrialLookups() {
  return apiRequest<LookupsPayload>('/field-trials/lookups')
}

export function getFieldTrialCatalog() {
  return apiRequest<Catalog>('/field-trials/catalog')
}

export function saveFieldTrialCatalog(catalog: Catalog) {
  return apiRequest<Catalog>('/field-trials/catalog', {
    method: 'PUT',
    body: catalog,
  })
}

export function getFieldTrialAssets(ownerKey: string) {
  return apiRequest<{ assets: FieldTrialAsset[] }>(
    `/field-trials/assets?owner_key=${encodeURIComponent(ownerKey)}`,
  )
}

export function uploadFieldTrialAsset(ownerKey: string, file: File) {
  const body = new FormData()
  body.append('owner_key', ownerKey)
  body.append('file', file)
  return apiRequest<{ asset: FieldTrialAsset }>('/field-trials/assets', {
    method: 'POST',
    body,
  })
}

export function deleteFieldTrialAsset(id: string) {
  return apiRequest<{ ok: boolean }>(`/field-trials/assets/${id}`, { method: 'DELETE' })
}

export function downloadFieldTrialAsset(id: string, name: string) {
  return apiFile(`/field-trials/assets/${id}/file`).then((blob) => {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
    URL.revokeObjectURL(url)
  })
}
