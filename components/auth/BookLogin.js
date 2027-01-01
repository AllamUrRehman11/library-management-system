'use client';

// BookLogin: the login page. A closed book with the title on its cover. "Enter" opens the book and shows the form.
// The form signs in (or registers a new member) through authService. This component never touches storage.
// The book, sparkles and paper flutter come from the design prototype.

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authService, ROLE_HOME } from '@/lib/services/auth-service';
import { accountService } from '@/lib/services/account-service';
import dynamic from 'next/dynamic';

// Loaded on the client only, because the canvas needs the window.
const ShelfBackgroundLazy = dynamic(() => import('@/components/auth/ShelfBackground'), { ssr: false });

// Demo accounts from the seed data (see README). Clicking a chip fills the form.
const DEMO = [
  { label: 'admin', username: 'admin', password: 'admin123' },
  { label: 'librarian', username: 'librarian', password: 'lib123' },
  { label: 'member', username: 'member', password: 'member123' },
  { label: 'acquisitions', username: 'acquisitions', password: 'acq123' },
];

export default function BookLogin() {
  const router = useRouter();
  const bookRef = useRef(null);
  const enterRef = useRef(null);
  const [opened, setOpened] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  // A logged-in user goes straight to their portal.
  useEffect(() => {
    const session = authService.getSession();
    if (session && ROLE_HOME[session.role]) router.replace(ROLE_HOME[session.role]);
  }, [router]);

  // The book tilts with the mouse while it is closed.
  useEffect(() => {
    function onMove(e) {
      const book = bookRef.current;
      if (!book || book.classList.contains('open')) return;
      book.style.setProperty('--ry', `${(e.clientX / window.innerWidth - 0.5) * 50 - 12}deg`);
      book.style.setProperty('--rx', `${(0.5 - e.clientY / window.innerHeight) * 24}deg`);
    }
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  function openBook() {
    const book = bookRef.current;
    book.style.removeProperty('--rx');
    book.style.removeProperty('--ry');
    setOpened(true);
    sparkle(book);
    setTimeout(() => document.getElementById('login-username')?.focus(), 1300);
  }

  function closeBook() {
    setOpened(false);
    setMessage('');
  }

  function fail(text) {
    setMessage(text);
    bookRef.current?.querySelector('.book-page')?.animate(
      [{ translate: '0' }, { translate: '-10px' }, { translate: '10px' }, { translate: '0' }],
      { duration: 300 }
    );
  }

  function pickDemo(account) {
    setRegistering(false);
    setUsername(account.username);
    setPassword(account.password);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage('');
    if (registering && !fullName.trim()) return fail('Please enter your name.');
    if (!username.trim()) return fail('Please enter your username.');
    if (password.length < 6) return fail('Password needs at least 6 characters.');
    if (registering && password !== confirm) return fail('Passwords do not match.');

    setBusy(true);
    setMessage('Checking...');
    try {
      if (registering) {
        await accountService.register({ fullName, username, password });
      }
      const session = await authService.login(username.trim(), password);
      router.push(ROLE_HOME[session.role]);
    } catch (err) {
      fail(err.message || 'Something went wrong. Please try again.');
      setBusy(false);
    }
  }

  function toggleMode() {
    setRegistering((value) => !value);
    setMessage('');
  }

  return (
    <main className="login-scene">
      <ShelfBackgroundLazy />

      <div className="book-stage">
        <div className={`book${opened ? ' open' : ''}`} id="book" ref={bookRef}>
          <form className="book-page" onSubmit={handleSubmit} inert={!opened} noValidate>
            <h2>{registering ? 'Create account' : 'Welcome back'}</h2>

            {registering && (
              <input placeholder="Full name" aria-label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            )}
            <input
              id="login-username"
              placeholder="Username"
              aria-label="Username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              aria-label="Password"
              autoComplete={registering ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {registering && (
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Confirm password"
                aria-label="Confirm password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            )}

            <label className="small-label">
              <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} /> Show password
            </label>

            <button className="btn btn-book" type="submit" disabled={busy}>
              {registering ? 'Register' : 'Sign in'}
            </button>
            <button type="button" className="link" onClick={toggleMode}>
              {registering ? 'Already a member? Sign in' : 'New member? Register'}
            </button>

            {!registering && (
              <div className="chips">
                <span>Demo:</span>
                {DEMO.map((account) => (
                  <button key={account.label} type="button" onClick={() => pickDemo(account)}>
                    {account.label}
                  </button>
                ))}
              </div>
            )}

            <p className="msg" role="status">{message}</p>
            <button type="button" className="link" onClick={closeBook}>Close the book</button>
          </form>

          <div className="book-leaf leaf-1" />
          <div className="book-leaf leaf-2" />
          <div className="book-leaf leaf-3" />
          <div className="book-cover">
            <div className="book-face book-front">
              <h1>The Modern Archive</h1>
              <p>Open a book, open a world.</p>
            </div>
            <div className="book-face book-inside" />
          </div>
        </div>
      </div>

      <button ref={enterRef} type="button" className="book-enter" hidden={opened} onClick={openBook}>
        Enter
      </button>
    </main>
  );
}

/** Sparkles and paper flakes that burst from the book when it opens. Skipped for reduced motion. */
function sparkle(book) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = book.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  for (let i = 0; i < 3; i++) {
    spawn('wave', x, y, [{ transform: 'scale(0)', opacity: 1 }, { transform: 'scale(11)', opacity: 0 }], { duration: 1400, delay: i * 220 });
  }
  for (let i = 0; i < 36; i++) {
    const frames = [0, 1, 2, 3, 4].map((k) => {
      const a = i * 0.7 + k * 1.2;
      const d = k * 150;
      return {
        transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d * 0.7 - k * 30}px) rotate3d(1,1,0.4,${k * 130}deg)`,
        opacity: k === 4 ? 0 : 1,
      };
    });
    spawn('paper-flake', x, y, frames, { duration: 2000, delay: i * 30 });
  }
}

function spawn(className, x, y, frames, options) {
  const el = document.createElement('div');
  el.className = className;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.append(el);
  el.animate(frames, { fill: 'both', ...options }).onfinish = () => el.remove();
}
