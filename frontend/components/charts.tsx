"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardWidget } from "@/lib/api";
import { fmtMoney } from "@/lib/format";
import type { DailyPoint, DashboardKpis, FunnelStep } from "@/lib/types";
import type { ObjectRecord } from "@/lib/api";

const colors = ["#2a78d6", "#1baf7a", "#eda100", "#4a3aa7", "#e34948", "#0ea5a4"];
const tooltipStyle = {
  background: "#fcfcfb",
  border: "1px solid #e1e0d9",
  borderRadius: 6,
  fontSize: 12,
  color: "#0b0b0b",
};

type ChartPoint = { label: string; value: number };

type DashboardWidgetViewProps = {
  widget: DashboardWidget;
  kpis: DashboardKpis;
  dailySeries: DailyPoint[];
  funnel: FunnelStep[];
  customRecords: ObjectRecord[];
  customLoading: boolean;
  customError?: string;
};

function nativeValue(kpis: DashboardKpis, metricKey: string | null) {
  switch (metricKey) {
    case "ad_spend":
    case "spend":
      return kpis.adSpend;
    case "leads":
      return kpis.leads;
    case "cash_collected":
      return kpis.cashCollected;
    case "revenue":
      return kpis.revenue;
    case "roas":
      return kpis.roasCc;
    case "closes":
      return kpis.closes;
    default:
      return 0;
  }
}

function dailyValue(point: DailyPoint, metricKey: string | null) {
  switch (metricKey) {
    case "ad_spend":
    case "spend":
      return Number(point.spend);
    case "leads":
      return Number(point.leads ?? 0);
    case "cash_collected":
      return Number(point.cashCollected);
    case "revenue":
      return Number(point.revenue);
    case "roas":
      return point.spend ? Number(point.cashCollected) / Number(point.spend) : 0;
    default:
      return 0;
  }
}

function customMetricData(widget: DashboardWidget, records: ObjectRecord[]): ChartPoint[] {
  const fieldKey = widget.fieldKey;
  if (widget.aggregation === "sum" && fieldKey) {
    const total = records.reduce((sum, record) => {
      const value = Number(record.dataJson[fieldKey]);
      return Number.isFinite(value) ? sum + value : sum;
    }, 0);
    return [{ label: widget.title, value: total }];
  }
  if (widget.aggregation === "group" && fieldKey) {
    const groups = new Map<string, number>();
    records.forEach((record) => {
      const value = record.dataJson[fieldKey];
      const label = value === undefined || value === null || value === "" ? "Sem valor" : String(value);
      groups.set(label, (groups.get(label) ?? 0) + 1);
    });
    return [...groups.entries()].map(([label, value]) => ({ label, value }));
  }
  return [{ label: "Registros", value: records.length }];
}

function Chart({
  type,
  data,
}: {
  type: DashboardWidget["chartType"];
  data: ChartPoint[];
}) {
  if (type === "pie") {
    return (
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 520, height: 224 }}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="label" outerRadius="78%" label>
            {data.map((point, index) => <Cell key={point.label} fill={colors[index % colors.length]} />)}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  const axis = (
    <>
      <CartesianGrid stroke="#e1e0d9" strokeWidth={1} vertical={false} />
      <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#898781" }} tickLine={false} axisLine={{ stroke: "#e1e0d9" }} />
      <YAxis tick={{ fontSize: 10, fill: "#898781" }} tickLine={false} axisLine={false} width={48} />
      <Tooltip contentStyle={tooltipStyle} />
    </>
  );
  if (type === "line") {
    return (
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 520, height: 224 }}>
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          {axis}
          <Line type="monotone" dataKey="value" name="Valor" stroke={colors[0]} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    );
  }
  if (type === "area") {
    return (
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 520, height: 224 }}>
        <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          {axis}
          <Area type="monotone" dataKey="value" name="Valor" stroke={colors[0]} fill={colors[0]} fillOpacity={0.18} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    );
  }
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 520, height: 224 }}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        {axis}
        <Bar dataKey="value" name="Valor" fill={colors[0]} radius={[4, 4, 0, 0]} isAnimationActive={false}>
          {data.map((point, index) => <Cell key={point.label} fill={colors[index % colors.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function DefaultDailyChart({ points }: { points: DailyPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 520, height: 224 }}>
      <LineChart data={points} margin={{ top: 4, right: 8, left: 4, bottom: 0 }}>
        <CartesianGrid stroke="#e1e0d9" strokeWidth={1} vertical={false} />
        <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#898781" }} tickLine={false} axisLine={{ stroke: "#e1e0d9" }} interval={5} />
        <YAxis tick={{ fontSize: 10, fill: "#898781" }} tickLine={false} axisLine={false} tickFormatter={(value) => fmtMoney(Number(value))} width={54} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => fmtMoney(Number(value))} />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 11, color: "#0b0b0b" }} />
        <Line type="monotone" dataKey="spend" name="Spend" stroke={colors[0]} strokeWidth={2} isAnimationActive={false} dot={false} />
        <Line type="monotone" dataKey="cashCollected" name="CC" stroke={colors[1]} strokeWidth={2} isAnimationActive={false} dot={false} />
        <Line type="monotone" dataKey="revenue" name="Revenue" stroke={colors[3]} strokeWidth={2} isAnimationActive={false} dot={false} strokeDasharray="5 3" />
      </LineChart>
    </ResponsiveContainer>
  );
}

