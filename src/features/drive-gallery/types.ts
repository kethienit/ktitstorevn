export interface DriveFolderItem {
  id: string;
  name: string;
}

export interface DriveMediaItem {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'video';
  width?: number;
  height?: number;
  durationMillis?: number;
}

export interface DriveFolderContents {
  folderId: string;
  folderName: string;
  folders: DriveFolderItem[];
  media: DriveMediaItem[];
  fetchedAt: number;
}

export interface DriveBreadcrumbNode {
  id: string;
  name: string;
}

export type GalleryLayoutMode = 'grid' | 'masonry';
