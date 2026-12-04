"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Plus, Search, Trash2, X } from "lucide-react";
import AuthGuard from "@/components/auth-guard";
import {
  createObjectRecord,
  deleteObjectRecord,
  getActiveObject,
  listObjectRecords,
  updateObjectRecord,
  type CustomField,
  type CustomObjectDetail,
  type ObjectRecord,
} from "@/lib/api";

function emptyValue(field: CustomField): unknown {
  return field.fieldType === "BOOLEAN" ? false : "";
}

function displayValue(value: unknown): string {
  if (value == null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function DynamicObjectPage() {
  const { objectName } = useParams<{ objectName: string }>();
  const [detail, setDetail] = useState<CustomObjectDetail | null>(null);
  const [records, setRecords] = useState<ObjectRecord[]>([]);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [editing, setEditing] = useState<ObjectRecord | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fields = useMemo(
    () => [...(detail?.fields ?? [])].sort(
      (left, right) =>
        left.section.localeCompare(right.section) ||
        left.positionOrder - right.positionOrder
    ),
    [detail]
  );
  const sections = useMemo(
    () => fields.reduce<Record<string, CustomField[]>>((grouped, field) => {
      (grouped[field.section] ??= []).push(field);
      return grouped;
    }, {}),
    [fields]
  );
  const tableFields = useMemo(
    () => fields.filter((field) => field.showInTable),
    [fields]
  );
  const filteredRecords = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    if (!needle) return records;
    return records.filter((record) =>
      Object.values(record.dataJson).some((value) =>
        displayValue(value).toLocaleLowerCase().includes(needle)
      )
    );
  }, [records, search]);

  const reload = useCallback(async () => {
    const [object, page] = await Promise.all([
      getActiveObject(objectName),
      listObjectRecords(objectName),
    ]);
    setDetail(object);
    setRecords(page.content);
  }, [objectName]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [object, page] = await Promise.all([
          getActiveObject(objectName),
          listObjectRecords(objectName),
        ]);
        if (!active) return;
        setDetail(object);
        setRecords(page.content);
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Não foi possível carregar o objeto.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [objectName]);

  function startCreate() {
    setEditing(null);
    setValues(Object.fromEntries(fields.map((field) => [field.fieldKey, emptyValue(field)])));
    setError("");
    setNotice("");
  }

  function startEdit(record: ObjectRecord) {
    setEditing(record);
    setValues({ ...record.dataJson });
    setError("");
    setNotice("");
  }

  async function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (editing) {
        await updateObjectRecord(objectName, editing.id, values);
      } else {
        await createObjectRecord(objectName, values);
      }
      await reload();
      setEditing(null);
      setValues({});
      setNotice(editing ? "Registro atualizado." : "Registro criado.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível salvar o registro.");
    } finally {
      setBusy(false);
    }
  }

  async function removeRecord(record: ObjectRecord) {
    if (!window.confirm("Excluir este registro?")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await deleteObjectRecord(objectName, record.id);
      await reload();
      if (editing?.id === record.id) {
        setEditing(null);
        setValues({});
      }
      setNotice("Registro excluído.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível excluir o registro.");
    } finally {
      setBusy(false);
    }
  }

  function renderInput(field: CustomField) {
    const value = values[field.fieldKey];
    const inputClass =
      "mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-3 py-2 text-[13px] outline-none focus:border-[var(--brand)]";
    if (field.fieldType === "BOOLEAN") {
      return (
        <input
          type="checkbox"
          checked={value === true}
          onChange={(event) => setValues((current) => ({ ...current, [field.fieldKey]: event.target.checked }))}
          className="mt-2"
        />
      );
    }
    if (field.fieldType === "SELECT") {
      return (
        <select
          required={field.required}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => setValues((current) => ({ ...current, [field.fieldKey]: event.target.value }))}
          className={inputClass}
        >
          <option value="">Selecione...</option>
          {field.optionsJson.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      );
    }
    const type =
      field.fieldType === "NUMBER" || field.fieldType === "CURRENCY"
        ? "number"
        : field.fieldType === "DATE"
          ? "date"
          : "text";
    return (
      <input
        type={type}
        step={type === "number" ? "any" : undefined}
        required={field.required}
        value={value == null ? "" : String(value)}
        onChange={(event) => setValues((current) => ({
          ...current,
          [field.fieldKey]: type === "number" && event.target.value !== ""
            ? Number(event.target.value)
            : event.target.value,
        }))}
        className={inputClass}
      />
    );
  }

  return (
    <AuthGuard>
      <div className="min-h-full bg-[var(--page)] p-5 lg:p-8">
        <div className="mx-auto max-w-7xl">
          <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--brand)]">Objeto personalizado</p>
              <h1 className="mt-1 text-xl font-semibold">{detail?.object.pluralLabel ?? "Registros"}</h1>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                Campos, seções e posições são carregados da configuração do objeto.
              </p>
            </div>
            <button
              type="button"
              onClick={startCreate}
              disabled={!detail || fields.length === 0}
              className="flex items-center gap-1.5 rounded-md bg-[var(--brand)] px-3 py-2 text-[12px] font-medium text-white disabled:opacity-50"
            >
              <Plus size={14} /> Novo registro
            </button>
          </header>

          {(error || notice) && (
            <div role={error ? "alert" : "status"} className={`mb-4 rounded-md border px-3 py-2 text-[12px] ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
              {error || notice}
            </div>
          )}

          {editing !== null || Object.keys(values).length > 0 ? (
            <form onSubmit={saveRecord} className="mb-5 rounded-xl border border-[var(--grid)] bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-[14px] font-semibold">{editing ? "Editar registro" : "Novo registro"}</h2>
                <button type="button" onClick={() => { setEditing(null); setValues({}); }} aria-label="Fechar formulário" className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--page)]"><X size={15} /></button>
              </div>
              <div className="space-y-5">
                {Object.entries(sections).map(([section, sectionFields]) => (
                  <section key={section}>
                    <h3 className="mb-3 border-b border-[var(--grid)] pb-2 text-[12px] font-semibold">{section}</h3>
                    <div className="grid grid-cols-12 gap-3">
                      {sectionFields.map((field) => (
                        <label key={field.id} className="col-span-12 text-[11px] font-medium sm:col-span-6 lg:col-span-6" style={{ gridColumn: `span ${Math.min(12, Math.max(1, field.gridWidth))} / span ${Math.min(12, Math.max(1, field.gridWidth))}` }}>
                          {field.label}{field.required && <span className="ml-1 text-red-600">*</span>}
                          {renderInput(field)}
                        </label>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
              <button disabled={busy} className="mt-5 rounded-md bg-[var(--brand)] px-4 py-2 text-[12px] font-medium text-white disabled:opacity-50">
                {busy ? "Salvando..." : editing ? "Salvar alterações" : "Criar registro"}
              </button>
            </form>
          ) : null}

          <section className="overflow-hidden rounded-xl border border-[var(--grid)] bg-white">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--grid)] px-4 py-3">
              <h2 className="text-[13px] font-semibold">Registros</h2>
              <div className="flex items-center gap-2 rounded-md border border-[var(--grid)] px-2.5 py-1.5">
                <Search size={13} className="text-[var(--text-muted)]" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar" className="w-40 bg-transparent text-[12px] outline-none" />
              </div>
            </div>
            {loading ? (
              <p className="p-8 text-center text-[12px] text-[var(--text-muted)]">Carregando objeto...</p>
            ) : !detail ? (
              <p className="p-8 text-center text-[12px] text-[var(--text-muted)]">Objeto não encontrado ou inativo.</p>
            ) : tableFields.length === 0 ? (
              <p className="p-8 text-center text-[12px] text-[var(--text-muted)]">Marque campos para exibição na tabela no Builder.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-[var(--page)] text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                    <tr>
                      {tableFields.map((field) => <th key={field.id} className="px-4 py-2.5 font-medium">{field.label}</th>)}
                      <th className="px-4 py-2.5 font-medium">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecords.map((record) => (
                      <tr key={record.id} className="border-t border-[var(--grid)] hover:bg-[var(--page)]">
                        {tableFields.map((field) => <td key={field.id} className="max-w-64 truncate px-4 py-3">{displayValue(record.dataJson[field.fieldKey])}</td>)}
                        <td className="whitespace-nowrap px-4 py-3">
                          <button type="button" onClick={() => startEdit(record)} className="mr-3 text-[var(--brand)] hover:underline">Editar</button>
                          <button type="button" disabled={busy} onClick={() => void removeRecord(record)} aria-label="Excluir registro" className="text-red-600 disabled:opacity-50"><Trash2 size={14} /></button>
                        </td>
                      </tr>
                    ))}
                    {filteredRecords.length === 0 && (
                      <tr><td colSpan={tableFields.length + 1} className="px-4 py-8 text-center text-[var(--text-muted)]">Nenhum registro encontrado.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </AuthGuard>
  );
}
