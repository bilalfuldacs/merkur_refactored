import {
  deleteFieldTrialAsset,
  downloadFieldTrialAsset,
  getFieldTrialAssets,
  uploadFieldTrialAsset,
} from '@/api/fieldTrials'

export type FieldTrialAsset = {
  id: string
  ownerKey: string
  name: string
  type: string
  size: number
  uploadedAt: string
}

export type LocalAsset = FieldTrialAsset

export function partnerAssetKey(market: string, name: string): string {
  return `partner:${market.trim().toLowerCase()}:${name.trim().toLowerCase()}`
}

export function venueAssetKey(venueId: string): string {
  return `venue:${venueId}`
}

export function marketAssetKey(market: string): string {
  return `market:${market.trim().toLowerCase()}`
}

export async function listLocalAssets(ownerKey: string): Promise<FieldTrialAsset[]> {
  const payload = await getFieldTrialAssets(ownerKey)
  return Array.isArray(payload.assets) ? payload.assets : []
}

export async function addLocalAssets(ownerKey: string, files: File[]): Promise<FieldTrialAsset[]> {
  for (const file of files) {
    await uploadFieldTrialAsset(ownerKey, file)
  }
  return listLocalAssets(ownerKey)
}

export async function removeLocalAsset(id: string): Promise<void> {
  await deleteFieldTrialAsset(id)
}

export function downloadLocalAsset(asset: FieldTrialAsset): void {
  void downloadFieldTrialAsset(asset.id, asset.name)
}

export function formatAssetSize(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}
