import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useUI } from './UIContext.jsx';

const CompareContext = createContext(null);
const MAX = 3;

const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem('compare') || '[]');
    return Array.isArray(v) ? v.slice(0, MAX) : [];
  } catch {
    return [];
  }
};

// Up to 3 property ids picked for side-by-side comparison (kept in localStorage).
export function CompareProvider({ children }) {
  const { toast } = useUI();
  const [ids, setIds] = useState(read);

  const save = (next) => {
    setIds(next);
    try {
      localStorage.setItem('compare', JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const toggle = useCallback(
    (id) => {
      if (ids.includes(id)) return save(ids.filter((x) => x !== id));
      if (ids.length >= MAX) return toast(`You can compare up to ${MAX} properties`, 'error');
      save([...ids, id]);
      toast('Added to compare');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids, toast]
  );

  const remove = useCallback((id) => save(ids.filter((x) => x !== id)), [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const clear = useCallback(() => save([]), []);

  const value = useMemo(() => ({ ids, toggle, remove, clear, max: MAX }), [ids, toggle, remove, clear]);
  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export const useCompare = () => useContext(CompareContext);
