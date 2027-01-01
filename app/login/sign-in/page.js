'use client';

// Sign-in page. Video 2 plays behind the form. Demo accounts are not shown here any more;
// they are listed in the README for testing.
// It calls authService and never touches storage directly.

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authService, ROLE_HOME } from '@/lib/services/auth-service';

export default function SignInPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // If someone is already logged in, skip the form and go to their portal.
  useEffect(() => {
    const session = authService.getSession();
    if (session && ROLE_HOME[session.role]) {
      router.replace(ROLE_HOME[session.role]);
    }
  }, [router]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const session = await authService.login(username, password);
      router.push(ROLE_HOME[session.role]);
    } catch (err) {
      // ServiceError messages are written for users. Anything else gets a generic message.
      setError(err.message || 'Something went wrong. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <main className="lib-scene lib-signin">
      {/* Video 2. Put the file at public/videos/signin.mp4 */}
      <video className="lib-video" src="/videos/signin.mp4" autoPlay muted loop playsInline aria-hidden="true" />
      <div className="lib-overlay" aria-hidden="true" />

      <section className="lib-card">
        <h1 className="lib-card-title">Sign in</h1>
        <p className="lib-card-sub">Enter your library account to continue.</p>

        {error && <p className="lib-error" role="alert">{error}</p>}

        <form onSubmit={handleSubmit}>
          <div className="lib-field">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              name="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div className="lib-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button className="lib-btn lib-btn-full" type="submit" disabled={submitting}>
            {submitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <button type="button" className="lib-link" onClick={() => router.push('/login')}>
          ← Back
        </button>
      </section>
    </main>
  );
}
