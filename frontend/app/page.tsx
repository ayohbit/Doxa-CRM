"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  GripVertical,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Eye,
  EyeOff,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { DragEvent } from "react";
import AddDashboardWidgetModal from "@/components/add-dashboard-widget-modal";
import AuthGuard from "@/components/auth-guard";
import Charts from "@/components/charts";
import {
  createDashboardWidget,
  deleteDashboardWidget,
  getDashboardAdSets,
  getDashboardDailySeries,
  getDashboardFunnel,
  getDashboardKpis,
  getDashboardLayout,
  getDashboardTeam,
  getMe,
  listActiveObjects,
  listObjectRecords,
  saveDashboardLayout,
  type CustomObjectDetail,
  type DashboardWidget,
  type DashboardWidgetDraft,
  type ObjectRecord,
} from "@/lib/api";
import type { DailyPoint, DashboardKpis, FunnelStep, TeamUser, User } from "@/lib/types";

const ranges = [
  { label: "7D", days: 7 },
  { label: "14D", days: 14 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "YTD", days: 365 },
];

function messageOf(reason: unknown) {
  return reason instanceof Error ? reason.message : "Não foi possível concluir a operação.";
}

function orderedWidgets(widgets: DashboardWidget[]) {
  return [...widgets]
    .sort((left, right) => left.positionOrder - right.positionOrder)
    .map((widget, positionOrder) => ({ ...widget, positionOrder }));
}

function reindexWidgets(widgets: DashboardWidget[]) {
  return widgets.map((widget, positionOrder) => ({ ...widget, positionOrder }));
}

async function loadAllObjectRecords(objectName: string) {
  const firstPage = await listObjectRecords(objectName, 0, 100);
  if (firstPage.totalPages < 2) return firstPage.content;
  const remaining = await Promise.all(
    Array.from({ length: firstPage.totalPages - 1 }, (_, index) =>
      listObjectRecords(objectName, index + 1, 100)
    )
  );
  return [...firstPage.content, ...remaining.flatMap((page) => page.content)];
}

