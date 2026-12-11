import type { MetadataRoute } from 'next';

/**
 * Web app manifest — served at /manifest.webmanifest.
 * Tier 1 PWA: installable on Android/desktop and the iOS home screen.
 * No service worker yet, so nothing is cached offline.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Secret Santa',
    short_name: 'Santa',
    description: 'Draw names for your family, friends or team — nobody gets themselves.',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#06131c',
    theme_color: '#06131c',
    lang: 'en',
    categories: ['lifestyle', 'social'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
