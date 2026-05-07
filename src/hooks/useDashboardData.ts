import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Veranstaltungsorte, Buchungen } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [veranstaltungsorte, setVeranstaltungsorte] = useState<Veranstaltungsorte[]>([]);
  const [buchungen, setBuchungen] = useState<Buchungen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [veranstaltungsorteData, buchungenData] = await Promise.all([
        LivingAppsService.getVeranstaltungsorte(),
        LivingAppsService.getBuchungen(),
      ]);
      setVeranstaltungsorte(veranstaltungsorteData);
      setBuchungen(buchungenData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [veranstaltungsorteData, buchungenData] = await Promise.all([
          LivingAppsService.getVeranstaltungsorte(),
          LivingAppsService.getBuchungen(),
        ]);
        setVeranstaltungsorte(veranstaltungsorteData);
        setBuchungen(buchungenData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const veranstaltungsorteMap = useMemo(() => {
    const m = new Map<string, Veranstaltungsorte>();
    veranstaltungsorte.forEach(r => m.set(r.record_id, r));
    return m;
  }, [veranstaltungsorte]);

  return { veranstaltungsorte, setVeranstaltungsorte, buchungen, setBuchungen, loading, error, fetchAll, veranstaltungsorteMap };
}