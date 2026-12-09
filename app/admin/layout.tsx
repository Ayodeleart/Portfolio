import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Raven Admin',
  manifest: '/admin-manifest.json',
  themeColor: '#000000',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Raven Admin',
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