function FunnelSummary({ kpis }: { kpis: DashboardKpis }) {
  const entries = [
    { label: "Ad Spend", value: fmtMoney(Number(kpis.adSpend)) },
    { label: "Leads", value: String(kpis.leads), detail: `$${kpis.costPerLead} / lead` },
    { label: "Triage", value: String(kpis.triage), detail: `$${kpis.costPerTriage} / triage` },
    { label: "SC Booked", value: String(kpis.scBooked), detail: `$${kpis.costPerScBooked} / booking` },
    { label: "SC Shown", value: String(kpis.scShown), detail: `$${kpis.costPerScShown} / shown` },
    { label: "Closes", value: String(kpis.closes), detail: `${fmtMoney(Number(kpis.costPerClose))} / close` },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {entries.map((entry) => (
        <div key={entry.label} className="flex flex-col items-center rounded-md bg-[var(--page)] px-2 py-3 text-center">
          <span className="text-[10px] font-medium uppercase tracking-wide text-[var(--text-muted)]">{entry.label}</span>
          <span className="mt-1 text-xl font-bold">{entry.value}</span>
          {entry.detail && <span className="mt-0.5 text-[10px] text-[var(--text-secondary)]">{entry.detail}</span>}
        </div>
      ))}
    </div>
  );
}

function KpiValue({ title, value, secondary }: { title: string; value: string; secondary?: string }) {
  return (
    <div className="flex h-full min-h-36 flex-col justify-center">
      <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">{title}</span>
      <p className="mt-2 text-3xl font-bold text-[var(--good-text)]">{value}</p>
      {secondary && <span className="mt-1 text-[11px] text-[var(--text-secondary)]">{secondary}</span>}
    </div>
  );
}

export default function Charts({
  widget,
  kpis,
  dailySeries,
  funnel,
  customRecords,
  customLoading,
  customError,
}: DashboardWidgetViewProps) {
  if (widget.widgetType === "funnel_summary") {
    return <FunnelSummary kpis={kpis} />;
  }

  if (widget.widgetType === "funnel_dropoff") {
    return (
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 520, height: 256 }}>
          <BarChart data={funnel} layout="vertical" margin={{ top: 4, right: 40, left: 4, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid stroke="#e1e0d9" strokeWidth={1} horizontal={false} />
            <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: "#898781" }} tickLine={false} axisLine={{ stroke: "#e1e0d9" }} tickFormatter={(value) => `${value}%`} />
            <YAxis type="category" dataKey="stage" tick={{ fontSize: 10, fill: "#0b0b0b" }} tickLine={false} axisLine={false} width={78} />
            <Tooltip contentStyle={tooltipStyle} formatter={(value, _name, item) => [`${value}% (${item.payload.count})`, "of leads"]} />
            <Bar dataKey="pct" name="of leads" radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false}>
              {funnel.map((step, index) => <Cell key={step.stage} fill={colors[index % colors.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (widget.widgetType === "line_chart") {
    return <div className="h-64"><DefaultDailyChart points={dailySeries} /></div>;
  }

  if (widget.metricSource === "custom_objects") {
    if (customError) {
      return <p role="alert" className="py-8 text-center text-[12px] text-red-700">{customError}</p>;
    }
    if (customLoading) {
      return <p className="py-8 text-center text-[12px] text-[var(--text-muted)]">Carregando dados do objeto...</p>;
    }
    const data = customMetricData(widget, customRecords);
    if (widget.chartType === "kpi") {
      return <KpiValue title={widget.title} value={data[0]?.value.toLocaleString("pt-BR") ?? "0"} />;
    }
    return <div className="h-64"><Chart type={widget.chartType} data={data} /></div>;
  }

  if (widget.chartType === "kpi") {
    const value = nativeValue(kpis, widget.metricKey);
    if (widget.metricKey === "roas") {
      return <KpiValue title={widget.title} value={`${Number(kpis.roasCc).toFixed(2)}x`} secondary={`Revenue ROAS: ${Number(kpis.roasRevenue).toFixed(2)}x`} />;
    }
    const currency = ["ad_spend", "cash_collected", "revenue", "spend"].includes(widget.metricKey ?? "");
    return <KpiValue title={widget.title} value={currency ? fmtMoney(Number(value)) : Number(value).toLocaleString("pt-BR")} />;
  }

  const data = dailySeries.map((point) => ({ label: point.day, value: dailyValue(point, widget.metricKey) }));
  return <div className="h-64"><Chart type={widget.chartType} data={data} /></div>;
}
