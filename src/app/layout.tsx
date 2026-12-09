import type { Metadata } from 'next';
import localFont from 'next/font/local';
import 'katex/dist/katex.min.css';
import './globals.css';

const geistSans = localFont({
  src: './fonts/GeistVF.woff',
  variable: '--font-geist-sans',
  weight: '100 900',
});

const geistMono = localFont({
  src: './fonts/GeistMonoVF.woff',
  variable: '--font-geist-mono',
  weight: '100 900',
});

export const metadata: Metadata = {
  title: 'HEALTHCARE COMPANION // Multimodal Brain Digital Twin',
  description:
    'AI-Powered Cancer Care — Multimodal Deep Learning, 3D Brain Modeling & Patient Health Twin for Brain Cancer.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} bg-[#030712] text-slate-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-100`}
      >
        {children}
      </body>
    </html>
  );
}
