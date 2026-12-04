import { clearToken, getToken } from "./auth";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (response.status === 401) {
    clearToken();
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.assign("/login");
    }
    throw new ApiError("Sessão expirada. Entre novamente.", response.status);
  }
  if (!response.ok) {
    const body = await response.text();
    throw new ApiError(body || response.statusText, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export type CurrentUser = {
  id: string;
  email: string;
  role: "ADMIN" | "CLOSER" | "SDR" | string;
  companyName: string;
};

export type ApiToken = {
  id: string;
  name: string;
  tokenPrefix: string;
  scopes: string[];
  createdAt: string;
  expiresAt: string | null;
  lastUsedAt: string | null;
  revokedAt: string | null;
  status: "ACTIVE" | "EXPIRED" | "REVOKED";
};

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

export type DashboardWidget = {
  id: string;
  widgetType: "funnel_summary" | "kpi_card" | "line_chart" | "funnel_dropoff" | "custom_object_metric";
  title: string;
  metricSource: "native" | "custom_objects";
  chartType: "bar" | "line" | "area" | "pie" | "kpi";
  positionOrder: number;
  colSpan: 1 | 2 | 4;
  visible: boolean;
  metricKey: string | null;
  objectName: string | null;
  fieldKey: string | null;
  aggregation: "count" | "sum" | "group" | null;
};

export type DashboardWidgetDraft = Omit<DashboardWidget, "id" | "positionOrder">;

export async function login(email: string, password: string) {
  return apiRequest<{ token: string }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function getCurrentUser() {
  return apiRequest<CurrentUser>("/api/auth/me");
}

export function listApiTokens() {
  return apiRequest<ApiToken[]>("/api/developer/tokens");
}

export function createApiToken(body: { name: string; scopes: string[]; expiresAt: string | null }) {
  return apiRequest<{ token: ApiToken; secret: string }>("/api/developer/tokens", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function revokeApiToken(id: string) {
  return apiRequest<ApiToken>(`/api/developer/tokens/${id}`, { method: "DELETE" });
}

export function inspectApiToken(token: string) {
  return apiRequest<{
    status: string;
    owner: string;
    name: string;
    scopes: string[];
    createdAt: string;
    expiresAt: string | null;
    lastUsedAt: string | null;
  }>("/api/developer/tokens/inspect", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export function listCustomObjects() {
  return apiRequest<CustomObject[]>("/api/admin/objects");
}

export function createCustomObject(body: Omit<CustomObject, "id">) {
  return apiRequest<CustomObject>("/api/admin/objects", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateCustomObject(id: string, body: Omit<CustomObject, "id">) {
  return apiRequest<CustomObject>(`/api/admin/objects/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function deleteCustomObject(id: string) {
  return apiRequest<void>(`/api/admin/objects/${id}`, { method: "DELETE" });
}

export function listCustomFields(objectId: string) {
  return apiRequest<CustomField[]>(`/api/admin/fields?objectId=${encodeURIComponent(objectId)}`);
}

export function createCustomField(body: Omit<CustomField, "id">) {
  return apiRequest<CustomField>("/api/admin/fields", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateCustomField(id: string, body: Omit<CustomField, "id">) {
  return apiRequest<CustomField>(`/api/admin/fields/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function deleteCustomField(id: string) {
  return apiRequest<void>(`/api/admin/fields/${id}`, { method: "DELETE" });
}

export function reorderCustomFields(fields: Array<{ id: string; positionOrder: number; section: string }>) {
  return apiRequest<CustomField[]>("/api/admin/fields/reorder", {
    method: "PATCH",
    body: JSON.stringify({ fields }),
  });
}

export function getUiLayout(pageKey: string) {
  return apiRequest<UiLayout>(`/api/admin/layouts/${encodeURIComponent(pageKey)}`);
}

export function saveUiLayout(pageKey: string, layoutJson: Record<string, unknown>) {
  return apiRequest<UiLayout>(`/api/admin/layouts/${encodeURIComponent(pageKey)}`, {
    method: "PUT",
    body: JSON.stringify({ layoutJson }),
  });
}

export function getDashboardLayout() {
  return apiRequest<{ widgets: DashboardWidget[] }>("/api/dashboard/layout");
}

export function saveDashboardLayout(widgets: DashboardWidget[]) {
  return apiRequest<{ widgets: DashboardWidget[] }>("/api/dashboard/layout", {
    method: "PUT",
    body: JSON.stringify({ widgets }),
  });
}

export function createDashboardWidget(widget: DashboardWidgetDraft) {
  return apiRequest<{ widgets: DashboardWidget[] }>("/api/dashboard/widgets", {
    method: "POST",
    body: JSON.stringify(widget),
  });
}

export function deleteDashboardWidget(widgetId: string) {
  return apiRequest<{ widgets: DashboardWidget[] }>(
    `/api/dashboard/widgets/${encodeURIComponent(widgetId)}`,
    { method: "DELETE" }
  );
}
