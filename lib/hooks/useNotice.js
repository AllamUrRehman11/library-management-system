'use client';

// useNotice: runs one action from a screen, and shows the success or error message.
import { useCallback, useState } from 'react';

export function useNotice() {
  const [notice, setNotice] = useState({ ok: '', error: '' });

  /**
   * @param {() => Promise<any>} action  Service call.
   * @param {string|((result:any)=>string)} okText  Message on success.
   * @param {()=>void} [after]           Runs after success (usually a reload).
   */
  const run = useCallback(async (action, okText, after) => {
    setNotice({ ok: '', error: '' });
    try {
      const result = await action();
      setNotice({ ok: typeof okText === 'function' ? okText(result) : okText, error: '' });
      if (after) after(result);
      return result;
    } catch (err) {
      setNotice({ ok: '', error: err.message });
      return undefined;
    }
  }, []);

  return { notice, run, setNotice };
}

/** Shows the success or error message from useNotice. */
export function NoticeBar({ notice }) {
  if (!notice) return null;
  return (
    <>
      {notice.ok && <p className="notice notice-ok">{notice.ok}</p>}
      {notice.error && <p className="error">{notice.error}</p>}
    </>
  );
}
