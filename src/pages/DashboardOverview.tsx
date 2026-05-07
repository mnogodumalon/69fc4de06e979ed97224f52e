import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichBuchungen } from '@/lib/enrich';
import type { EnrichedBuchungen } from '@/types/enriched';
import type { Buchungen } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { IconAlertCircle, IconTool, IconRefresh, IconCheck, IconPlus, IconChevronLeft, IconChevronRight, IconCalendar, IconMapPin, IconPencil, IconTrash, IconClock, IconBuildingCommunity, IconCircleCheck } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { BuchungenDialog } from '@/components/dialogs/BuchungenDialog';
import { BuchungenViewDialog } from '@/components/dialogs/BuchungenViewDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';

const APPGROUP_ID = '69fc4de06e979ed97224f52e';
const REPAIR_ENDPOINT = '/claude/build/repair';

const STATUS_COLORS: Record<string, string> = {
  geplant: 'bg-blue-100 text-blue-700 border-blue-200',
  bestaetigt: 'bg-green-100 text-green-700 border-green-200',
  abgesagt: 'bg-red-100 text-red-700 border-red-200',
  fakturiert: 'bg-violet-100 text-violet-700 border-violet-200',
};

const STATUS_DOT: Record<string, string> = {
  geplant: 'bg-blue-500',
  bestaetigt: 'bg-green-500',
  abgesagt: 'bg-red-500',
  fakturiert: 'bg-violet-500',
};

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const MONTHS = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];

function getMonthDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  // Monday-based week: 0=Mon..6=Sun
  let startDow = firstDay.getDay(); // 0=Sun..6=Sat
  startDow = startDow === 0 ? 6 : startDow - 1;
  const days: (Date | null)[] = [];
  for (let i = 0; i < startDow; i++) days.push(null);
  for (let d = 1; d <= lastDay.getDate(); d++) days.push(new Date(year, month, d));
  return days;
}

