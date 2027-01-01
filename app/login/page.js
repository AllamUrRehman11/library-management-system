'use client';

// Welcome page (the first page of the app). Video 1 plays behind an animated title.
// When the title finishes, the "Log in" button appears. Clicking it opens the sign-in page.

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { authService, ROLE_HOME } from '@/lib/services/auth-service';

const TITLE_LETTERS = 'Welcome to the Library'.split('');

export default function WelcomePage() {
  const router = useRouter();

  // A user who is already logged in goes straight to their portal.
  useEffect(() => {
    const session = authService.getSession();
    if (session && ROLE_HOME[session.role]) {
      router.replace(ROLE_HOME[session.role]);
    }
  }, [router]);

  return (
    <main className="lib-scene lib-welcome">
      {/* Video 1: students walking. Put the file at public/videos/welcome.mp4 */}
      <video className="lib-video" src="/videos/welcome.mp4" autoPlay muted loop playsInline aria-hidden="true" />
      <div className="lib-overlay" aria-hidden="true" />
      <div className="lib-dust" aria-hidden="true">
        {Array.from({ length: 14 }).map((_, index) => (
          <span key={index} style={{ left: `${(index * 37) % 100}%`, animationDelay: `${index * 0.6}s` }} />
        ))}
      </div>

      <section className="lib-content">
        <h1 className="lib-title" aria-label="Welcome to the Library">
          {TITLE_LETTERS.map((letter, index) => (
            <span
              key={index}
              className="lib-letter"
              style={{ animationDelay: `${index * 0.07}s` }}
              aria-hidden="true"
            >
              {letter === ' ' ? '\u00A0' : letter}
            </span>
          ))}
        </h1>

        <p className="lib-subtitle">Books, borrowing and reservations, all in one place.</p>

        <button type="button" className="lib-btn lib-btn-reveal" onClick={() => router.push('/login/sign-in')}>
          Log in
        </button>
      </section>
    </main>
  );
}
