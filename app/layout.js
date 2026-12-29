// Root layout: wraps every page in the app.
// Global CSS is imported here so it applies to all routes.
import './globals.css';

export const metadata = {
  title: 'Library Management System',
  description: 'University library management system (frontend only)',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
