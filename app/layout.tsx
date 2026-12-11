import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Secret Santa',
  description: 'Draw names for your family, friends or team — nobody gets themselves.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
