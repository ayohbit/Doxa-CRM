import { clearToken, getToken } from "./auth";
import type {
  Contact,
  DailyPoint,
  DashboardKpis,
  FunnelStep,
  IntegrationStatus,
  LoginResponse,
  CallAnalysisResponse,
  Opportunity,
  Page,
  PipelineBoard,
  TeamUser,
  TimelineEvent,
  User,
  WrapUpResponse,
} from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export type CustomFieldType = "TEXT" | "NUMBER" | "CURRENCY" | "SELECT" | "DATE" | "BOOLEAN";

export type CustomField = {
  id: string;
  objectId: string;
  fieldKey: string;
  label: string;
  fieldType: CustomFieldType;
  required: boolean;
  optionsJson: string[];
  section: string;
  positionOrder: number;
  gridWidth: number;
  showInKanban: boolean;
  showInTable: boolean;
};

export type CustomObject = {
  id: string;
  name: string;
  label: string;
  pluralLabel: string;
  icon: string;
  menuOrder: number;
  active: boolean;
};

export type CustomObjectDetail = {
  object: CustomObject;
  fields: CustomField[];
};

export type UiLayout = {
  pageKey: string;
  layoutJson: Record<string, unknown>;
  updatedAt: string | null;
};

export type ObjectRecord = {
  id: string;
  objectName: string;
  dataJson: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type DashboardWidgetType =
  | "funnel_summary"
  | "kpi_card"
  | "line_chart"
  | "funnel_dropoff"
  | "custom_object_metric";
export type DashboardChartType = "bar" | "line" | "area" | "pie" | "kpi";
export type DashboardWidget = {
  id: string;
  widgetType: DashboardWidgetType;
  title: string;
  metricSource: "native" | "custom_objects";
  chartType: DashboardChartType;
  positionOrder: number;
  colSpan: 1 | 2 | 4;
  visible: boolean;
  metricKey: string | null;
  objectName: string | null;
  fieldKey: string | null;
  aggregation: "count" | "sum" | "group" | null;
};
export type DashboardWidgetDraft = Omit<DashboardWidget, "id" | "positionOrder">;
export type DashboardLayout = {
  widgets: DashboardWidget[];
};

export type ReportFilter = {
  field: string;
  operator: "equals" | "contains" | "gt" | "lt" | "between";
  value: string;
  valueTo?: string | null;
};

export type ReportDefinition = {
  id: string;
  name: string;
  description: string;
  targetObject: string;
  selectedFields: string[];
  filters: ReportFilter[];
  groupBy: string | null;
  aggregation: "count" | "sum";
  aggregateField: string | null;
  chartType: "table" | "bar" | "line" | "pie";
  createdAt: string;
  updatedAt: string;
};

export type ReportColumn = {
  key: string;
  label: string;
  fieldType: string;
  options: string[];
};

export type ReportSource = {
  targetObject: string;
  label: string;
  fields: ReportColumn[];
};

export type ReportPreview = {
  columns: ReportColumn[];
  rows: Record<string, unknown>[];
  summary: {
    totalRows: number;
    aggregation: "count" | "sum";
    totalValue: number;
    groups: { label: string; count: number; value: number }[];
  };
  page: number;
  size: number;
  totalPages: number;
};

export type ReportDefinitionInput = Omit<ReportDefinition, "id" | "createdAt" | "updatedAt">;

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);

  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${path}`, { ...init, headers });

  if (response.status === 401) {
    clearToken();
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
    throw new ApiError(401, "Unauthorized");
  }

  if (!response.ok) {
    const text = await response.text();
    throw new ApiError(response.status, text || response.statusText);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export function login(email: string, password: string) {
  return request<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function getMe() {
  return request<User>("/api/auth/me");
}

export function listActiveObjects() {
  return request<CustomObjectDetail[]>("/api/objects");
}

export function getActiveObject(objectName: string) {
  return request<CustomObjectDetail>(`/api/objects/${encodeURIComponent(objectName)}`);
}

export function getUiLayout(pageKey: string) {
  return request<UiLayout>(`/api/admin/layouts/${encodeURIComponent(pageKey)}`);
}

export function listObjectRecords(objectName: string, page = 0, size = 100) {
  const search = new URLSearchParams({ page: String(page), size: String(size) });
  return request<Page<ObjectRecord>>(
    `/api/objects/${encodeURIComponent(objectName)}/records?${search.toString()}`
  );
}

export function createObjectRecord(objectName: string, dataJson: Record<string, unknown>) {
  return request<ObjectRecord>(`/api/objects/${encodeURIComponent(objectName)}/records`, {
    method: "POST",
    body: JSON.stringify({ dataJson }),
  });
}

export function updateObjectRecord(
  objectName: string,
  recordId: string,
  dataJson: Record<string, unknown>
) {
  return request<ObjectRecord>(
    `/api/objects/${encodeURIComponent(objectName)}/records/${encodeURIComponent(recordId)}`,
    { method: "PUT", body: JSON.stringify({ dataJson }) }
  );
}

export function deleteObjectRecord(objectName: string, recordId: string) {
  return request<void>(
    `/api/objects/${encodeURIComponent(objectName)}/records/${encodeURIComponent(recordId)}`,
    { method: "DELETE" }
  );
}

export function getPipelineBoard() {
  return request<PipelineBoard>("/api/pipelines/board");
}

export function listOpportunities(params: {
  stageSlug?: string;
  q?: string;
  page?: number;
  size?: number;
}) {
  const search = new URLSearchParams();
  if (params.stageSlug) search.set("stageSlug", params.stageSlug);
  if (params.q) search.set("q", params.q);
  search.set("page", String(params.page ?? 0));
  search.set("size", String(params.size ?? 50));
  return request<Page<Opportunity>>(`/api/opportunities?${search}`);
}

export function listContacts(params: { q?: string; page?: number; size?: number }) {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  search.set("page", String(params.page ?? 0));
  search.set("size", String(params.size ?? 50));
  return request<Page<Contact>>(`/api/contacts?${search}`);
}

export function createContact(body: {
  name: string;
  email?: string;
  phone?: string;
  tags?: string[];
  customFields?: Record<string, unknown>;
}) {
  return request<Contact>("/api/contacts", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function createOpportunity(body: {
  contactId: string;
  stageSlug: string;
  value?: number;
  adSet?: string;
  revenueMonthly?: string;
  assignedUserId?: string;
  customFields?: Record<string, unknown>;
}) {
  return request<Opportunity>("/api/opportunities", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function dashboardQuery(params: {
  periodDays: number;
  assignedUserId?: string;
  adSet?: string;
}) {
  const search = new URLSearchParams();
  search.set("periodDays", String(params.periodDays));
  if (params.assignedUserId) search.set("assignedUserId", params.assignedUserId);
  if (params.adSet) search.set("adSet", params.adSet);
  return search.toString();
}

export function getDashboardKpis(params: {
  periodDays: number;
  assignedUserId?: string;
  adSet?: string;
}) {
  return request<DashboardKpis>(`/api/dashboard/kpis?${dashboardQuery(params)}`);
}

export function getDashboardDailySeries(params: {
  periodDays: number;
  assignedUserId?: string;
  adSet?: string;
}) {
  return request<DailyPoint[]>(`/api/dashboard/daily-series?${dashboardQuery(params)}`);
}

export function getDashboardFunnel(params: {
  periodDays: number;
  assignedUserId?: string;
  adSet?: string;
}) {
  return request<FunnelStep[]>(`/api/dashboard/funnel?${dashboardQuery(params)}`);
}

export function getDashboardLayout() {
  return request<DashboardLayout>("/api/dashboard/layout");
}

export function saveDashboardLayout(widgets: DashboardWidget[]) {
  return request<DashboardLayout>("/api/dashboard/layout", {
    method: "PUT",
    body: JSON.stringify({ widgets }),
  });
}

export function createDashboardWidget(widget: DashboardWidgetDraft) {
  return request<DashboardLayout>("/api/dashboard/widgets", {
    method: "POST",
    body: JSON.stringify(widget),
  });
}

export function deleteDashboardWidget(widgetId: string) {
  return request<DashboardLayout>(`/api/dashboard/widgets/${encodeURIComponent(widgetId)}`, {
    method: "DELETE",
  });
}

export function listReportSources() {
  return request<ReportSource[]>("/api/reports/sources");
}

export function listReports() {
  return request<ReportDefinition[]>("/api/reports");
}

export function getReport(reportId: string) {
  return request<ReportDefinition>(`/api/reports/${encodeURIComponent(reportId)}`);
}

export function previewReport(definition: ReportDefinitionInput & { page?: number; size?: number }) {
  return request<ReportPreview>("/api/reports/preview", {
    method: "POST",
    body: JSON.stringify(definition),
  });
}

export function createReport(definition: ReportDefinitionInput) {
  return request<ReportDefinition>("/api/reports", {
    method: "POST",
    body: JSON.stringify(definition),
  });
}

export function updateReport(reportId: string, definition: ReportDefinitionInput) {
  return request<ReportDefinition>(`/api/reports/${encodeURIComponent(reportId)}`, {
    method: "PUT",
    body: JSON.stringify(definition),
  });
}

export function deleteReport(reportId: string) {
  return request<void>(`/api/reports/${encodeURIComponent(reportId)}`, {
    method: "DELETE",
  });
}

export function runReport(reportId: string, page = 0, size = 25) {
  const search = new URLSearchParams({ page: String(page), size: String(size) });
  return request<ReportPreview>(
    `/api/reports/${encodeURIComponent(reportId)}/run?${search.toString()}`
  );
}

export function getDashboardAdSets() {
  return request<string[]>("/api/dashboard/ad-sets");
}

export function getDashboardTeam() {
  return request<TeamUser[]>("/api/dashboard/team");
}

export function getIntegrationStatus() {
  return request<IntegrationStatus>("/api/integrations/status");
}

export function getGoogleAuthUrl() {
  return request<{ authUrl: string }>("/api/integrations/google/auth-url");
}

export function submitWrapUp(
  opportunityId: string,
  body: { outcome: string; objection?: string; nextStep?: string }
) {
  return request<WrapUpResponse>(`/api/opportunities/${opportunityId}/wrap-up`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function submitCallAnalysis(opportunityId: string, fathomUrl: string) {
  return request<CallAnalysisResponse>(`/api/opportunities/${opportunityId}/call-analysis`, {
    method: "POST",
    body: JSON.stringify({ fathomUrl }),
  });
}

export function sendCalendarInvite(
  opportunityId: string,
  body: { startAt: string; durationMinutes?: number; title?: string }
) {
  return request<{ status: string; message: string }>(
    `/api/opportunities/${opportunityId}/calendar/invite`,
    { method: "POST", body: JSON.stringify(body) }
  );
}

export function sendContactEmail(
  contactId: string,
  body: { subject: string; body: string }
) {
  return request<{ status: string; message: string }>(`/api/contacts/${contactId}/email/send`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getContactTimeline(contactId: string) {
  return request<TimelineEvent[]>(`/api/contacts/${contactId}/timeline`);
}
