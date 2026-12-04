"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Boxes,
  Check,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import DashboardWidgetBuilder from "@/components/dashboard-widget-builder";
import {
  createCustomField,
  createCustomObject,
  getDashboardLayout,
  deleteCustomField,
  deleteCustomObject,
  getCurrentUser,
  getUiLayout,
  listCustomFields,
  listCustomObjects,
  reorderCustomFields,
  saveUiLayout,
  updateCustomField,
  updateCustomObject,
  type CustomField,
  type CustomFieldType,
  type CustomObject,
  type DashboardWidget,
} from "@/lib/api";

type FieldDraft = {
  fieldKey: string;
  label: string;
  fieldType: CustomFieldType;
  required: boolean;
  options: string;
  section: string;
  gridWidth: number;
  showInKanban: boolean;
  showInTable: boolean;
};

const blankField: FieldDraft = {
  fieldKey: "",
  label: "",
  fieldType: "TEXT",
  required: false,
  options: "",
  section: "Details",
  gridWidth: 12,
  showInKanban: false,
  showInTable: true,
};

const defaultBlocks = ["pipeline_summary", "filters", "board"];

function messageOf(reason: unknown) {
  return reason instanceof Error ? reason.message : "Não foi possível concluir a operação.";
}

function fieldDraft(field: CustomField): FieldDraft {
  return {
    fieldKey: field.fieldKey,
    label: field.label,
    fieldType: field.fieldType,
    required: field.required,
    options: field.optionsJson.join(", "),
    section: field.section,
    gridWidth: field.gridWidth,
    showInKanban: field.showInKanban,
    showInTable: field.showInTable,
  };
}

