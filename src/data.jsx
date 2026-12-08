import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api/index.js';
import { useAuth } from './auth.jsx';

const Ctx = createContext(null);
export const useData = () => useContext(Ctx);
// Inside the app shell the catalog is always loaded.
export const useCatalog = () => useContext(Ctx).data;

// Reference data (programs, areas, indicators, formats, semesters) and the selected semester.
export function DataProvider({ children }) {
  const { user } = useAuth();
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState(null);
  const [semesterId, setSemesterIdState] = useState(() => {
    try { return sessionStorage.getItem('copc-semester'); } catch { return null; }
  });

  const reload = useCallback(() => api.catalog().then((c) => { setCatalog(c); setError(null); }, setError), []);
  useEffect(() => {
    if (user) reload(); else { setCatalog(null); setError(null); }
  }, [user, reload]);

  const setSemesterId = useCallback((id) => {
    setSemesterIdState(id);
    try { sessionStorage.setItem('copc-semester', id); } catch { /* ignore */ }
  }, []);

  const value = useMemo(() => {
    if (!catalog) return null;
    const semester = catalog.semesters.find((s) => s.id === semesterId) || catalog.semesters.find((s) => s.current) || catalog.semesters[0];
    return {
      ...catalog, semester, setSemesterId, reload,
      programName: (id) => catalog.programs.find((p) => p.id === id)?.name || '',
      areasOf: (programId) => catalog.areas.filter((a) => a.programId === programId),
      indicatorsOf: (areaId) => catalog.indicators.filter((i) => i.areaId === areaId),
      formatName: (id) => catalog.formats.find((f) => f.id === id)?.name || '',
    };
  }, [catalog, semesterId, setSemesterId, reload]);

  return <Ctx.Provider value={{ data: value, error, reload }}>{children}</Ctx.Provider>;
}
