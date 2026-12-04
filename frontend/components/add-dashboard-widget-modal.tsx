"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type {
  CustomObjectDetail,
  DashboardChartType,
  DashboardWidgetDraft,
} from "@/lib/api";

const nativeMetrics = [
  { key: "leads", label: "Leads" },
  { key: "ad_spend", label: "Ad Spend" },
  { key: "cash_collected", label: "Cash Collected" },
  { key: "revenue", label: "Revenue" },
  { key: "roas", label: "ROAS" },
];

type Props = {
  open: boolean;
  objects: CustomObjectDetail[];
  onClose: () => void;
  onCreate: (widget: DashboardWidgetDraft) => Promise<void>;
};

function messageOf(reason: unknown) {
  return reason instanceof Error ? reason.message : "Não foi possível adicionar o widget.";
}

export default function AddDashboardWidgetModal({ open, objects, onClose, onCreate }: Props) {
  const customObjects = useMemo(
    () => objects.filter(({ object }) => object.name !== "contacts" && object.name !== "opportunities"),
    [objects]
  );
  const [source, setSource] = useState<"native" | "custom_objects">("native");
  const [metricKey, setMetricKey] = useState(nativeMetrics[0].key);
  const [objectName, setObjectName] = useState("");
  const [fieldKey, setFieldKey] = useState("");
  const [aggregation, setAggregation] = useState<"count" | "sum" | "group">("count");
  const [chartType, setChartType] = useState<DashboardChartType>("kpi");
  const [colSpan, setColSpan] = useState<1 | 2 | 4>(1);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const selectedObject = customObjects.find(({ object }) => object.name === objectName);
  const selectedField = selectedObject?.fields.find((field) => field.fieldKey === fieldKey);
  const defaultTitle = source === "native"
    ? nativeMetrics.find((metric) => metric.key === metricKey)?.label ?? "Metric"
    : selectedObject
      ? aggregation === "group" && selectedField
        ? `${selectedObject.object.pluralLabel} by ${selectedField.label}`
        : `Total ${selectedObject.object.pluralLabel}`
      : "Custom object metric";

  useEffect(() => {
    if (!open) return;
    setSource("native");
    setMetricKey(nativeMetrics[0].key);
    setObjectName(customObjects[0]?.object.name ?? "");
    setFieldKey("");
    setAggregation("count");
    setChartType("kpi");
    setColSpan(1);
    setTitle("");
    setError("");
  }, [open, customObjects]);

  if (!open) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const widget: DashboardWidgetDraft = source === "native"
      ? {
          widgetType: "kpi_card",
          title: title.trim() || defaultTitle,
          metricSource: "native",
          chartType,
          colSpan,
          visible: true,
          metricKey,
          objectName: null,
          fieldKey: null,
          aggregation: null,
        }
      : {
          widgetType: "custom_object_metric",
          title: title.trim() || defaultTitle,
          metricSource: "custom_objects",
          chartType,
          colSpan,
          visible: true,
          metricKey: null,
          objectName: objectName || null,
          fieldKey: aggregation === "count" ? null : fieldKey || null,
          aggregation,
        };
    try {
      await onCreate(widget);
      onClose();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="dashboard-widget-title" className="max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-xl border border-[var(--grid)] bg-white p-5 shadow-xl">
        <div className="mb-4">
          <h2 id="dashboard-widget-title" className="text-[15px] font-semibold">Adicionar gráfico ou widget</h2>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">Escolha a métrica, a visualização e a largura no dashboard.</p>
        </div>
        {error && <p role="alert" className="mb-3 rounded-md bg-red-50 px-3 py-2 text-[11px] text-red-700">{error}</p>}
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-[11px] font-medium">
            Fonte de dados
            <select value={source} onChange={(event) => setSource(event.target.value as "native" | "custom_objects")} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-3 py-2 text-[12px]">
              <option value="native">Métricas nativas</option>
              <option value="custom_objects">Objeto personalizado</option>
            </select>
          </label>

          {source === "native" ? (
            <label className="block text-[11px] font-medium">
              Métrica
              <select value={metricKey} onChange={(event) => setMetricKey(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-3 py-2 text-[12px]">
                {nativeMetrics.map((metric) => <option key={metric.key} value={metric.key}>{metric.label}</option>)}
              </select>
            </label>
          ) : (
            <>
              <label className="block text-[11px] font-medium">
                Objeto
                <select
                  required
                  value={objectName}
                  onChange={(event) => {
                    const nextName = event.target.value;
                    setObjectName(nextName);
                    setFieldKey("");
                    setAggregation("count");
                  }}
                  className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-3 py-2 text-[12px]"
                >
                  <option value="">Selecione um objeto</option>
                  {customObjects.map(({ object }) => <option key={object.id} value={object.name}>{object.pluralLabel}</option>)}
                </select>
              </label>
              <label className="block text-[11px] font-medium">
                Campo para soma ou agrupamento
                <select value={fieldKey} onChange={(event) => {
                  const nextFieldKey = event.target.value;
                  const nextField = selectedObject?.fields.find((field) => field.fieldKey === nextFieldKey);
                  setFieldKey(nextFieldKey);
                  if (aggregation === "sum" && nextField?.fieldType !== "NUMBER" && nextField?.fieldType !== "CURRENCY") {
                    setAggregation("count");
                  }
                }} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-3 py-2 text-[12px]">
                  <option value="">Todos os registros</option>
                  {selectedObject?.fields.map((field) => <option key={field.id} value={field.fieldKey}>{field.label} · {field.fieldType}</option>)}
                </select>
              </label>
              <label className="block text-[11px] font-medium">
                Agregação
                <select value={aggregation} onChange={(event) => {
                  const nextAggregation = event.target.value as "count" | "sum" | "group";
                  setAggregation(nextAggregation);
                  if (nextAggregation === "group" && chartType === "kpi") {
                    setChartType("pie");
                    setColSpan(2);
                  }
                }} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-3 py-2 text-[12px]">
                  <option value="count">Contar registros</option>
                  {selectedField && (selectedField.fieldType === "NUMBER" || selectedField.fieldType === "CURRENCY") && <option value="sum">Somar campo numérico</option>}
                  {selectedField && <option value="group">Agrupar por campo</option>}
                </select>
              </label>
            </>
          )}

          <label className="block text-[11px] font-medium">
            Título
            <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={defaultTitle} maxLength={120} className="mt-1 w-full rounded-md border border-[var(--grid)] px-3 py-2 text-[12px]" />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[11px] font-medium">
              Visualização
              <select value={chartType} onChange={(event) => {
                const nextType = event.target.value as DashboardChartType;
                setChartType(nextType);
                setColSpan(nextType === "kpi" ? 1 : 2);
              }} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-3 py-2 text-[12px]">
                <option value="kpi" disabled={aggregation === "group"}>Card de KPI</option>
                <option value="bar">Barras</option>
                <option value="line">Linhas</option>
                <option value="area">Área</option>
                <option value="pie">Rosca / Pizza</option>
              </select>
            </label>
            <label className="block text-[11px] font-medium">
              Largura
              <select value={colSpan} onChange={(event) => setColSpan(Number(event.target.value) as 1 | 2 | 4)} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-3 py-2 text-[12px]">
                <option value={1}>1 coluna</option>
                <option value={2}>2 colunas</option>
                <option value={4}>Largura total</option>
              </select>
            </label>
          </div>

          {source === "custom_objects" && customObjects.length === 0 && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-[11px] text-amber-800">Crie um objeto personalizado no Builder antes de adicionar esta métrica.</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-md border border-[var(--grid)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">Cancelar</button>
            <button type="submit" disabled={saving || (source === "custom_objects" && (!objectName || customObjects.length === 0))} className="rounded-md bg-[var(--brand)] px-3 py-2 text-[11px] font-medium text-white disabled:opacity-50">{saving ? "Adicionando..." : "Adicionar widget"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
