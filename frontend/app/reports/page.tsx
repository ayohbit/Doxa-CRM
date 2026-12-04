"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FileBarChart2, LoaderCircle, Pencil, Play, Plus, Trash2 } from "lucide-react";
import AuthGuard from "@/components/auth-guard";
import {
  deleteReport,
  listReports,
  listReportSources,
  type ReportDefinition,
  type ReportSource,
} from "@/lib/api";

export default function ReportsPage() {
  const [reports, setReports] = useState<ReportDefinition[]>([]);
  const [sources, setSources] = useState<ReportSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [savedReports, availableSources] = await Promise.all([listReports(), listReportSources()]);
      setReports(savedReports);
      setSources(availableSources);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível carregar os relatórios.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function removeReport(report: ReportDefinition) {
    if (!window.confirm(`Excluir o relatório "${report.name}"?`)) return;
    setDeletingId(report.id);
    setError(null);
    try {
      await deleteReport(report.id);
      setReports((current) => current.filter((item) => item.id !== report.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível excluir o relatório.");
    } finally {
      setDeletingId(null);
    }
  }

  const sourceLabel = (targetObject: string) =>
    sources.find((source) => source.targetObject === targetObject)?.label ?? targetObject;

  return (
    <AuthGuard>
      <div className="mx-auto max-w-7xl space-y-6 p-6 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[var(--text-muted)]">
              <FileBarChart2 size={17} />
              <span className="text-xs font-medium uppercase tracking-wide">Análises</span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold">Relatórios</h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Crie relatórios com os dados do CRM e dos seus objetos personalizados.
            </p>
          </div>
          <Link
            href="/reports/builder"
            className="inline-flex items-center gap-2 rounded-md bg-[var(--brand)] px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
          >
            <Plus size={16} />
            Novo Relatório
          </Link>
        </div>

        {error && (
          <div role="alert" className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="overflow-hidden rounded-lg border border-[var(--grid)] bg-[var(--surface-1)]">
          <div className="border-b border-[var(--grid)] px-5 py-4">
            <h2 className="text-sm font-semibold">Relatórios salvos</h2>
          </div>
          {loading ? (
            <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-[var(--text-muted)]">
              <LoaderCircle size={16} className="animate-spin" /> Carregando relatórios...
            </div>
          ) : reports.length ? (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-[var(--sidebar-hover)] text-xs text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Nome</th>
                    <th className="px-5 py-3 font-medium">Objeto base</th>
                    <th className="px-5 py-3 font-medium">Atualizado</th>
                    <th className="px-5 py-3 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--grid)]">
                  {reports.map((report) => (
                    <tr key={report.id}>
                      <td className="px-5 py-4">
                        <div className="font-medium">{report.name}</div>
                        {report.description && (
                          <div className="mt-1 max-w-md truncate text-xs text-[var(--text-muted)]">
                            {report.description}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4 text-[var(--text-secondary)]">
                        {sourceLabel(report.targetObject)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-[var(--text-secondary)]">
                        {new Date(report.updatedAt).toLocaleString("pt-BR")}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <Link
                            href={`/reports/${report.id}`}
                            title="Executar relatório"
                            aria-label={`Executar ${report.name}`}
                            className="rounded border border-[var(--grid)] p-2 hover:bg-[var(--sidebar-hover)]"
                          >
                            <Play size={15} />
                          </Link>
                          <Link
                            href={`/reports/builder?id=${encodeURIComponent(report.id)}`}
                            title="Editar relatório"
                            aria-label={`Editar ${report.name}`}
                            className="rounded border border-[var(--grid)] p-2 hover:bg-[var(--sidebar-hover)]"
                          >
                            <Pencil size={15} />
                          </Link>
                          <button
                            type="button"
                            title="Excluir relatório"
                            aria-label={`Excluir ${report.name}`}
                            disabled={deletingId === report.id}
                            onClick={() => void removeReport(report)}
                            className="rounded border border-[var(--grid)] p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            {deletingId === report.id ? (
                              <LoaderCircle size={15} className="animate-spin" />
                            ) : (
                              <Trash2 size={15} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-6 py-16 text-center">
              <FileBarChart2 size={26} className="mx-auto text-[var(--text-muted)]" />
              <p className="mt-3 text-sm font-medium">Nenhum relatório salvo</p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Crie seu primeiro relatório para explorar os dados do CRM.
              </p>
            </div>
          )}
        </section>
      </div>
    </AuthGuard>
  );
}
