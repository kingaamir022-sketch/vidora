import { useEffect, useState } from 'react';
import { aiAllowed } from '../lib/aiGuard';

/** v1.0.48 item 7: when the Owner Panel kill switch is on, AI panels
 * show this instead of their tools — app-wide, immediately. */
export function useAiKilled(): boolean {
  const [killed, setKilled] = useState(() => !aiAllowed());
  useEffect(() => {
    const onChange = () => setKilled(!aiAllowed());
    window.addEventListener('vexora:ai-guard', onChange);
    window.addEventListener('vexora:flags', onChange);
    return () => { window.removeEventListener('vexora:ai-guard', onChange); window.removeEventListener('vexora:flags', onChange); };
  }, []);
  return killed;
}

export default function AiKillNotice() {
  return (
    <div role="alert" className="m-4 rounded-xl border border-[#5A1F1F] bg-[#2A1414] p-4 text-sm text-[#FFD9D9]">
      <p className="font-semibold">AI features band hain</p>
      <p className="mt-1 text-[#E8B4B4]">
        Owner ne AI kill switch ON kiya hai, is liye AI tools abhi nahi chalenge. Baqi editor bilkul theek chalega.
      </p>
    </div>
  );
}
