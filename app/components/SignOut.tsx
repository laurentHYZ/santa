'use client';

import { useRouter } from 'next/navigation';

export function SignOut() {
  const router = useRouter();
  return (
    <button
      className="ghost"
      onClick={async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
