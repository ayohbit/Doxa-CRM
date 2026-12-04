"use client";

import type { CustomField } from "@/lib/api";

export default function CustomFieldsInputs({
  fields,
  values,
  onChange,
}: {
  fields: CustomField[];
  values: Record<string, unknown>;
  onChange: (fieldKey: string, value: unknown) => void;
}) {
  if (fields.length === 0) return null;

  const grouped = fields.reduce<Record<string, CustomField[]>>((sections, field) => {
    (sections[field.section] ??= []).push(field);
    return sections;
  }, {});

  return (
    <div className="space-y-4">
      {Object.entries(grouped).map(([section, sectionFields]) => (
        <section key={section} className="space-y-2 border-t border-[var(--grid)] pt-3">
          <h3 className="text-[11px] font-semibold text-[var(--text-primary)]">{section}</h3>
          <div className="grid grid-cols-2 gap-3">
            {sectionFields.map((field) => {
              const value = values[field.fieldKey];
              const inputClass =
                "mt-1 w-full rounded border border-[var(--grid)] bg-white px-2 py-1.5 text-[13px]";
              return (
                <label
                  key={field.id}
                  style={{ gridColumn: field.gridWidth > 6 ? "span 2 / span 2" : "span 1 / span 1" }}
                  className="text-[12px] font-medium text-[var(--text-secondary)]"
                >
                  {field.label}{field.required && <span className="ml-1 text-red-600">*</span>}
                  {field.fieldType === "BOOLEAN" ? (
                    <input
                      type="checkbox"
                      checked={value === true}
                      onChange={(event) => onChange(field.fieldKey, event.target.checked)}
                      className="ml-2"
                    />
                  ) : field.fieldType === "SELECT" ? (
                    <select
                      required={field.required}
                      value={typeof value === "string" ? value : ""}
                      onChange={(event) => onChange(field.fieldKey, event.target.value)}
                      className={inputClass}
                    >
                      <option value="">Selecione...</option>
                      {field.optionsJson.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  ) : (
                    <input
                      type={
                        field.fieldType === "DATE"
                          ? "date"
                          : field.fieldType === "NUMBER" || field.fieldType === "CURRENCY"
                            ? "number"
                            : "text"
                      }
                      step={field.fieldType === "NUMBER" || field.fieldType === "CURRENCY" ? "any" : undefined}
                      required={field.required}
                      value={value == null ? "" : String(value)}
                      onChange={(event) => onChange(
                        field.fieldKey,
                        field.fieldType === "NUMBER" || field.fieldType === "CURRENCY"
                          ? event.target.value === "" ? "" : Number(event.target.value)
                          : event.target.value
                      )}
                      className={inputClass}
                    />
                  )}
                </label>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
