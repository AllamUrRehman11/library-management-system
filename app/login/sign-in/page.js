// The sign-in and register forms now live in the login book. Keep this route so old links still work.
import { redirect } from 'next/navigation';

export default function Page() {
  redirect('/login');
}
