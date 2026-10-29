import * as MediaLibrary from 'expo-media-library/legacy';
import type { Moment } from '../models';

export type PhotoAccess = 'all' | 'limited' | 'none';
export const photosPermission = () => MediaLibrary.getPermissionsAsync(false, ['photo']);
export const askForPhotos = () => MediaLibrary.requestPermissionsAsync(false, ['photo']);
export function accessScope(permission: MediaLibrary.PermissionResponse): PhotoAccess {
  return permission.accessPrivileges === 'limited' ? 'limited' : permission.granted ? 'all' : 'none';
}

export async function allowedPhotos(): Promise<MediaLibrary.Asset[]> {
  if (accessScope(await photosPermission()) === 'none') return [];
  const assets = new Map<string, MediaLibrary.Asset>();
  let after: string | undefined;
  for (;;) {
    const page = await MediaLibrary.getAssetsAsync({ first: 500, after, mediaType: ['photo'], sortBy: [[MediaLibrary.SortBy.creationTime, false]] });
    // Keep only rendering metadata. Do not retain GPS or copy the entire library.
    for (const asset of page.assets) assets.set(asset.id, {
      id: asset.id, uri: asset.uri, filename: asset.filename, width: asset.width,
      height: asset.height, mediaType: asset.mediaType, duration: asset.duration,
      creationTime: asset.creationTime, modificationTime: asset.modificationTime,
      albumId: asset.albumId,
    });
    if (!page.hasNextPage) break;
    if (!page.endCursor || page.endCursor === after) throw new Error('Your photo library could not finish loading. Please try again.');
    after = page.endCursor;
  }
  return [...assets.values()];
}

export async function resolvePhoto(asset: MediaLibrary.Asset): Promise<Moment> {
  if (accessScope(await photosPermission()) === 'none') throw new Error('Photos access is off. Allow access or add selected photos.');
  const info = await MediaLibrary.getAssetInfoAsync(asset.id, { shouldDownloadFromNetwork: true });
  if (!info.localUri && !info.uri) throw new Error('This photo is not available on your phone yet. Try another spin.');
  return { id: 'library-' + asset.id, uri: info.localUri || info.uri, width: info.width, height: info.height, importedAt: new Date().toISOString() };
}

export async function changeSelectedPhotos() {
  if (accessScope(await photosPermission()) === 'limited') await MediaLibrary.presentPermissionsPickerAsync(['photo']);
}
export const watchPhotoChanges = (refresh: () => void) => MediaLibrary.addListener(refresh);
