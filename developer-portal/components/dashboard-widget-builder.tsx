"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import {
  createDashboardWidget,
  deleteDashboardWidget,
  listCustomFields,
  saveDashboardLayout,
  type CustomField,
  type CustomObject,
  type DashboardWidget,
} from "@/lib/api";

type Props = {
  objects: CustomObject[];
  widgets: DashboardWidget[];
  onWidgetsChange: (widgets: DashboardWidget[]) => void;
};

function messageOf(reason: unknown) {
  return reason instanceof Error ? reason.message : "Não foi possível salvar os widgets.";
}

function normalize(widgets: DashboardWidget[]) {
  return [...widgets]
    .sort((left, right) => left.positionOrder - right.positionOrder)
    .map((widget, positionOrder) => ({ ...widget, positionOrder }));
}

export default function DashboardWidgetBuilder({ objects, widgets, onWidgetsChange }: Props) {
  const customObjects = useMemo(
    () => objects.filter((object) => object.active && object.name !== "contacts" && object.name !== "opportunities"),
    [objects]
  );
  const [objectName, setObjectName] = useState(customObjects[0]?.name ?? "");
  const [fields, setFields] = useState<CustomField[]>([]);
  const [fieldKey, setFieldKey] = useState("");
  const [aggregation, setAggregation] = useState<"count" | "sum" | "group">("count");
  const [chartType, setChartType] = useState<"kpi" | "bar" | "line" | "area" | "pie">("bar");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedObject = customObjects.find((object) => object.name === objectName);
  const selectedField = fields.find((field) => field.fieldKey === fieldKey);

  useEffect(() => {
    let active = true;
    const object = customObjects.find((item) => item.name === objectName);
    if (!object) {
      setFields([]);
      setFieldKey("");
      return () => {
        active = false;
      };
    }
    listCustomFields(object.id)
      .then((result) => {
        if (active) setFields(result);
      })
      .catch((reason: unknown) => {
        if (active) setError(messageOf(reason));
      });
    return () => {
      active = false;
    };
  }, [customObjects, objectName]);

  function moveWidget(index: number, offset: number) {
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= widgets.length) return;
    const reordered = normalize(widgets);
    [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
    onWidgetsChange(reordered.map((widget, positionOrder) => ({ ...widget, positionOrder })));
  }

  async function saveOrder() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await saveDashboardLayout(normalize(widgets));
      onWidgetsChange(normalize(saved.widgets));
      setNotice("Layout do Dashboard salvo.");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  async function addWidget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedObject) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await saveDashboardLayout(normalize(widgets));
      const created = await createDashboardWidget({
        widgetType: "custom_object_metric",
        title: title.trim() || `Total ${selectedObject.pluralLabel}`,
        metricSource: "custom_objects",
        chartType,
        colSpan: chartType === "kpi" ? 1 : 2,
        visible: true,
        metricKey: null,
        objectName: selectedObject.name,
        fieldKey: aggregation === "count" ? null : fieldKey || null,
        aggregation,
      });
      onWidgetsChange(normalize(created.widgets));
      setTitle("");
      setNotice("Widget adicionado ao Dashboard.");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  async function removeWidget(widgetId: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await deleteDashboardWidget(widgetId);
      onWidgetsChange(normalize(updated.widgets));
      setNotice("Widget removido do Dashboard.");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-[var(--grid)] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[14px] font-semibold">Widgets do Dashboard</h2>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">Adicione métricas dos objetos personalizados e organize sua posição.</p>
        </div>
        <button type="button" disabled={busy} onClick={() => void saveOrder()} className="flex items-center gap-1.5 rounded-md bg-[var(--brand)] px-3 py-2 text-[11px] font-medium text-white disabled:opacity-50">
          <Save size={12} /> Salvar ordem
        </button>
      </div>

      {(error || notice) && (
        <p role={error ? "alert" : "status"} className={`mt-3 rounded-md px-3 py-2 text-[11px] ${error ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}>
          {error || notice}
        </p>
      )}

      <div className="mt-4 space-y-1">
        {normalize(widgets).map((widget, index) => (
          <div key={widget.id} className="flex items-center gap-2 rounded-md border border-[var(--grid)] px-3 py-2 text-[11px]">
            <span className="flex-1 truncate font-medium">{widget.title}<span className="ml-2 font-normal text-[var(--text-muted)]">{widget.metricSource === "custom_objects" ? widget.objectName : widget.metricKey}</span></span>
            <button type="button" disabled={busy || index === 0} onClick={() => moveWidget(index, -1)} title="Mover para cima" className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--sidebar-hover)] disabled:opacity-30"><ArrowUp size={12} /></button>
            <button type="button" disabled={busy || index === widgets.length - 1} onClick={() => moveWidget(index, 1)} title="Mover para baixo" className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--sidebar-hover)] disabled:opacity-30"><ArrowDown size={12} /></button>
            <button type="button" disabled={busy} onClick={() => void removeWidget(widget.id)} title="Remover widget" className="rounded p-1 text-red-600 hover:bg-red-50 disabled:opacity-30"><Trash2 size={12} /></button>
          </div>
        ))}
        {widgets.length === 0 && <p className="rounded-md border border-dashed border-[var(--grid)] px-3 py-5 text-center text-[11px] text-[var(--text-muted)]">Nenhum widget configurado.</p>}
      </div>

      <form onSubmit={addWidget} className="mt-4 grid gap-3 rounded-lg border border-[var(--grid)] bg-[var(--page)] p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-[10px] font-medium">
          Objeto
          <select required value={objectName} onChange={(event) => {
            setObjectName(event.target.value);
            setFieldKey("");
            setAggregation("count");
          }} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-2.5 py-2 text-[11px]">
            <option value="">Selecione</option>
            {customObjects.map((object) => <option key={object.id} value={object.name}>{object.pluralLabel}</option>)}
          </select>
        </label>
        <label className="text-[10px] font-medium">
          Campo
          <select value={fieldKey} onChange={(event) => {
            const nextFieldKey = event.target.value;
            const nextField = fields.find((field) => field.fieldKey === nextFieldKey);
            setFieldKey(nextFieldKey);
            if (aggregation === "sum" && nextField?.fieldType !== "NUMBER" && nextField?.fieldType !== "CURRENCY") {
              setAggregation("count");
            }
          }} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-2.5 py-2 text-[11px]">
            <option value="">Todos os registros</option>
            {fields.map((field) => <option key={field.id} value={field.fieldKey}>{field.label} · {field.fieldType}</option>)}
          </select>
        </label>
        <label className="text-[10px] font-medium">
          Agregação
          <select value={aggregation} onChange={(event) => {
            const nextAggregation = event.target.value as "count" | "sum" | "group";
            setAggregation(nextAggregation);
            if (nextAggregation === "group" && chartType === "kpi") setChartType("pie");
          }} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-2.5 py-2 text-[11px]">
            <option value="count">Contar registros</option>
            {selectedField && (selectedField.fieldType === "NUMBER" || selectedField.fieldType === "CURRENCY") && <option value="sum">Somar campo</option>}
            {selectedField && <option value="group">Agrupar por campo</option>}
          </select>
        </label>
        <label className="text-[10px] font-medium">
          Visualização
          <select value={chartType} onChange={(event) => setChartType(event.target.value as typeof chartType)} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-2.5 py-2 text-[11px]">
            <option value="kpi" disabled={aggregation === "group"}>KPI</option><option value="bar">Barras</option><option value="line">Linhas</option><option value="area">Área</option><option value="pie">Rosca / Pizza</option>
          </select>
        </label>
        <label className="text-[10px] font-medium">
          Título
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder={selectedObject ? `Total ${selectedObject.pluralLabel}` : "Widget"} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-2.5 py-2 text-[11px]" />
        </label>
        <button type="submit" disabled={busy || !selectedObject || (aggregation !== "count" && !fieldKey)} className="flex items-center justify-center gap-1.5 rounded-md bg-[var(--brand)] px-3 py-2 text-[11px] font-medium text-white disabled:opacity-50 sm:col-span-2 lg:col-span-5">
          <Plus size={12} /> {busy ? "Salvando..." : "Adicionar widget ao Dashboard"}
        </button>
      </form>

      {customObjects.length === 0 && <p className="mt-3 text-[10px] text-[var(--text-muted)]">Crie um objeto personalizado para adicionar métricas aqui.</p>}
    </section>
  );
}
