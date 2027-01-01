// Root layout: wraps every page in the app.
// Global CSS and the three webfonts used by the design (Playfair Display, Inter, Libre Barcode 39) load here.
import './globals.css';
import Bootstrap from '@/components/system/Bootstrap';

export const metadata = {
  title: 'The Modern Archive | Library Management System',
  description: 'University library management system (frontend only)',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Playfair+Display:wght@500;700&family=Libre+Barcode+39&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {children}
        <Bootstrap />
      </body>
    </html>
  );
}