export default function DashboardOverview() {
  const {
    veranstaltungsorte, buchungen,
    veranstaltungsorteMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedBuchungen = enrichBuchungen(buchungen, { veranstaltungsorteMap });

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createDefaultDate, setCreateDefaultDate] = useState<string | undefined>(undefined);
  const [editRecord, setEditRecord] = useState<EnrichedBuchungen | null>(null);
  const [viewRecord, setViewRecord] = useState<EnrichedBuchungen | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnrichedBuchungen | null>(null);

  const calendarDays = useMemo(() => getMonthDays(viewYear, viewMonth), [viewYear, viewMonth]);

  const buchungenByDate = useMemo(() => {
    const map = new Map<string, EnrichedBuchungen[]>();
    for (const b of enrichedBuchungen) {
      if (!b.fields.datum) continue;
      const key = b.fields.datum.slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(b);
    }
    return map;
  }, [enrichedBuchungen]);

  const selectedDayBuchungen = useMemo(() => {
    if (!selectedDate) return [];
    return buchungenByDate.get(selectedDate) ?? [];
  }, [selectedDate, buchungenByDate]);

  const stats = useMemo(() => {
    const total = enrichedBuchungen.length;
    const bestaetigt = enrichedBuchungen.filter(b => b.fields.status?.key === 'bestaetigt').length;
    const geplant = enrichedBuchungen.filter(b => b.fields.status?.key === 'geplant').length;
    const orte = veranstaltungsorte.length;
    return { total, bestaetigt, geplant, orte };
  }, [enrichedBuchungen, veranstaltungsorte]);

  const upcomingBuchungen = useMemo(() => {
    const todayStr = today.toISOString().slice(0, 10);
    return enrichedBuchungen
      .filter(b => b.fields.datum && b.fields.datum >= todayStr)
      .sort((a, b) => (a.fields.datum ?? '') < (b.fields.datum ?? '') ? -1 : 1)
      .slice(0, 5);
  }, [enrichedBuchungen, today]);

  function prevMonth() {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
    setSelectedDate(null);
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
    setSelectedDate(null);
  }

  function handleDayClick(date: Date) {
    const key = date.toISOString().slice(0, 10);
    setSelectedDate(prev => prev === key ? null : key);
  }

  function handleNewOnDate(date: Date) {
    setCreateDefaultDate(date.toISOString().slice(0, 10));
    setCreateDialogOpen(true);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await LivingAppsService.deleteBuchungenEntry(deleteTarget.record_id);
    setDeleteTarget(null);
    fetchAll();
  }

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const todayStr = today.toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Buchungen gesamt"
          value={String(stats.total)}
          description="Alle Einträge"
          icon={<IconCalendar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Bestätigt"
          value={String(stats.bestaetigt)}
          description="Bestätigte Buchungen"
          icon={<IconCircleCheck size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Geplant"
          value={String(stats.geplant)}
          description="In Planung"
          icon={<IconClock size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Veranstaltungsorte"
          value={String(stats.orte)}
          description="Verfügbare Orte"
          icon={<IconBuildingCommunity size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Main content: calendar + sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Calendar Hero */}
        <div className="xl:col-span-2 bg-card border border-border rounded-2xl overflow-hidden">
          {/* Calendar header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div className="flex items-center gap-3">
              <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-accent transition-colors">
                <IconChevronLeft size={18} className="shrink-0" />
              </button>
              <h2 className="text-base font-semibold">{MONTHS[viewMonth]} {viewYear}</h2>
              <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-accent transition-colors">
                <IconChevronRight size={18} className="shrink-0" />
              </button>
            </div>
            <Button size="sm" onClick={() => { setCreateDefaultDate(undefined); setCreateDialogOpen(true); }}>
              <IconPlus size={14} className="mr-1 shrink-0" />
              <span className="hidden sm:inline">Buchung</span>
            </Button>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 border-b border-border">
            {WEEKDAYS.map(d => (
              <div key={d} className="text-center text-xs font-medium text-muted-foreground py-2">{d}</div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7">
            {calendarDays.map((day, i) => {
              if (!day) return <div key={`empty-${i}`} className="min-h-[72px] border-b border-r border-border last:border-r-0" />;
              const key = day.toISOString().slice(0, 10);
              const dayBuchungen = buchungenByDate.get(key) ?? [];
              const isToday = key === todayStr;
              const isSelected = key === selectedDate;
              const isCurrentMonth = day.getMonth() === viewMonth;
              return (
                <div
                  key={key}
                  onClick={() => handleDayClick(day)}
                  className={`min-h-[72px] border-b border-r border-border last:border-r-0 p-1.5 cursor-pointer transition-colors
                    ${isSelected ? 'bg-primary/10' : 'hover:bg-accent/50'}
                    ${!isCurrentMonth ? 'opacity-40' : ''}
                  `}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full
                      ${isToday ? 'bg-primary text-primary-foreground' : 'text-foreground'}
                    `}>
                      {day.getDate()}
                    </span>
                    {isSelected && (
                      <button
                        onClick={e => { e.stopPropagation(); handleNewOnDate(day); }}
                        className="p-0.5 rounded hover:bg-primary/20 transition-colors"
                        title="Neue Buchung"
                      >
                        <IconPlus size={12} className="text-primary shrink-0" />
                      </button>
                    )}
                  </div>
                  <div className="space-y-0.5 overflow-hidden">
                    {dayBuchungen.slice(0, 2).map(b => (
                      <div
                        key={b.record_id}
                        onClick={e => { e.stopPropagation(); setViewRecord(b); }}
                        className={`text-[10px] leading-tight px-1 py-0.5 rounded truncate border font-medium cursor-pointer
                          ${STATUS_COLORS[b.fields.status?.key ?? 'geplant'] ?? 'bg-muted text-muted-foreground border-border'}
                        `}
                      >
                        {b.fields.titel ?? 'Buchung'}
                      </div>
                    ))}
                    {dayBuchungen.length > 2 && (
                      <div className="text-[10px] text-muted-foreground px-1">+{dayBuchungen.length - 2} mehr</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-3 px-5 py-3 border-t border-border">
            {LOOKUP_OPTIONS['buchungen']?.status?.map(opt => (
              <div key={opt.key} className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[opt.key] ?? 'bg-muted'}`} />
                <span className="text-xs text-muted-foreground">{opt.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Sidebar: selected day or upcoming */}
        <div className="space-y-4">
          {/* Selected day panel */}
          {selectedDate && (
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                <div>
                  <p className="text-xs text-muted-foreground">Ausgewählt</p>
                  <p className="font-semibold text-sm">{formatDate(selectedDate)}</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => { setCreateDefaultDate(selectedDate); setCreateDialogOpen(true); }}>
                  <IconPlus size={14} className="mr-1 shrink-0" />Neu
                </Button>
              </div>
              {selectedDayBuchungen.length === 0 ? (
                <div className="px-4 py-6 text-center">
                  <IconCalendar size={28} className="text-muted-foreground mx-auto mb-2" stroke={1.5} />
                  <p className="text-sm text-muted-foreground">Keine Buchungen</p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {selectedDayBuchungen.map(b => (
                    <BookingCard
                      key={b.record_id}
                      buchung={b}
                      onView={() => setViewRecord(b)}
                      onEdit={() => setEditRecord(b)}
                      onDelete={() => setDeleteTarget(b)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Upcoming bookings */}
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border">
              <h3 className="font-semibold text-sm">Nächste Buchungen</h3>
            </div>
            {upcomingBuchungen.length === 0 ? (
              <div className="px-4 py-6 text-center">
                <IconCalendar size={28} className="text-muted-foreground mx-auto mb-2" stroke={1.5} />
                <p className="text-sm text-muted-foreground">Keine bevorstehenden Buchungen</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {upcomingBuchungen.map(b => (
                  <BookingCard
                    key={b.record_id}
                    buchung={b}
                    showDate
                    onView={() => setViewRecord(b)}
                    onEdit={() => setEditRecord(b)}
                    onDelete={() => setDeleteTarget(b)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <BuchungenDialog
        open={createDialogOpen}
        onClose={() => { setCreateDialogOpen(false); setCreateDefaultDate(undefined); }}
        onSubmit={async (fields) => {
          const f = { ...fields } as Buchungen['fields'];
          if (createDefaultDate && !f.datum) f.datum = createDefaultDate;
          await LivingAppsService.createBuchungenEntry(f);
          fetchAll();
        }}
        defaultValues={createDefaultDate ? { datum: createDefaultDate } : undefined}
        veranstaltungsorteList={veranstaltungsorte}
        enablePhotoScan={AI_PHOTO_SCAN['Buchungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Buchungen']}
      />

      {editRecord && (
        <BuchungenDialog
          open={!!editRecord}
          onClose={() => setEditRecord(null)}
          onSubmit={async (fields) => {
            await LivingAppsService.updateBuchungenEntry(editRecord.record_id, fields);
            setEditRecord(null);
            fetchAll();
          }}
          defaultValues={{
            ...editRecord.fields,
            veranstaltungsort: editRecord.fields.veranstaltungsort
              ? editRecord.fields.veranstaltungsort
              : undefined,
          }}
          veranstaltungsorteList={veranstaltungsorte}
          enablePhotoScan={AI_PHOTO_SCAN['Buchungen']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Buchungen']}
        />
      )}

      {viewRecord && (
        <BuchungenViewDialog
          open={!!viewRecord}
          onClose={() => setViewRecord(null)}
          record={viewRecord}
          onEdit={() => { setEditRecord(viewRecord); setViewRecord(null); }}
          veranstaltungsorteList={veranstaltungsorte}
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Buchung löschen"
        description={`Möchtest du "${deleteTarget?.fields.titel ?? 'diese Buchung'}" wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function BookingCard({
  buchung,
  showDate = false,
  onView,
  onEdit,
  onDelete,
}: {
  buchung: EnrichedBuchungen;
  showDate?: boolean;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const statusKey = buchung.fields.status?.key ?? 'geplant';
  const statusLabel = buchung.fields.status?.label ?? 'Geplant';

  return (
    <div className="px-4 py-3 hover:bg-accent/30 transition-colors">
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div className="min-w-0 flex-1 cursor-pointer" onClick={onView}>
          <p className="font-medium text-sm truncate">{buchung.fields.titel ?? 'Buchung'}</p>
          {showDate && buchung.fields.datum && (
            <p className="text-xs text-muted-foreground mt-0.5">{formatDate(buchung.fields.datum)}</p>
          )}
          <div className="flex flex-wrap gap-2 mt-1.5 items-center">
            <Badge variant="outline" className={`text-[10px] px-1.5 py-0 border ${STATUS_COLORS[statusKey]}`}>
              {statusLabel}
            </Badge>
            {buchung.veranstaltungsortName && (
              <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                <IconMapPin size={11} className="shrink-0" />
                <span className="truncate max-w-[100px]">{buchung.veranstaltungsortName}</span>
              </span>
            )}
            {buchung.fields.uhrzeit && (
              <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                <IconClock size={11} className="shrink-0" />
                {buchung.fields.uhrzeit.slice(11, 16)}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={onEdit} className="p-1.5 rounded hover:bg-accent transition-colors" title="Bearbeiten">
            <IconPencil size={13} className="text-muted-foreground shrink-0" />
          </button>
          <button onClick={onDelete} className="p-1.5 rounded hover:bg-destructive/10 transition-colors" title="Löschen">
            <IconTrash size={13} className="text-muted-foreground shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Skeleton className="xl:col-span-2 h-96 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
