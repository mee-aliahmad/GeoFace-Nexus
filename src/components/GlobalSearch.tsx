import { useEffect, useRef } from 'react';
import { Search, Users, MapPin, Calendar, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSearchStore } from '@/store/searchStore';

const typeIcons = { employee: Users, site: MapPin, shift: Calendar };
const typeLabels = { employee: 'Employee', site: 'Site', shift: 'Shift' };

export function GlobalSearch() {
  const { isOpen, query, results, search, close } = useSearchStore();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); useSearchStore.getState().open(); } };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => { if (isOpen) setTimeout(() => inputRef.current?.focus(), 100); }, [isOpen]);

  if (!isOpen) return null;

  const grouped = results.reduce<Record<string, typeof results>>((acc, r) => { (acc[r.type] ??= []).push(r); return acc; }, {});

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh]" onClick={close}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-4 border-b border-gray-200">
          <Search className="w-5 h-5 text-gray-400" />
          <input ref={inputRef} value={query} onChange={(e) => search(e.target.value)} placeholder="Search employees, sites, shifts..." className="flex-1 py-4 text-sm outline-none bg-transparent" />
          <button onClick={close} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-4 h-4 text-gray-400" /></button>
        </div>
        {results.length > 0 && (
          <div className="max-h-80 overflow-y-auto py-2">
            {Object.entries(grouped).map(([type, items]) => {
              const Icon = typeIcons[type as keyof typeof typeIcons];
              return (
                <div key={type}>
                  <p className="px-4 py-1.5 text-xs font-semibold text-gray-400 uppercase">{typeLabels[type as keyof typeof typeLabels]}s</p>
                  {items.map((r) => (
                    <button key={r.id} onClick={() => { navigate(r.route); close(); }} className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 text-left transition-colors">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center"><Icon className="w-4 h-4 text-primary" /></div>
                      <div className="flex-1 min-w-0"><p className="text-sm font-medium text-gray-900 truncate">{r.title}</p><p className="text-xs text-gray-500 truncate">{r.subtitle}</p></div>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        )}
        {query && results.length === 0 && <div className="py-8 text-center text-sm text-gray-400">No results found</div>}
        {!query && <div className="py-6 text-center text-sm text-gray-400">Start typing to search...</div>}
        <div className="px-4 py-2 border-t border-gray-100 flex items-center justify-between text-xs text-gray-400">
          <span>Navigate with ↑↓</span><span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