export default function DashboardPage() {
  const [periodDays, setPeriodDays] = useState(30);
  const [assignedUserId, setAssignedUserId] = useState<string>("");
  const [adSet, setAdSet] = useState<string>("");
  const [kpis, setKpis] = useState<DashboardKpis | null>(null);
  const [dailySeries, setDailySeries] = useState<DailyPoint[]>([]);
  const [funnel, setFunnel] = useState<FunnelStep[]>([]);
  const [adSets, setAdSets] = useState<string[]>([]);
  const [team, setTeam] = useState<TeamUser[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [widgets, setWidgets] = useState<DashboardWidget[]>([]);
  const [objects, setObjects] = useState<CustomObjectDetail[]>([]);
  const [customRecords, setCustomRecords] = useState<Record<string, ObjectRecord[]>>({});
  const [customRecordErrors, setCustomRecordErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [layoutLoading, setLayoutLoading] = useState(true);
  const [savingLayout, setSavingLayout] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showAddWidget, setShowAddWidget] = useState(false);
  const [draggedWidgetId, setDraggedWidgetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [layoutError, setLayoutError] = useState<string | null>(null);
  const [layoutSuccess, setLayoutSuccess] = useState<string | null>(null);

  const query = useMemo(
    () => ({
      periodDays,
      assignedUserId: assignedUserId || undefined,
      adSet: adSet || undefined,
    }),
    [periodDays, assignedUserId, adSet]
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [kpiData, dailyData, funnelData] = await Promise.all([
        getDashboardKpis(query),
        getDashboardDailySeries(query),
        getDashboardFunnel(query),
      ]);
      setKpis(kpiData);
      setDailySeries(dailyData);
      setFunnel(funnelData);
    } catch (reason) {
      setError(`Não foi possível carregar o dashboard: ${messageOf(reason)}`);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    let active = true;
    async function loadConfiguration() {
      try {
        const layout = await getDashboardLayout();
        if (active) setWidgets(orderedWidgets(layout.widgets));
      } catch (reason) {
        if (active) setLayoutError(`Não foi possível carregar o layout: ${messageOf(reason)}`);
      } finally {
        if (active) setLayoutLoading(false);
      }

      try {
        const availableObjects = await listActiveObjects();
        if (active) setObjects(availableObjects);
      } catch (reason) {
        if (active) setLayoutError(`Não foi possível carregar os objetos: ${messageOf(reason)}`);
      }
    }
    void loadConfiguration();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    async function bootstrap() {
      try {
        const me = await getMe();
        setUser(me);
        const sets = await getDashboardAdSets();
        setAdSets(sets);
        if (me.role === "ADMIN") {
          const members = await getDashboardTeam();
          setTeam(members.filter((member) => member.role === "CLOSER" || member.role === "SDR"));
        }
      } catch (reason) {
        setError(`Não foi possível carregar os filtros: ${messageOf(reason)}`);
      }
    }
    void bootstrap();
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const customObjectNames = useMemo(
    () => [...new Set(widgets
      .filter((widget) => widget.metricSource === "custom_objects" && widget.objectName)
      .map((widget) => widget.objectName as string))],
    [widgets]
  );
  const customObjectNamesKey = customObjectNames.join("|");

  useEffect(() => {
    let active = true;
    const names = customObjectNamesKey ? customObjectNamesKey.split("|") : [];
    if (names.length === 0) {
      setCustomRecords({});
      setCustomRecordErrors({});
      return () => {
        active = false;
      };
    }

    async function loadCustomRecords() {
      const results = await Promise.all(names.map(async (name) => {
        try {
          const records = await loadAllObjectRecords(name);
          return { name, records, error: null };
        } catch (reason) {
          return { name, records: [], error: messageOf(reason) };
        }
      }));
      if (!active) return;
      setCustomRecords(Object.fromEntries(results.map(({ name, records }) => [name, records])));
      setCustomRecordErrors(Object.fromEntries(
        results.filter((result) => result.error).map(({ name, error: recordError }) => [name, recordError as string])
      ));
    }
    void loadCustomRecords();
    return () => {
      active = false;
    };
  }, [customObjectNamesKey]);

  const showTeamFilter = user?.role === "ADMIN";
  const displayWidgets = orderedWidgets(widgets).filter((widget) => editing || widget.visible);

  function clearLayoutFeedback() {
    setLayoutError(null);
    setLayoutSuccess(null);
  }

  function moveWidget(widgetId: string, offset: number) {
    clearLayoutFeedback();
    setWidgets((current) => {
      const ordered = orderedWidgets(current);
      const currentIndex = ordered.findIndex((widget) => widget.id === widgetId);
      const targetIndex = currentIndex + offset;
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= ordered.length) return current;
      const [moved] = ordered.splice(currentIndex, 1);
      ordered.splice(targetIndex, 0, moved);
      return reindexWidgets(ordered);
    });
  }

  function moveWidgetTo(widgetId: string, targetIndex: number) {
    clearLayoutFeedback();
    setWidgets((current) => {
      const ordered = orderedWidgets(current);
      const currentIndex = ordered.findIndex((widget) => widget.id === widgetId);
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= ordered.length || currentIndex === targetIndex) {
        return current;
      }
      const [moved] = ordered.splice(currentIndex, 1);
      ordered.splice(targetIndex, 0, moved);
      return reindexWidgets(ordered);
    });
  }

  function handleDrop(event: DragEvent<HTMLDivElement>, targetIndex: number) {
    event.preventDefault();
    const widgetId = event.dataTransfer.getData("text/plain");
    if (widgetId) moveWidgetTo(widgetId, targetIndex);
    setDraggedWidgetId(null);
  }

  async function saveLayout() {
    setSavingLayout(true);
    setLayoutError(null);
    setLayoutSuccess(null);
    try {
      await saveDashboardLayout(orderedWidgets(widgets));
      const persisted = await getDashboardLayout();
      setWidgets(orderedWidgets(persisted.widgets));
      setEditing(false);
      setLayoutSuccess("Layout salvo no banco.");
    } catch (reason) {
      setLayoutError(`Não foi possível salvar o layout: ${messageOf(reason)}`);
    } finally {
      setSavingLayout(false);
    }
  }

  async function addWidget(widget: DashboardWidgetDraft) {
    setSavingLayout(true);
    clearLayoutFeedback();
    try {
      await saveDashboardLayout(orderedWidgets(widgets));
      const created = await createDashboardWidget(widget);
      setWidgets(orderedWidgets(created.widgets));
      setLayoutSuccess("Widget adicionado e salvo no banco.");
    } catch (reason) {
      throw new Error(`Não foi possível adicionar o widget: ${messageOf(reason)}`);
    } finally {
      setSavingLayout(false);
    }
  }

  function removeWidget(widgetId: string) {
    clearLayoutFeedback();
    setWidgets((current) => orderedWidgets(current.filter((widget) => widget.id !== widgetId)));
  }

  function updateWidget(widgetId: string, updates: Partial<DashboardWidget>) {
    clearLayoutFeedback();
    setWidgets((current) => orderedWidgets(current.map((widget) =>
      widget.id === widgetId ? { ...widget, ...updates } : widget
    )));
  }

  function toggleWidgetVisibility(widgetId: string) {
    clearLayoutFeedback();
    setWidgets((current) => orderedWidgets(current.map((widget) =>
      widget.id === widgetId ? { ...widget, visible: !widget.visible } : widget
    )));
  }

  function toggleEditing() {
    clearLayoutFeedback();
    setEditing((current) => !current);
  }

  return (
    <AuthGuard>
      <div className="mx-auto max-w-[1200px] p-5">
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5">
            {ranges.map((range) => (
              <button
                key={range.label}
                onClick={() => setPeriodDays(range.days)}
                className={`rounded-md border px-3 py-1 text-[12.5px] font-medium ${
                  periodDays === range.days
                    ? "border-[var(--brand)] bg-blue-50 text-[var(--brand)]"
                    : "border-[var(--grid)] bg-white text-[var(--text-secondary)] hover:bg-neutral-50"
                }`}
              >
                {range.label}
              </button>
            ))}
          </div>
          <button onClick={loadDashboard} className="flex items-center gap-1.5 rounded-md border border-[var(--grid)] bg-white px-3 py-1 text-[12.5px] text-[var(--text-secondary)] hover:bg-neutral-50">
            <RefreshCw size={12} /> Refresh
          </button>
        </div>

        <div className="mt-4 flex items-baseline gap-2">
          <h1 className="text-lg font-semibold">Dashboard</h1>
          <span className="text-[12.5px] text-[var(--text-muted)]">KPI overview · dados reais</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {showTeamFilter && (
            <select
              value={assignedUserId}
              onChange={(event) => setAssignedUserId(event.target.value)}
              className="min-w-[200px] rounded-md border border-[var(--grid)] bg-white px-3 py-1.5 text-[13px] text-[var(--text-secondary)]"
            >
              <option value="">All team members</option>
              {team.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.email} ({member.role})
                </option>
              ))}
            </select>
          )}

          <select
            value={adSet}
            onChange={(event) => setAdSet(event.target.value)}
            className="min-w-[200px] rounded-md border border-[var(--grid)] bg-white px-3 py-1.5 text-[13px] text-[var(--text-secondary)]"
          >
            <option value="">All Ad Sets</option>
            {adSets.map((set) => <option key={set} value={set}>{set}</option>)}
          </select>

          <button
            onClick={() => {
              setAssignedUserId("");
              setAdSet("");
            }}
            className="text-[12.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Clear
          </button>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {editing && (
              <>
                <button onClick={() => setShowAddWidget(true)} disabled={savingLayout} className="flex items-center gap-1.5 rounded-md border border-[var(--grid)] bg-white px-3 py-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-neutral-50 disabled:opacity-50">
                  <Plus size={13} /> Adicionar Gráfico / Widget
                </button>
                <button onClick={() => void saveLayout()} disabled={savingLayout || layoutLoading} className="flex items-center gap-1.5 rounded-md bg-[var(--brand)] px-3 py-1.5 text-[12px] font-medium text-white disabled:opacity-50">
                  <Save size={13} /> {savingLayout ? "Salvando..." : "Salvar Layout"}
                </button>
              </>
            )}
            <button onClick={toggleEditing} className="rounded-md border border-[var(--grid)] bg-white px-3 py-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-neutral-50">
              {editing ? "Concluir edição" : "Editar Dashboard"}
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-[13px] text-red-700">
            {error}
          </div>
        )}
        {layoutError && (
          <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-[13px] text-red-700">
            {layoutError}
          </div>
        )}
        {layoutSuccess && (
          <div role="status" className="mt-4 rounded-md border border-green-200 bg-green-50 px-4 py-2 text-[13px] text-green-700">
            {layoutSuccess}
          </div>
        )}

        {loading || layoutLoading || !kpis ? (
          <p className="mt-8 text-center text-[13px] text-[var(--text-muted)]">Carregando dashboard...</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 pb-8 md:grid-cols-2 lg:grid-cols-4">
            {displayWidgets.map((widget, index) => {
                const customObjectName = widget.objectName ?? "";
                const colSpanClass = widget.colSpan === 4
                  ? "md:col-span-2 lg:col-span-4"
                  : widget.colSpan === 2
                    ? "md:col-span-2"
                    : "lg:col-span-1";
                return (
                  <div
                    key={widget.id}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => handleDrop(event, index)}
                    className={`${colSpanClass} ${draggedWidgetId === widget.id ? "opacity-50" : ""}`}
                  >
                    <section className={`h-full rounded-lg border bg-[var(--surface-1)] p-4 shadow-sm ${editing ? "border-dashed border-[var(--brand)]" : "border-[var(--hairline)]"} ${!widget.visible ? "opacity-60" : ""}`}>
                      <div className="mb-3 flex min-h-6 items-center gap-2">
                        {editing && (
                          <button
                            type="button"
                            draggable
                            onDragStart={(event) => {
                              setDraggedWidgetId(widget.id);
                              event.dataTransfer.effectAllowed = "move";
                              event.dataTransfer.setData("text/plain", widget.id);
                            }}
                            onDragEnd={() => setDraggedWidgetId(null)}
                            title="Arraste para reordenar"
                            aria-label={`Arrastar ${widget.title}`}
                            className="cursor-grab touch-none text-[var(--text-muted)] active:cursor-grabbing"
                          >
                            <GripVertical size={16} />
                          </button>
                        )}
                        <h2 className="flex-1 text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">{widget.title}</h2>
                        {editing && (
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => moveWidget(widget.id, -1)} title="Mover para a esquerda" aria-label={`Mover ${widget.title} para a esquerda`} className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--page)]"><ArrowLeft size={13} /></button>
                            <button type="button" onClick={() => moveWidget(widget.id, 1)} title="Mover para a direita" aria-label={`Mover ${widget.title} para a direita`} className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--page)]"><ArrowRight size={13} /></button>
                            <button type="button" onClick={() => moveWidget(widget.id, -1)} title="Mover para cima" aria-label={`Mover ${widget.title} para cima`} className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--page)]"><ArrowUp size={13} /></button>
                            <button type="button" onClick={() => moveWidget(widget.id, 1)} title="Mover para baixo" aria-label={`Mover ${widget.title} para baixo`} className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--page)]"><ArrowDown size={13} /></button>
                            <button type="button" onClick={() => updateWidget(widget.id, { colSpan: widget.colSpan === 1 ? 2 : widget.colSpan === 2 ? 4 : 1 })} title="Alterar largura" className="rounded border border-[var(--grid)] px-1.5 py-0.5 text-[9px] text-[var(--text-secondary)]">
                              {widget.colSpan === 4 ? "Full" : `${widget.colSpan} col`}
                            </button>
                            <button type="button" onClick={() => toggleWidgetVisibility(widget.id)} title={widget.visible ? "Ocultar widget" : "Mostrar widget"} aria-label={widget.visible ? "Ocultar widget" : "Mostrar widget"} className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--page)]">
                              {widget.visible ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                            <button type="button" onClick={() => removeWidget(widget.id)} title="Remover widget" aria-label="Remover widget" className="rounded p-1 text-red-600 hover:bg-red-50"><Trash2 size={13} /></button>
                          </div>
                        )}
                      </div>
                      <Charts
                        widget={widget}
                        kpis={kpis}
                        dailySeries={dailySeries}
                        funnel={funnel}
                        customRecords={customRecords[customObjectName] ?? []}
                        customLoading={widget.metricSource === "custom_objects" && !(customObjectName in customRecords) && !customRecordErrors[customObjectName]}
                        customError={customRecordErrors[customObjectName]}
                      />
                    </section>
                  </div>
                );
              })}
            {displayWidgets.length === 0 && (
              <div className="col-span-full rounded-lg border border-dashed border-[var(--grid)] p-10 text-center text-[12px] text-[var(--text-muted)]">
                Não há widgets no dashboard. Ative a edição para adicionar um gráfico ou KPI.
              </div>
            )}
          </div>
        )}

        <AddDashboardWidgetModal
          open={showAddWidget}
          objects={objects}
          onClose={() => setShowAddWidget(false)}
          onCreate={addWidget}
        />
      </div>
    </AuthGuard>
  );
}
