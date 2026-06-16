import type { Metadata } from 'next';
import { Inter, Sora } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

// Шрифты через next/font (self-hosted, без layout shift, хорошо для SEO/скорости)
const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-inter', display: 'swap' });
const sora = Sora({ subsets: ['latin'], variable: '--font-display', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL('https://marketplace.example.com'),
  title: {
    default: 'Servio — маркетплейс услуг',
    template: '%s — Servio',
  },
  description:
    'Покупайте и продавайте услуги: дизайн, разработка, маркетинг и не только. Безопасные сделки, эскроу-оплата, проверенные исполнители.',
  keywords: ['услуги', 'фриланс', 'маркетплейс', 'заказать услугу', 'исполнители'],
  openGraph: {
    type: 'website',
    title: 'Servio — маркетплейс услуг',
    description: 'Безопасные сделки и проверенные исполнители.',
    locale: 'ru_RU',
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${inter.variable} ${sora.variable}`}>
      <body className="font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
