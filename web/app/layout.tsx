import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'TikSwap · 票券交流站',
  description: '找演唱會、球賽與展覽的票券，和刊登人直接聯繫。',
};

export default function Layout({children}: {children: React.ReactNode}) {
  return <html lang="zh-Hant"><body>{children}</body></html>;
}
