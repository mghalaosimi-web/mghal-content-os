import type { Metadata } from 'next';
import { IBM_Plex_Sans_Arabic, Inter } from 'next/font/google';
import './globals.css';

const ibmArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-ibm-arabic',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'M.GH.AL Content Studio — لوحة الإدارة التنفيذية الرسمية',
  description:
    'منظومة إدارة المحتوى المؤسسي والوكلاء الأذكياء والجدولة الحتمية بتوقيت عدن والنشر الموثّق على فيسبوك وإنستغرام وتيك توك.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className={`${ibmArabic.variable} ${inter.variable}`}>
      <body className="min-h-screen bg-[#F4F6F9] text-[#0F172A] antialiased selection:bg-[#1B365D]/15 selection:text-[#0F1C2E]">
        {children}
      </body>
    </html>
  );
}
