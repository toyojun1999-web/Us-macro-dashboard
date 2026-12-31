import { useEffect, useState } from 'react';
import { formatJst } from '../../utils/time';

export function Header() {
  const [now, setNow] = useState(() => new Date().toISOString());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date().toISOString()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <header className="sticky top-0 z-10 border-b border-slate-700 bg-slate-900/95 px-4 py-3 backdrop-blur">
      <h1 className="text-lg font-bold text-slate-100">Global Investment Terminal</h1>
      <p className="text-xs text-slate-400">{formatJst(now)}</p>
    </header>
  );
}