export default function BuilderPage() {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [objects, setObjects] = useState<CustomObject[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [fields, setFields] = useState<CustomField[]>([]);
  const [sidebarLayout, setSidebarLayout] = useState<Record<string, unknown>>({});
  const [boardLayout, setBoardLayout] = useState<Record<string, unknown>>({});
  const [dashboardWidgets, setDashboardWidgets] = useState<DashboardWidget[]>([]);
  const [newObjectName, setNewObjectName] = useState("");
  const [newObjectLabel, setNewObjectLabel] = useState("");
  const [draft, setDraft] = useState<FieldDraft>(blankField);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedObject = objects.find((object) => object.id === selectedId) ?? null;
  const orderedObjects = useMemo(
    () => [...objects].sort((a, b) => a.menuOrder - b.menuOrder || a.label.localeCompare(b.label)),
    [objects]
  );
  const orderedFields = useMemo(
    () => [...fields].sort((a, b) => a.positionOrder - b.positionOrder || a.label.localeCompare(b.label)),
    [fields]
  );
  const blocks = Array.isArray(boardLayout.blocks)
    ? boardLayout.blocks.filter((block): block is string => typeof block === "string")
    : defaultBlocks;

  const loadFields = useCallback(async (objectId: string) => {
    const result = await listCustomFields(objectId);
    setFields(result);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const user = await getCurrentUser();
        if (!active) return;
        if (user.role !== "ADMIN") {
          setIsAdmin(false);
          setLoading(false);
          return;
        }
        setIsAdmin(true);
        const [availableObjects, sidebar, board, dashboard] = await Promise.all([
          listCustomObjects(),
          getUiLayout("sidebar_menu"),
          getUiLayout("opportunities_board"),
          getDashboardLayout(),
        ]);
        if (!active) return;
        setObjects(availableObjects);
        setSelectedId(availableObjects[0]?.id ?? "");
        setSidebarLayout(sidebar.layoutJson);
        setBoardLayout(board.layoutJson);
        setDashboardWidgets(dashboard.widgets);
      } catch (reason) {
        if (active) setError(messageOf(reason));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setFields([]);
      return;
    }
    void loadFields(selectedId).catch((reason: unknown) => setError(messageOf(reason)));
  }, [selectedId, loadFields]);

  async function createObject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const created = await createCustomObject({
        name: newObjectName.trim().toLowerCase().replaceAll(" ", "_"),
        label: newObjectLabel.trim(),
        pluralLabel: newObjectLabel.trim() + "s",
        icon: "Boxes",
        menuOrder: objects.length + 1,
        active: true,
      });
      setObjects((current) => [...current, created]);
      setSelectedId(created.id);
      setNewObjectName("");
      setNewObjectLabel("");
      setNotice("Objeto criado.");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  async function saveObject() {
    if (!selectedObject) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const updated = await updateCustomObject(selectedObject.id, {
        name: selectedObject.name,
        label: selectedObject.label,
        pluralLabel: selectedObject.pluralLabel,
        icon: selectedObject.icon,
        menuOrder: selectedObject.menuOrder,
        active: selectedObject.active,
      });
      setObjects((current) => current.map((object) => object.id === updated.id ? updated : object));
      setNotice("Configuração do objeto salva.");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  async function removeObject(object: CustomObject) {
    if (object.name === "contacts" || object.name === "opportunities") {
      setError("Os objetos nativos não podem ser removidos.");
      return;
    }
    if (!window.confirm(`Remover ${object.pluralLabel} e seus registros?`)) return;
    setError("");
    setBusy(true);
    try {
      await deleteCustomObject(object.id);
      const remaining = objects.filter((item) => item.id !== object.id);
      setObjects(remaining);
      setSelectedId(remaining[0]?.id ?? "");
      setNotice("Objeto removido.");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  async function saveField(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedObject) return;
    setError("");
    setNotice("");
    setBusy(true);
    const body = {
      objectId: selectedObject.id,
      fieldKey: draft.fieldKey.trim().toLowerCase().replaceAll(" ", "_"),
      label: draft.label.trim(),
      fieldType: draft.fieldType,
      required: draft.required,
      optionsJson: draft.fieldType === "SELECT"
        ? draft.options.split(",").map((option) => option.trim()).filter(Boolean)
        : [],
      section: draft.section.trim() || "Details",
      positionOrder: editingFieldId
        ? fields.find((field) => field.id === editingFieldId)?.positionOrder ?? fields.length
        : fields.length,
      gridWidth: draft.gridWidth,
      showInKanban: draft.showInKanban,
      showInTable: draft.showInTable,
    };
    try {
      if (editingFieldId) {
        await updateCustomField(editingFieldId, body);
        setNotice("Campo atualizado.");
      } else {
        await createCustomField(body);
        setNotice("Campo criado.");
      }
      await loadFields(selectedObject.id);
      setEditingFieldId(null);
      setDraft(blankField);
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  async function moveField(index: number, offset: number) {
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= orderedFields.length) return;
    const reordered = [...orderedFields];
    [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
    const payload = reordered.map((field, positionOrder) => ({
      id: field.id,
      positionOrder,
      section: field.section,
    }));
    setError("");
    try {
      const updated = await reorderCustomFields(payload);
      setFields(updated);
      setNotice("Posição do campo salva.");
    } catch (reason) {
      setError(messageOf(reason));
    }
  }

  async function removeField(field: CustomField) {
    if (!window.confirm(`Remover o campo “${field.label}”?`)) return;
    setError("");
    try {
      await deleteCustomField(field.id);
      setFields((current) => current.filter((item) => item.id !== field.id));
      setNotice("Campo removido.");
    } catch (reason) {
      setError(messageOf(reason));
    }
  }

  async function moveObject(index: number, offset: number) {
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= orderedObjects.length) return;
    const reordered = [...orderedObjects];
    [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
    setError("");
    setBusy(true);
    try {
      const updated = await Promise.all(reordered.map((object, menuOrder) =>
        updateCustomObject(object.id, {
          name: object.name,
          label: object.label,
          pluralLabel: object.pluralLabel,
          icon: object.icon,
          active: object.active,
          menuOrder,
        })
      ));
      setObjects(updated);
      const items = [
        { key: "dashboard", label: "Dashboard", href: "/", order: 0 },
        ...updated.filter((object) => object.active).map((object) => ({
          key: object.name,
          label: object.pluralLabel,
          href: object.name === "contacts" || object.name === "opportunities"
            ? `/${object.name}`
            : `/objects/${object.name}`,
          order: object.menuOrder + 1,
        })),
      ];
      const saved = await saveUiLayout("sidebar_menu", { ...sidebarLayout, items });
      setSidebarLayout(saved.layoutJson);
      setNotice("Ordem do menu salva.");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  async function saveBoardLayout() {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const saved = await saveUiLayout("opportunities_board", {
        ...boardLayout,
        blocks,
        cardFieldKeys: orderedFields.filter((field) => field.showInKanban).map((field) => field.fieldKey),
        tableFieldKeys: orderedFields.filter((field) => field.showInTable).map((field) => field.fieldKey),
      });
      setBoardLayout(saved.layoutJson);
      setNotice("Layout do pipeline salvo.");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  async function moveBlock(index: number, offset: number) {
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= blocks.length) return;
    const reordered = [...blocks];
    [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
    setBoardLayout((current) => ({ ...current, blocks: reordered }));
  }

  if (loading) return <div className="p-8 text-[13px] text-[var(--text-muted)]">Carregando CRM Builder...</div>;
  if (isAdmin === false) {
    return (
      <div className="m-8 flex max-w-xl items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
        <ShieldAlert size={18} className="mt-0.5 shrink-0" />
        <div><h1 className="text-[14px] font-semibold">Acesso restrito</h1><p className="mt-1 text-[12px]">A configuração de objetos e layouts está disponível somente para Administradores.</p></div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--brand)]">Administração do CRM</p>
          <h1 className="mt-1 text-2xl font-semibold">Objetos &amp; Layout</h1>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">Configure módulos, campos e posições sem alterar o código.</p>
        </div>
        <div className="rounded-md border border-[var(--grid)] bg-white px-3 py-2 text-[11px] text-[var(--text-secondary)]">
          Alterações salvas no PostgreSQL e lidas pelo CRM
        </div>
      </div>

      {(error || notice) && (
        <div role={error ? "alert" : "status"} className={`mb-4 rounded-md border px-3 py-2 text-[12px] ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
          {error || notice}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <section className="rounded-xl border border-[var(--grid)] bg-white p-4">
            <div className="mb-3 flex items-center gap-2"><Boxes size={15} className="text-[var(--brand)]" /><h2 className="text-[13px] font-semibold">Objetos</h2></div>
            <div className="space-y-1">
              {orderedObjects.map((object, index) => (
                <div key={object.id} className={`flex items-center gap-1 rounded-md ${selectedId === object.id ? "bg-[var(--sidebar-active)]" : "hover:bg-[var(--sidebar-hover)]"}`}>
                  <button type="button" onClick={() => setSelectedId(object.id)} className={`min-w-0 flex-1 truncate px-2.5 py-2 text-left text-[12px] ${selectedId === object.id ? "font-medium text-[var(--sidebar-active-text)]" : "text-[var(--sidebar-text)]"}`}>
                    {object.pluralLabel}{!object.active && <span className="ml-1 text-[10px] text-[var(--text-muted)]">(inativo)</span>}
                  </button>
                  <button type="button" title="Mover para cima" disabled={index === 0 || busy} onClick={() => void moveObject(index, -1)} className="rounded p-1 text-[var(--text-muted)] hover:bg-white disabled:opacity-30"><ArrowUp size={12} /></button>
                  <button type="button" title="Mover para baixo" disabled={index === orderedObjects.length - 1 || busy} onClick={() => void moveObject(index, 1)} className="rounded p-1 text-[var(--text-muted)] hover:bg-white disabled:opacity-30"><ArrowDown size={12} /></button>
                </div>
              ))}
            </div>
            <form onSubmit={createObject} className="mt-4 space-y-2 border-t border-[var(--grid)] pt-3">
              <p className="text-[11px] font-semibold">Novo objeto</p>
              <input required value={newObjectLabel} onChange={(event) => {
                const label = event.target.value;
                setNewObjectLabel(label);
                setNewObjectName(label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
              }} placeholder="Ex.: Empresa" className="w-full rounded-md border border-[var(--grid)] bg-transparent px-2.5 py-2 text-[11px] outline-none focus:border-[var(--brand)]" />
              <p className="text-[10px] text-[var(--text-muted)]">Chave: {newObjectName || "—"}</p>
              <button disabled={busy || !newObjectName} className="flex items-center gap-1.5 rounded-md bg-[var(--brand)] px-3 py-2 text-[11px] font-medium text-white disabled:opacity-50"><Plus size={12} /> Criar objeto</button>
            </form>
          </section>

          <section className="rounded-xl border border-[var(--grid)] bg-white p-4">
            <h2 className="mb-2 text-[13px] font-semibold">Navegação do CRM</h2>
            <p className="text-[10px] leading-4 text-[var(--text-muted)]">Use as setas dos objetos para alterar a ordem no menu lateral. A mudança é aplicada às telas do CRM.</p>
            <p className="mt-3 flex items-center gap-1 text-[10px] text-emerald-700"><Check size={12} /> Ordem atual: {String((sidebarLayout.items as unknown[] | undefined)?.length ?? orderedObjects.length)} itens</p>
          </section>
        </aside>

        <div className="space-y-5">
          <DashboardWidgetBuilder
            objects={objects}
            widgets={dashboardWidgets}
            onWidgetsChange={setDashboardWidgets}
          />
          {selectedObject ? (
            <>
              <section className="rounded-xl border border-[var(--grid)] bg-white p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div><p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--brand)]">Objeto</p><h2 className="mt-1 text-[15px] font-semibold">{selectedObject.pluralLabel}</h2></div>
                  <button type="button" disabled={busy} onClick={() => void removeObject(selectedObject)} className="flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-[10px] text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 size={12} /> Remover</button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="text-[10px] font-medium">Nome interno<input value={selectedObject.name} disabled className="mt-1 w-full rounded-md border border-[var(--grid)] bg-[var(--sidebar-hover)] px-2.5 py-2 font-mono text-[11px]" /></label>
                  <label className="text-[10px] font-medium">Singular<input value={selectedObject.label} onChange={(event) => setObjects((current) => current.map((item) => item.id === selectedId ? { ...item, label: event.target.value } : item))} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-transparent px-2.5 py-2 text-[11px]" /></label>
                  <label className="text-[10px] font-medium">Plural<input value={selectedObject.pluralLabel} onChange={(event) => setObjects((current) => current.map((item) => item.id === selectedId ? { ...item, pluralLabel: event.target.value } : item))} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-transparent px-2.5 py-2 text-[11px]" /></label>
                  <label className="text-[10px] font-medium">Ícone<select value={selectedObject.icon} onChange={(event) => setObjects((current) => current.map((item) => item.id === selectedId ? { ...item, icon: event.target.value } : item))} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-2.5 py-2 text-[11px]"><option value="Boxes">Caixas</option><option value="Users">Pessoas</option><option value="Target">Alvo</option></select></label>
                  <label className="flex items-end gap-2 pb-2 text-[10px] font-medium"><input type="checkbox" checked={selectedObject.active} onChange={(event) => setObjects((current) => current.map((item) => item.id === selectedId ? { ...item, active: event.target.checked } : item))} /> Ativo e visível no CRM</label>
                </div>
                <button type="button" disabled={busy} onClick={() => void saveObject()} className="mt-4 flex items-center gap-1.5 rounded-md border border-[var(--grid)] px-3 py-2 text-[11px] font-medium hover:bg-[var(--sidebar-hover)] disabled:opacity-50"><Save size={13} /> Salvar objeto</button>
              </section>

              <section className="rounded-xl border border-[var(--grid)] bg-white p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div><h2 className="text-[14px] font-semibold">Campos e posições</h2><p className="mt-1 text-[11px] text-[var(--text-muted)]">Reordene, agrupe em seções e escolha largura e visibilidade.</p></div>
                  <span className="rounded-full bg-[var(--sidebar-hover)] px-2.5 py-1 text-[10px]">{fields.length} campos</span>
                </div>
                <div className="mb-5 overflow-hidden rounded-lg border border-[var(--grid)]">
                  <div className="grid grid-cols-[1fr_110px_95px_70px_90px_90px] gap-2 bg-[var(--sidebar-hover)] px-3 py-2 text-[9px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <span>Campo</span><span>Seção</span><span>Tipo</span><span>Grade</span><span>Kanban</span><span>Tabela</span>
                  </div>
                  {orderedFields.map((field, index) => (
                    <div key={field.id} className="grid grid-cols-[1fr_110px_95px_70px_90px_90px] items-center gap-2 border-t border-[var(--grid)] px-3 py-2 text-[10px]">
                      <div className="flex min-w-0 items-center gap-1">
                        <button type="button" disabled={index === 0} title="Mover para cima" onClick={() => void moveField(index, -1)} className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--sidebar-hover)] disabled:opacity-30"><ArrowUp size={11} /></button>
                        <button type="button" disabled={index === orderedFields.length - 1} title="Mover para baixo" onClick={() => void moveField(index, 1)} className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--sidebar-hover)] disabled:opacity-30"><ArrowDown size={11} /></button>
                        <button type="button" onClick={() => { setEditingFieldId(field.id); setDraft(fieldDraft(field)); }} className="min-w-0 truncate text-left font-medium text-[var(--brand)] hover:underline">{field.label}<span className="ml-1 font-mono font-normal text-[var(--text-muted)]">{field.required ? "*" : ""} · {field.fieldKey}</span></button>
                      </div>
                      <span className="truncate">{field.section}</span><span>{field.fieldType}</span><span>{field.gridWidth}/12</span>
                      <span>{field.showInKanban ? "Visível" : "Oculto"}</span><span>{field.showInTable ? "Visível" : "Oculto"}</span>
                    </div>
                  ))}
                  {fields.length === 0 && <p className="px-4 py-6 text-center text-[11px] text-[var(--text-muted)]">Este objeto ainda não possui campos.</p>}
                </div>

                <form onSubmit={saveField} className="rounded-lg border border-[var(--grid)] bg-[var(--page)] p-4">
                  <div className="mb-3 flex items-center justify-between"><h3 className="text-[12px] font-semibold">{editingFieldId ? "Editar campo" : "Adicionar campo"}</h3>{editingFieldId && <button type="button" onClick={() => { setEditingFieldId(null); setDraft(blankField); }} className="text-[10px] text-[var(--brand)] hover:underline">Cancelar edição</button>}</div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="text-[10px] font-medium">Chave<input required pattern="[a-z][a-z0-9_]*" value={draft.fieldKey} onChange={(event) => setDraft((current) => ({ ...current, fieldKey: event.target.value }))} placeholder="ex.: renewal_date" className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-2.5 py-2 font-mono text-[11px]" /></label>
                    <label className="text-[10px] font-medium">Rótulo<input required value={draft.label} onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-2.5 py-2 text-[11px]" /></label>
                    <label className="text-[10px] font-medium">Tipo<select value={draft.fieldType} onChange={(event) => setDraft((current) => ({ ...current, fieldType: event.target.value as CustomFieldType }))} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-2.5 py-2 text-[11px]"><option>TEXT</option><option>NUMBER</option><option>CURRENCY</option><option>SELECT</option><option>DATE</option><option>BOOLEAN</option></select></label>
                    <label className="text-[10px] font-medium">Seção<input value={draft.section} onChange={(event) => setDraft((current) => ({ ...current, section: event.target.value }))} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-2.5 py-2 text-[11px]" /></label>
                    <label className="text-[10px] font-medium">Largura (1–12)<input type="number" min={1} max={12} value={draft.gridWidth} onChange={(event) => setDraft((current) => ({ ...current, gridWidth: Number(event.target.value) }))} className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-2.5 py-2 text-[11px]" /></label>
                    {draft.fieldType === "SELECT" && <label className="text-[10px] font-medium">Opções (separadas por vírgula)<input required value={draft.options} onChange={(event) => setDraft((current) => ({ ...current, options: event.target.value }))} placeholder="Ativo, Pausado" className="mt-1 w-full rounded-md border border-[var(--grid)] bg-white px-2.5 py-2 text-[11px]" /></label>}
                    <label className="flex items-end gap-2 pb-2 text-[10px] font-medium"><input type="checkbox" checked={draft.required} onChange={(event) => setDraft((current) => ({ ...current, required: event.target.checked }))} /> Obrigatório</label>
                    <label className="flex items-end gap-2 pb-2 text-[10px] font-medium"><input type="checkbox" checked={draft.showInKanban} onChange={(event) => setDraft((current) => ({ ...current, showInKanban: event.target.checked }))} /> Exibir no Kanban</label>
                    <label className="flex items-end gap-2 pb-2 text-[10px] font-medium"><input type="checkbox" checked={draft.showInTable} onChange={(event) => setDraft((current) => ({ ...current, showInTable: event.target.checked }))} /> Exibir na tabela</label>
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                    <button disabled={busy} className="flex items-center gap-1.5 rounded-md bg-[var(--brand)] px-3 py-2 text-[11px] font-medium text-white disabled:opacity-50"><Save size={12} /> {busy ? "Salvando..." : "Salvar campo"}</button>
                    {editingFieldId && <button type="button" onClick={() => { const field = fields.find((item) => item.id === editingFieldId); if (field) void removeField(field); }} className="flex items-center gap-1 rounded-md border border-red-200 px-3 py-2 text-[11px] text-red-600 hover:bg-red-50"><Trash2 size={12} /> Remover campo</button>}
                  </div>
                </form>
              </section>

              {selectedObject.name === "opportunities" && (
                <section className="rounded-xl border border-[var(--grid)] bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div><h2 className="text-[14px] font-semibold">Layout do pipeline</h2><p className="mt-1 text-[11px] text-[var(--text-muted)]">A ordem dos blocos é aplicada à tela de Opportunities.</p></div>
                    <button type="button" disabled={busy} onClick={() => void saveBoardLayout()} className="flex items-center gap-1.5 rounded-md bg-[var(--brand)] px-3 py-2 text-[11px] font-medium text-white disabled:opacity-50"><Save size={12} /> Salvar layout</button>
                  </div>
                  <div className="mt-4 space-y-1">
                    {blocks.map((block, index) => (
                      <div key={block} className="flex items-center gap-2 rounded-md border border-[var(--grid)] px-3 py-2 text-[11px]">
                        <span className="flex-1">{block.replaceAll("_", " ")}</span>
                        <button type="button" disabled={index === 0} onClick={() => void moveBlock(index, -1)} title="Mover para cima" className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--sidebar-hover)] disabled:opacity-30"><ArrowUp size={12} /></button>
                        <button type="button" disabled={index === blocks.length - 1} onClick={() => void moveBlock(index, 1)} title="Mover para baixo" className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--sidebar-hover)] disabled:opacity-30"><ArrowDown size={12} /></button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : (
            <section className="rounded-xl border border-[var(--grid)] bg-white p-8 text-center text-[12px] text-[var(--text-muted)]">Crie um objeto para começar a configurar campos e layouts.</section>
          )}
        </div>
      </div>
    </div>
  );
}
