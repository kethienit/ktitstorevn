import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CACHE_TTL_MS,
  DriveApiError,
  fetchDriveFolderContents,
  getFolderCacheKey,
  isRootFolderAllowed,
  mapDriveHttpError,
} from './driveApi';
import {
  buildLightboxImageUrl,
  buildOriginalDownloadUrl,
  buildShareableAlbumUrl,
  buildThumbUrl,
  buildVideoPreviewUrl,
  formatVideoDuration,
  parseDriveFolderInput,
} from './driveUrl';
import {
  formatFavoriteFilenames,
  getFavoritesStorageKey,
  loadFavorites,
  saveFavorites,
  toggleFavoriteId,
} from './favorites';
import { naturalCompare, sortByNaturalName } from './naturalSort';

// Mock nhẹ sessionStorage / localStorage khi chạy trong Vitest Node environment
function createMemoryStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(k: string) {
      return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null;
    },
    setItem(k: string, v: string) {
      store[k] = String(v);
    },
    removeItem(k: string) {
      delete store[k];
    },
    key(i: number) {
      return Object.keys(store)[i] ?? null;
    },
  };
}

describe('Drive Photo Gallery Core', () => {
  beforeEach(() => {
    const win = {
      localStorage: createMemoryStorage(),
      sessionStorage: createMemoryStorage(),
    };
    vi.stubGlobal('window', win);
  });

  it('parses Google Drive folder IDs and resourcekeys from all URL formats & bare IDs', () => {
    expect(
      parseDriveFolderInput('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz?usp=sharing'),
    ).toEqual({ folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz' });

    expect(
      parseDriveFolderInput(
        'https://drive.google.com/drive/u/0/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz?resourcekey=0-secretKey123',
      ),
    ).toEqual({ folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz', resourceKey: '0-secretKey123' });

    expect(
      parseDriveFolderInput('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWxYz'),
    ).toEqual({ folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz' });

    expect(parseDriveFolderInput('1AbCdEfGhIjKlMnOpQrStUvWxYz')).toEqual({
      folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz',
    });

    expect(parseDriveFolderInput('')).toBeNull();
    expect(parseDriveFolderInput('short')).toBeNull();
    expect(parseDriveFolderInput('https://example.com/folders/12345')).toBeNull();
  });

  it('builds lh3 thumbnail/lightbox URLs, video preview, download and shareable album URLs', () => {
    expect(buildThumbUrl('file123', 600)).toBe('https://lh3.googleusercontent.com/d/file123=w600');
    expect(buildLightboxImageUrl('file123', 2000)).toBe(
      'https://lh3.googleusercontent.com/d/file123=w2000',
    );
    expect(buildVideoPreviewUrl('vid456')).toBe('https://drive.google.com/file/d/vid456/preview');
    expect(buildOriginalDownloadUrl('file123')).toBe(
      'https://drive.google.com/uc?export=download&id=file123',
    );

    const share = buildShareableAlbumUrl('https://ktitstore.vn', 'folderABC12345678901234', 'Ảnh Cưới');
    expect(share).toContain('/drive-gallery?id=folderABC12345678901234');
    expect(share).toContain('clean=1');
    expect(share).toContain('title=');

    expect(formatVideoDuration(85_000)).toBe('01:25');
    expect(formatVideoDuration(3_725_000)).toBe('1:02:05');
    expect(formatVideoDuration(undefined)).toBe('');
  });

  it('sorts filenames and folders in natural numeric order (IMG_2 before IMG_10)', () => {
    expect(naturalCompare('IMG_2.jpg', 'IMG_10.jpg')).toBeLessThan(0);
    const sorted = sortByNaturalName([
      { name: 'IMG_10.jpg' },
      { name: 'IMG_2.jpg' },
      { name: 'Anh 10.jpg' },
      { name: 'Anh 2.jpg' },
      { name: 'IMG_1.jpg' },
    ]);
    expect(sorted.map((x) => x.name)).toEqual([
      'Anh 2.jpg',
      'Anh 10.jpg',
      'IMG_1.jpg',
      'IMG_2.jpg',
      'IMG_10.jpg',
    ]);
  });

  it('manages favorites in localStorage and exports newline-separated filenames', () => {
    const rootId = '1AbCdEfGhIjKlMnOpQrStUvWxYz';
    let favs = toggleFavoriteId([], 'f2');
    favs = toggleFavoriteId(favs, 'f1');
    saveFavorites(rootId, favs);

    expect(window.localStorage.getItem(getFavoritesStorageKey(rootId))).toBeTruthy();
    expect(loadFavorites(rootId)).toEqual(['f2', 'f1']);

    const toggledOff = toggleFavoriteId(favs, 'f2');
    expect(toggledOff).toEqual(['f1']);

    const sampleMedia = [
      { id: 'f1', name: 'IMG_001.jpg', mimeType: 'image/jpeg', kind: 'image' as const },
      { id: 'f2', name: 'IMG_002.jpg', mimeType: 'image/jpeg', kind: 'image' as const },
      { id: 'f3', name: 'CLIP_01.mp4', mimeType: 'video/mp4', kind: 'video' as const },
    ];
    expect(formatFavoriteFilenames(sampleMedia, new Set(['f3', 'f1']), true)).toBe(
      'IMG_001.jpg\nCLIP_01.mp4',
    );
    expect(formatFavoriteFilenames(sampleMedia, new Set(['f3', 'f1']), false)).toBe(
      'IMG_001\nCLIP_01',
    );
  });

  it('maps HTTP errors (403/404/429) and checks drive_allowed_folders properly', () => {
    expect(mapDriveHttpError(403).code).toBe('FORBIDDEN');
    expect(mapDriveHttpError(404).code).toBe('NOT_FOUND');
    expect(mapDriveHttpError(429).code).toBe('RATE_LIMIT');

    expect(isRootFolderAllowed('anyFolder123456789012', [])).toBe(true);
    expect(isRootFolderAllowed('allowed123456789012', ['allowed123456789012'])).toBe(true);
    expect(isRootFolderAllowed('other12345678901234', ['allowed123456789012'])).toBe(false);
  });

  it('aggregates paginated Drive API calls, applies natural sort, and respects sessionStorage cache TTL', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/files/folderRoot123456789012?')) {
        return new Response(JSON.stringify({ id: 'folderRoot123456789012', name: 'Ảnh Cưới 2026' }), {
          status: 200,
        });
      }
      if (!url.includes('pageToken=')) {
        return new Response(
          JSON.stringify({
            nextPageToken: 'page_2',
            files: [
              { id: 'sub2', name: '02. Tiệc tối', mimeType: 'application/vnd.google-apps.folder' },
              {
                id: 'img10',
                name: 'IMG_10.jpg',
                mimeType: 'image/jpeg',
                imageMediaMetadata: { width: 1200, height: 1800 },
              },
              { id: 'doc1', name: 'ignore.pdf', mimeType: 'application/pdf' },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          files: [
            { id: 'sub1', name: '01. Lễ gia tiên', mimeType: 'application/vnd.google-apps.folder' },
            {
              id: 'img2',
              name: 'IMG_2.jpg',
              mimeType: 'image/jpeg',
              imageMediaMetadata: { width: 1800, height: 1200 },
            },
            {
              id: 'vid1',
              name: 'VID_1.mp4',
              mimeType: 'video/mp4',
              videoMediaMetadata: { width: 1920, height: 1080, durationMillis: '65000' },
            },
          ],
        }),
        { status: 200 },
      );
    });

    const data = await fetchDriveFolderContents({
      folderId: 'folderRoot123456789012',
      apiKey: 'AIzaTestKey123',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(data.folderName).toBe('Ảnh Cưới 2026');
    expect(data.folders.map((f) => f.name)).toEqual(['01. Lễ gia tiên', '02. Tiệc tối']);
    expect(data.media.map((m) => `${m.kind}:${m.name}`)).toEqual([
      'image:IMG_2.jpg',
      'image:IMG_10.jpg',
      'video:VID_1.mp4',
    ]);
    expect(data.media[2].durationMillis).toBe(65_000);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Lần 2 gọi ngay -> ăn cache sessionStorage, không gọi network
    const cached = await fetchDriveFolderContents({
      folderId: 'folderRoot123456789012',
      apiKey: 'AIzaTestKey123',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(cached.media).toHaveLength(3);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Hết hạn cache -> gọi lại network
    const key = getFolderCacheKey('folderRoot123456789012');
    const rawCache = JSON.parse(window.sessionStorage.getItem(key)!);
    rawCache.fetchedAt = Date.now() - CACHE_TTL_MS - 1000;
    window.sessionStorage.setItem(key, JSON.stringify(rawCache));

    await fetchDriveFolderContents({
      folderId: 'folderRoot123456789012',
      apiKey: 'AIzaTestKey123',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(fetchMock).toHaveBeenCalledTimes(6);

    // Thiếu API key báo NO_API_KEY
    await expect(
      fetchDriveFolderContents({
        folderId: 'folderRoot123456789012',
        apiKey: '',
        fetchImpl: fetchMock as unknown as typeof fetch,
      }),
    ).rejects.toBeInstanceOf(DriveApiError);
  });
});
