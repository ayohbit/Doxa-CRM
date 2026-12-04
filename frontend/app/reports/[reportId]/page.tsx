"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, FileBarChart2, LoaderCircle, Pencil, Printer } from "lucide-react";
import AuthGuard from "@/components/auth-guard";
import ReportResults, { exportReportCsv } from "@/components/report-results";
import { getReport, listReportSources, runReport, type ReportDefinition, type ReportPreview, type ReportSource } from "@/lib/api";

export default function ReportViewerPage() {
  const params = useParams<{ reportId: string }>();
  const reportId = params.reportId;
  const [report, setReport] = useState<ReportDefinition | null>(null);
  const [preview, setPreview] = useState<ReportPreview | null>(null);
  const [sources, setSources] = useState<ReportSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(async (page = 0) => {
    setLoading(true);
    setError(null);
    try {
      const [definition, result, availableSources] = await Promise.all([
        getReport(reportId),
        runReport(reportId, page),
        listReportSources(),
      ]);
      setReport(definition);
      setPreview(result);
      setSources(availableSources);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível executar o relatório.");
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  async function exportCsv() {
    if (!preview || !report) return;
    setExporting(true);
    setError(null);
    try {
      await exportReportCsv(preview, report.name, (page) => runReport(report.id, page, preview.size));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível exportar o CSV.");
    } finally {
      setExporting(false);
    }
  }

  const sourceLabel = sources.find((source) => source.targetObject === report?.targetObject)?.label
    ?? report?.targetObject
    ?? "";

  return (
    <AuthGuard>
      <div className="mx-auto max-w-7xl space-y-6 p-6 lg:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/reports" className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--brand)]">
              <ArrowLeft size={13} /> Relatórios
            </Link>
            <div className="mt-2 flex items-center gap-2 text-[var(--text-muted)]">
              <FileBarChart2 size={16} />
              <span className="text-xs">{sourceLabel}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold">{report?.name ?? "Executar relatório"}</h1>
            {report?.description && <p className="mt-1 text-sm text-[var(--text-secondary)]">{report.description}</p>}
          </div>
          <div className="flex gap-2">
            {report && (
              <Link href={`/reports/builder?id=${encodeURIComponent(report.id)}`} className="inline-flex items-center gap-2 rounded-md border border-[var(--grid)] px-3 py-2 text-sm hover:bg-[var(--sidebar-hover)]">
                <Pencil size={14} /> Editar
              </Link>
            )}
            {preview && (
              <>
                <button type="button" disabled={exporting} onClick={() => void exportCsv()} className="rounded-md border border-[var(--grid)] px-3 py-2 text-sm hover:bg-[var(--sidebar-hover)] disabled:opacity-50">
                  {exporting ? "Exportando..." : "Exportar CSV"}
                </button>
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-md border border-[var(--grid)] px-3 py-2 text-sm hover:bg-[var(--sidebar-hover)]">
                  <Printer size={14} /> Imprimir / PDF
                </button>
              </>
            )}
          </div>
        </div>

        {error && <div role="alert" className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {loading && (
          <div className="flex items-center justify-center gap-2 py-24 text-sm text-[var(--text-muted)]">
            <LoaderCircle size={16} className="animate-spin" /> Executando relatório...
          </div>
        )}
        {!loading && preview && report && (
          <section className="space-y-4 rounded-lg border border-[var(--grid)] bg-[var(--surface-1)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">Resultados</h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Atualizado em {new Date(report.updatedAt).toLocaleString("pt-BR")}
                </p>
              </div>
              <button type="button" onClick={() => void loadPage(preview.page)} className="text-sm font-medium text-[var(--brand)] hover:underline">
                Atualizar
              </button>
            </div>
            <ReportResults
              preview={preview}
              chartType={report.chartType}
              onPageChange={(page) => void loadPage(page)}
            />
          </section>
        )}
      </div>
    </AuthGuard>
  );
}
