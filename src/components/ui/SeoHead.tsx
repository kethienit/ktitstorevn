import { useEffect } from 'react';
import { SITE_CONFIG } from '../../data/siteConfig';

export function SeoHead({ title, description }: { title?: string; description?: string }) {
  useEffect(() => {
    document.title = title ? `${title} – ${SITE_CONFIG.name}` : `${SITE_CONFIG.name} – ${SITE_CONFIG.tagline}`;
    const desc = description ?? SITE_CONFIG.description;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', desc);
  }, [title, description]);

  return null;
}
