"use client";

import {
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ReportPreview } from "@/lib/api";

const colors = ["#2a78d6", "#1baf7a", "#eda100", "#4a3aa7", "#e34948", "#0ea5a4"];

export async function exportReportCsv(
  preview: ReportPreview,
  name: string,
  loadPage?: (page: number) => Promise<ReportPreview>
) {
  const allRows: ReportPreview["rows"] = [];
  for (let page = 0; page < preview.totalPages; page += 1) {
    const result = page === preview.page ? preview : loadPage ? await loadPage(page) : null;
    if (result) {
      allRows.push(...result.rows);
    }
  }
  const escape = (value: unknown) =>
    `"${(value === null || value === undefined ? "" : String(value)).replaceAll('"', '""')}"`;
  const rows = [
    preview.columns.map((column) => escape(column.label)),
    ...allRows.map((row) => preview.columns.map((column) => escape(row[column.key]))),
  ];
  const csv = `\uFEFF${rows.map((row) => row.join(",")).join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name.trim().replace(/[^a-z0-9-_]+/gi, "-") || "report"}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export default function ReportResults({
  preview,
  chartType,
  onPageChange,
}: {
  preview: ReportPreview;
  chartType: "table" | "bar" | "line" | "pie";
  onPageChange?: (page: number) => void;
}) {
  const chartData = preview.summary.groups.map((group) => ({
    label: group.label,
    value: group.value,
  }));
  const hasChart = chartType !== "table" && chartData.length > 0;
  const chartAxis = (
    <>
      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
      <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
      <Tooltip />
    </>
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-[var(--grid)] bg-[var(--surface-1)] p-4">
          <div className="text-xs text-[var(--text-muted)]">Registros encontrados</div>
          <div className="mt-1 text-2xl font-semibold">{preview.summary.totalRows.toLocaleString("pt-BR")}</div>
        </div>
        <div className="rounded-lg border border-[var(--grid)] bg-[var(--surface-1)] p-4">
          <div className="text-xs text-[var(--text-muted)]">
            {preview.summary.aggregation === "sum" ? "Soma total" : "Contagem"}
          </div>
          <div className="mt-1 text-2xl font-semibold">
            {preview.summary.totalValue.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      {hasChart && (
        <div className="h-72 rounded-lg border border-[var(--grid)] bg-[var(--surface-1)] p-4">
          {chartData.length ? (
            <ResponsiveContainer width="100%" height="100%">
              {chartType === "pie" ? (
                <PieChart>
                  <Pie data={chartData} dataKey="value" nameKey="label" outerRadius="75%" label>
                    {chartData.map((item, index) => (
                      <Cell key={item.label} fill={colors[index % colors.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              ) : chartType === "line" ? (
                <LineChart data={chartData}>
                  {chartAxis}
                  <Line dataKey="value" name="Valor" stroke={colors[0]} strokeWidth={2} />
                </LineChart>
              ) : (
                <BarChart data={chartData}>
                  {chartAxis}
                  <Bar dataKey="value" name="Valor" fill={colors[0]} radius={[4, 4, 0, 0]}>
                    {chartData.map((item, index) => (
                      <Cell key={item.label} fill={colors[index % colors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          ) : (
            <p className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
              Nenhum grupo para exibir.
            </p>
          )}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-[var(--grid)]">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-[var(--sidebar-hover)] text-xs text-[var(--text-secondary)]">
            <tr>
              {preview.columns.map((column) => (
                <th key={column.key} className="whitespace-nowrap px-4 py-3 font-medium">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--grid)]">
            {preview.rows.map((row, rowIndex) => (
              <tr key={String(row.id ?? rowIndex)} className="bg-[var(--surface-1)]">
                {preview.columns.map((column) => (
                  <td key={column.key} className="max-w-64 truncate px-4 py-3">
                    {row[column.key] === null || row[column.key] === undefined
                      ? "—"
                      : String(row[column.key])}
                  </td>
                ))}
              </tr>
            ))}
            {!preview.rows.length && (
              <tr>
                <td
                  colSpan={Math.max(preview.columns.length, 1)}
                  className="px-4 py-8 text-center text-[var(--text-muted)]"
                >
                  Nenhum registro corresponde aos filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {onPageChange && preview.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-[var(--text-secondary)]">
          <span>
            Página {preview.page + 1} de {preview.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={preview.page <= 0}
              onClick={() => onPageChange(preview.page - 1)}
              className="rounded border border-[var(--grid)] px-3 py-1.5 disabled:opacity-40"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={preview.page + 1 >= preview.totalPages}
              onClick={() => onPageChange(preview.page + 1)}
              className="rounded border border-[var(--grid)] px-3 py-1.5 disabled:opacity-40"
            >
              Próxima
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
