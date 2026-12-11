import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Secret Santa',
  description: 'Draw names for your family, friends or team — nobody gets themselves.',
  applicationName: 'Secret Santa',
  // The <link rel="manifest"> is rendered explicitly in <head> below: with a
  // force-dynamic page, Next emits metadata tags into the streamed body, where
  // Chrome ignores the manifest entirely.
  formatDetection: { telephone: false },
  // iOS: full-screen launch from the home screen, with its own status bar.
  appleWebApp: {
    capable: true,
    title: 'Santa',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport: Viewport = {
  themeColor: '#06131c',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
      </head>
      <body>{children}</body>
    </html>
  );
}
