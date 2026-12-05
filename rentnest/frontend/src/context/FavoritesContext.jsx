import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from './AuthContext.jsx';
import { useUI } from './UIContext.jsx';

const FavoritesContext = createContext(null);

// Saved properties (tenants only). Optimistic toggle with rollback on failure.
export function FavoritesProvider({ children }) {
  const { user } = useAuth();
  const { toast } = useUI();
  const [ids, setIds] = useState([]);
  const isTenant = user?.role === 'tenant';

  useEffect(() => {
    if (!isTenant) {
      setIds([]);
      return;
    }
    api.get('/favorites/ids').then(setIds).catch(() => {});
  }, [isTenant, user?._id]);

  const toggle = useCallback(
    async (propertyId) => {
      const has = ids.includes(propertyId);
      setIds((cur) => (has ? cur.filter((x) => x !== propertyId) : [...cur, propertyId]));
      try {
        if (has) await api.del(`/favorites/${propertyId}`);
        else await api.post(`/favorites/${propertyId}`);
        toast(has ? 'Removed from saved' : 'Saved to your favourites');
      } catch (err) {
        setIds((cur) => (has ? [...cur, propertyId] : cur.filter((x) => x !== propertyId)));
        toast(err.message, 'error');
      }
    },
    [ids, toast]
  );

  const value = useMemo(() => ({ ids, toggle, enabled: isTenant }), [ids, toggle, isTenant]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export const useFavorites = () => useContext(FavoritesContext);
