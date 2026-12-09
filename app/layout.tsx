import type { Metadata } from 'next';
import '@fontsource/pirata-one';
import './globals.css';

export const metadata: Metadata = {
  title: 'Raven -- 3D Creator',
  description: 'Portfolio of Raven, 3D creator.',
  manifest: '/manifest.json',
  themeColor: '#0C0C0C',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Raven',
  },
  icons: {
    icon: '/raven-192.png',
    apple: '/raven-apple.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Kanit:wght@300;400;500;600;700;800;900&family=Ruslan+Display&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', () => {
                  navigator.serviceWorker.register('/sw.js').catch(() => {});
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
