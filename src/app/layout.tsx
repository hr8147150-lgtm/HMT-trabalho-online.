import './globals.css';

export const metadata = {
  title: 'HMT Trabalho Online',
  description: 'Oportunidades de trabalho remoto verificadas.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt">
      <body>{children}</body>
    </html>
  );
}