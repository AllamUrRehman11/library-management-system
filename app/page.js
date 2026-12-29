// Root URL. Everyone starts at the login page; the login page sends
// an already logged-in user straight to their own portal.
import { redirect } from 'next/navigation';

export default function HomePage() {
  redirect('/login');
}
