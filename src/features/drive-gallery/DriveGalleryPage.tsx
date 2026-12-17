import DriveGalleryUpdatePage from '../drive-gallery-update/DriveGalleryUpdatePage';

interface Props {
  standalone?: boolean;
}

export default function DriveGalleryPage({ standalone = false }: Props) {
  return <DriveGalleryUpdatePage standalone={standalone} isPreview={false} />;
}
