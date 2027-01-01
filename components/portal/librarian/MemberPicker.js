'use client';

// Member dropdown used on the desk screens. Lists only member accounts.
import { accountService } from '@/lib/services/account-service';
import { useLoader } from '@/lib/hooks/useLoader';

export default function MemberPicker({ actor, value, onChange, label = 'Member' }) {
  const members = useLoader(() => accountService.listMembers(actor));
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      <option value="">Choose a member</option>
      {members.data?.map((m) => (
        <option key={m.id} value={m.id}>
          {m.fullName} ({m.username})
        </option>
      ))}
    </select>
  );
}
