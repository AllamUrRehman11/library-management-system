'use client';

// Login page. Shows the form and the demo accounts (demo only).
// It calls authService and never touches storage directly.

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authService, ROLE_HOME } from '@/lib/services/auth-service';
import usersSeed from '@/data/seed/users.json';

export default function LoginPage() {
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
    <main className="page-center">
      <section className="card">
        <h1>Library Login</h1>

        {error && <p className="error" role="alert">{error}</p>}

        <form onSubmit={handleSubmit}>
          <div className="field">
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

          <div className="field">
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

          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <div className="demo-list">
          <p>Demo accounts (for testing only):</p>
          <ul>
            {usersSeed.map((user) => (
              <li key={user.id}>
                <code>{user.username}</code> / <code>{user.password}</code> ({user.fullName})
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
