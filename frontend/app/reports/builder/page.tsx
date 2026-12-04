"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  LoaderCircle,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import AuthGuard from "@/components/auth-guard";
import ReportResults, { exportReportCsv } from "@/components/report-results";
import {
  createReport,
  getReport,
  listReportSources,
  previewReport,
  updateReport,
  type ReportColumn,
  type ReportDefinitionInput,
  type ReportFilter,
  type ReportPreview,
  type ReportSource,
} from "@/lib/api";

const fieldClass =
  "w-full rounded-md border border-[var(--grid)] bg-[var(--surface-1)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--brand)]";

export default function ReportBuilderPage() {
  const router = useRouter();
  const [sources, setSources] = useState<ReportSource[]>([]);
  const [targetObject, setTargetObject] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [filters, setFilters] = useState<ReportFilter[]>([]);
  const [groupBy, setGroupBy] = useState("");
  const [aggregation, setAggregation] = useState<"count" | "sum">("count");
  const [aggregateField, setAggregateField] = useState("");
  const [chartType, setChartType] = useState<"table" | "bar" | "line" | "pie">("table");
  const [reportId, setReportId] = useState<string | null>(null);
  const [preview, setPreview] = useState<ReportPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const currentSource = useMemo(
    () => sources.find((source) => source.targetObject === targetObject),
    [sources, targetObject]
  );
  const selectedColumns = useMemo(
    () => selectedFields
      .map((key) => currentSource?.fields.find((field) => field.key === key))
      .filter((field): field is ReportColumn => field !== undefined),
    [currentSource, selectedFields]
  );
  const numericFields = useMemo(
    () => currentSource?.fields.filter((field) => ["NUMBER", "CURRENCY"].includes(field.fieldType)) ?? [],
    [currentSource]
  );

  const loadSources = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const availableSources = await listReportSources();
      setSources(availableSources);
      const queryId = new URLSearchParams(window.location.search).get("id");
      if (queryId) {
        const saved = await getReport(queryId);
        setReportId(saved.id);
        setName(saved.name);
        setDescription(saved.description ?? "");
        setTargetObject(saved.targetObject);
        setSelectedFields(saved.selectedFields);
        setFilters(saved.filters ?? []);
        setGroupBy(saved.groupBy ?? "");
        setAggregation(saved.aggregation);
        setAggregateField(saved.aggregateField ?? "");
        setChartType(saved.chartType);
      } else if (availableSources.length) {
        const first = availableSources[0];
        setTargetObject(first.targetObject);
        setSelectedFields(first.fields.slice(0, 5).map((field) => field.key));
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível carregar as fontes de dados.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSources();
  }, [loadSources]);

  function changeSource(value: string) {
    const source = sources.find((item) => item.targetObject === value);
    setTargetObject(value);
    setSelectedFields(source?.fields.slice(0, 5).map((field) => field.key) ?? []);
    setFilters([]);
    setGroupBy("");
    setAggregateField("");
    setPreview(null);
  }

  function toggleField(key: string) {
    setSelectedFields((current) =>
      current.includes(key) ? current.filter((field) => field !== key) : [...current, key]
    );
  }

  function moveSelectedField(index: number, offset: number) {
    setSelectedFields((current) => {
      const destination = index + offset;
      if (destination < 0 || destination >= current.length) return current;
      const next = [...current];
      [next[index], next[destination]] = [next[destination], next[index]];
      return next;
    });
  }

  function addFilter() {
    const field = currentSource?.fields[0];
    if (!field) return;
    setFilters((current) => [
      ...current,
      { field: field.key, operator: "equals", value: "", valueTo: null },
    ]);
  }

  function updateFilter(index: number, patch: Partial<ReportFilter>) {
    setFilters((current) => current.map((filter, itemIndex) =>
      itemIndex === index ? { ...filter, ...patch } : filter
    ));
  }

  function makeDefinition(): ReportDefinitionInput {
    return {
      name: name.trim(),
      description: description.trim(),
      targetObject,
      selectedFields,
      filters,
      groupBy: groupBy || null,
      aggregation,
      aggregateField: aggregation === "sum" ? aggregateField || null : null,
      chartType,
    };
  }

  async function generatePreview(page = 0) {
    setError(null);
    setNotice(null);
    if (!selectedFields.length) {
      setError("Selecione pelo menos uma coluna para a prévia.");
      return;
    }
    if (chartType !== "table" && !groupBy) {
      setError("Escolha um campo de agrupamento antes de gerar o gráfico.");
      return;
    }
    if (aggregation === "sum" && !aggregateField) {
      setError("Escolha o campo numérico que será somado.");
      return;
    }
    setBusy(true);
    try {
      const result = await previewReport({ ...makeDefinition(), page, size: 25 });
      setPreview(result);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível gerar a prévia.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setError(null);
    setNotice(null);
    if (!name.trim()) {
      setError("Informe um nome para o relatório.");
      return;
    }
    if (!selectedFields.length) {
      setError("Selecione pelo menos uma coluna.");
      return;
    }
    setBusy(true);
    try {
      const saved = reportId
        ? await updateReport(reportId, makeDefinition())
        : await createReport(makeDefinition());
      setReportId(saved.id);
      setNotice("Relatório salvo no banco.");
      router.push(`/reports/${saved.id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível salvar o relatório.");
    } finally {
      setBusy(false);
    }
  }

  async function exportCsv() {
    if (!preview) return;
    setError(null);
    setBusy(true);
    try {
      await exportReportCsv(preview, name, (page) =>
        previewReport({ ...makeDefinition(), page, size: preview.size })
      );
      setNotice("Arquivo CSV exportado.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível exportar o CSV.");
    } finally {
      setBusy(false);
    }
  }

  function filterValueInput(filter: ReportFilter, index: number, field?: ReportColumn) {
    if (field?.fieldType === "SELECT" && field.options.length && filter.operator === "equals") {
      return (
        <select
          value={filter.value}
          onChange={(event) => updateFilter(index, { value: event.target.value })}
          className={fieldClass}
        >
          <option value="">Selecione</option>
          {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      );
    }
    if (field?.fieldType === "BOOLEAN" && filter.operator === "equals") {
      return (
        <select
          value={filter.value}
          onChange={(event) => updateFilter(index, { value: event.target.value })}
          className={fieldClass}
        >
          <option value="">Selecione</option>
          <option value="true">Sim</option>
          <option value="false">Não</option>
        </select>
      );
    }
    const inputType = field?.fieldType === "DATE"
      ? "date"
      : ["NUMBER", "CURRENCY"].includes(field?.fieldType ?? "") && filter.operator !== "contains"
        ? "number"
        : "text";
    return (
      <input
        type={inputType}
        value={filter.value}
        onChange={(event) => updateFilter(index, { value: event.target.value })}
        className={fieldClass}
        placeholder="Valor"
      />
    );
  }

  return (
    <AuthGuard>
      <div className="mx-auto max-w-7xl space-y-6 p-6 lg:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/reports" className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--brand)]">
              <ArrowLeft size={13} /> Relatórios
            </Link>
            <h1 className="mt-2 text-2xl font-semibold">{reportId ? "Editar relatório" : "Novo relatório"}</h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Configure a fonte, os campos, filtros e visualização.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void save()}
              disabled={loading || busy}
              className="inline-flex items-center gap-2 rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy ? <LoaderCircle size={15} className="animate-spin" /> : <Save size={15} />}
              Salvar Relatório
            </button>
          </div>
        </div>

        {error && <div role="alert" className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {notice && <div role="status" className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-24 text-sm text-[var(--text-muted)]">
            <LoaderCircle size={16} className="animate-spin" /> Carregando construtor...
          </div>
        ) : (
          <>
            <section className="grid gap-4 rounded-lg border border-[var(--grid)] bg-[var(--surface-1)] p-5 md:grid-cols-2">
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Nome do relatório</span>
                <input value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} placeholder="Ex.: Oportunidades por estágio" />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="font-medium">Fonte de dados</span>
                <select value={targetObject} onChange={(event) => changeSource(event.target.value)} className={fieldClass}>
                  {sources.map((source) => (
                    <option key={source.targetObject} value={source.targetObject}>{source.label}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-sm md:col-span-2">
                <span className="font-medium">Descrição (opcional)</span>
                <textarea value={description} onChange={(event) => setDescription(event.target.value)} className={`${fieldClass} min-h-20 resize-y`} />
              </label>
            </section>

            <section className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="space-y-5">
                <div className="rounded-lg border border-[var(--grid)] bg-[var(--surface-1)] p-5">
                  <h2 className="text-sm font-semibold">Colunas e ordem</h2>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {currentSource?.fields.map((field) => (
                      <label key={field.key} className="flex items-center gap-2 rounded-md border border-[var(--grid)] px-3 py-2 text-sm">
                        <input type="checkbox" checked={selectedFields.includes(field.key)} onChange={() => toggleField(field.key)} />
                        <span className="min-w-0 flex-1 truncate">{field.label}</span>
                        <span className="text-[10px] text-[var(--text-muted)]">{field.fieldType}</span>
                      </label>
                    ))}
                  </div>
                  {!!selectedColumns.length && (
                    <ol className="mt-4 space-y-1 border-t border-[var(--grid)] pt-3">
                      {selectedColumns.map((field, index) => (
                        <li key={field.key} className="flex items-center gap-2 text-sm">
                          <span className="flex-1">{index + 1}. {field.label}</span>
                          <button type="button" aria-label={`Mover ${field.label} para cima`} onClick={() => moveSelectedField(index, -1)} className="rounded p-1 hover:bg-[var(--sidebar-hover)]">
                            <ArrowUp size={14} />
                          </button>
                          <button type="button" aria-label={`Mover ${field.label} para baixo`} onClick={() => moveSelectedField(index, 1)} className="rounded p-1 hover:bg-[var(--sidebar-hover)]">
                            <ArrowDown size={14} />
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                <div className="rounded-lg border border-[var(--grid)] bg-[var(--surface-1)] p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-sm font-semibold">Filtros</h2>
                    <button type="button" onClick={addFilter} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand)]">
                      <Plus size={14} /> Adicionar Filtro
                    </button>
                  </div>
                  <div className="mt-4 space-y-3">
                    {filters.map((filter, index) => {
                      const field = currentSource?.fields.find((item) => item.key === filter.field);
                      const supportsComparison = ["NUMBER", "CURRENCY", "DATE"].includes(field?.fieldType ?? "");
                      const supportsContains = ["TEXT", "SELECT"].includes(field?.fieldType ?? "");
                      const operators = [
                        { value: "equals", label: "igual a" },
                        ...(supportsContains ? [{ value: "contains", label: "contém" }] : []),
                        ...(supportsComparison
                          ? [
                              { value: "gt", label: "maior que" },
                              { value: "lt", label: "menor que" },
                              { value: "between", label: "entre" },
                            ]
                          : []),
                      ];
                      return (
                        <div key={`${filter.field}-${index}`} className="grid gap-2 md:grid-cols-[1fr_1fr_1fr_1fr_auto]">
                          <select
                            value={filter.field}
                            onChange={(event) => updateFilter(index, { field: event.target.value, operator: "equals" })}
                            className={fieldClass}
                          >
                            {currentSource?.fields.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                          </select>
                          <select value={filter.operator} onChange={(event) => updateFilter(index, { operator: event.target.value as ReportFilter["operator"] })} className={fieldClass}>
                            {operators.map((operator) => <option key={operator.value} value={operator.value}>{operator.label}</option>)}
                          </select>
                          {filterValueInput(filter, index, field)}
                          {filter.operator === "between" ? (
                            <input
                              type={field?.fieldType === "DATE" ? "date" : "number"}
                              value={filter.valueTo ?? ""}
                              onChange={(event) => updateFilter(index, { valueTo: event.target.value })}
                              className={fieldClass}
                              placeholder="Até"
                            />
                          ) : <span className="hidden md:block" />}
                          <button type="button" aria-label="Remover filtro" onClick={() => setFilters((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="rounded border border-[var(--grid)] px-2 text-red-600 hover:bg-red-50">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      );
                    })}
                    {!filters.length && <p className="text-sm text-[var(--text-muted)]">Sem filtros. Adicione uma regra para restringir os resultados.</p>}
                  </div>
                </div>
              </div>

              <div className="space-y-5">
                <div className="rounded-lg border border-[var(--grid)] bg-[var(--surface-1)] p-5">
                  <h2 className="text-sm font-semibold">Agrupamento e visualização</h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1.5 text-sm">
                      <span className="text-xs text-[var(--text-secondary)]">Agrupar por</span>
                      <select value={groupBy} onChange={(event) => setGroupBy(event.target.value)} className={fieldClass}>
                        <option value="">Sem agrupamento</option>
                        {currentSource?.fields.map((field) => <option key={field.key} value={field.key}>{field.label}</option>)}
                      </select>
                    </label>
                    <label className="space-y-1.5 text-sm">
                      <span className="text-xs text-[var(--text-secondary)]">Tipo de visualização</span>
                      <select value={chartType} onChange={(event) => setChartType(event.target.value as typeof chartType)} className={fieldClass}>
                        <option value="table">Tabela</option>
                        <option value="bar">Barras</option>
                        <option value="line">Linhas</option>
                        <option value="pie">Pizza / Rosca</option>
                      </select>
                    </label>
                    <label className="space-y-1.5 text-sm">
                      <span className="text-xs text-[var(--text-secondary)]">Agregação</span>
                      <select value={aggregation} onChange={(event) => setAggregation(event.target.value as typeof aggregation)} className={fieldClass}>
                        <option value="count">Contagem de registros</option>
                        <option value="sum">Soma de campo</option>
                      </select>
                    </label>
                    {aggregation === "sum" && (
                      <label className="space-y-1.5 text-sm">
                        <span className="text-xs text-[var(--text-secondary)]">Campo numérico</span>
                        <select value={aggregateField} onChange={(event) => setAggregateField(event.target.value)} className={fieldClass}>
                          <option value="">Selecione</option>
                          {numericFields.map((field) => <option key={field.key} value={field.key}>{field.label}</option>)}
                        </select>
                      </label>
                    )}
                  </div>
                  {chartType !== "table" && !groupBy && (
                    <p className="mt-3 text-xs text-amber-700">Selecione um campo de agrupamento para criar o gráfico.</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void generatePreview()} disabled={busy} className="inline-flex items-center gap-2 rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
                    {busy && <LoaderCircle size={15} className="animate-spin" />}
                    Gerar / Atualizar Prévia
                  </button>
                  {preview && (
                    <>
                      <button type="button" onClick={() => void exportCsv()} disabled={busy} className="rounded-md border border-[var(--grid)] px-4 py-2 text-sm hover:bg-[var(--sidebar-hover)] disabled:opacity-50">
                        Exportar CSV
                      </button>
                      <button type="button" onClick={() => window.print()} className="rounded-md border border-[var(--grid)] px-4 py-2 text-sm hover:bg-[var(--sidebar-hover)]">
                        Imprimir / PDF
                      </button>
                    </>
                  )}
                </div>
              </div>
            </section>

            {preview && (
              <section className="space-y-4 rounded-lg border border-[var(--grid)] bg-[var(--surface-1)] p-5">
                <div>
                  <h2 className="text-base font-semibold">Prévia dos resultados</h2>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {currentSource?.label ?? targetObject} · {selectedColumns.length} colunas selecionadas
                  </p>
                </div>
                <ReportResults preview={preview} chartType={chartType} onPageChange={(page) => void generatePreview(page)} />
              </section>
            )}
          </>
        )}
      </div>
    </AuthGuard>
  );
}
