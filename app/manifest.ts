import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Ladydee Minimart Stores',
    short_name: 'Ladydee',
    description:
      'Fresh sealed Nigerian groceries, pantry staples, and recipe bundles delivered across Lagos.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f7f9f6',
    theme_color: '#166534',
    icons: [
      {
        src: '/images/icon.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/images/logo.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
