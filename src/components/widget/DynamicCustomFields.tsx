'use client';

import { resolveCustomFieldOption } from '@/lib/mappers';
import type { GetflyCustomField } from '@/types/getfly';

interface DynamicCustomFieldsProps {
  definitions: GetflyCustomField[];
  values: Record<string, string | boolean>;
  onChange: (fieldName: string, value: string | boolean) => void;
}

export function DynamicCustomFields({
  definitions,
  values,
  onChange,
}: DynamicCustomFieldsProps) {
  if (definitions.length === 0) {
    return null;
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3">
      <h3 className="text-xs font-semibold text-slate-800">
        Trường dữ liệu tùy chỉnh ({definitions.length})
      </h3>

      <div className="mt-2.5 space-y-2.5">
        {definitions.map((field) => {
          const label = field.field_description || field.field_name;
          const currentValue = values[field.field_name];

          if (field.field_htmltype === 'checkbox') {
            const checked = currentValue === true || currentValue === '1';
            return (
              <label
                key={field.field_id}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs text-slate-800"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => onChange(field.field_name, e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                />
                <span>{label}</span>
              </label>
            );
          }

          if (field.field_htmltype === 'select') {
            return (
              <div key={field.field_id}>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  {label}
                </label>
                <select
                  value={typeof currentValue === 'string' ? currentValue : ''}
                  onChange={(e) => onChange(field.field_name, e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-orange-500 focus:outline-none"
                >
                  <option value="">-- Chọn --</option>
                  {(field.options ?? []).map((opt, idx) => {
                    const resolved = resolveCustomFieldOption(opt);
                    return (
                      <option key={`${resolved.id}-${idx}`} value={resolved.id}>
                        {resolved.label}
                      </option>
                    );
                  })}
                </select>
              </div>
            );
          }

          if (field.field_htmltype === 'textarea') {
            return (
              <div key={field.field_id}>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  {label}
                </label>
                <textarea
                  rows={2}
                  value={typeof currentValue === 'string' ? currentValue : ''}
                  onChange={(e) => onChange(field.field_name, e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-orange-500 focus:outline-none"
                />
              </div>
            );
          }

          return (
            <div key={field.field_id}>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                {label}
              </label>
              <input
                type={field.field_htmltype === 'href' ? 'url' : 'text'}
                value={typeof currentValue === 'string' ? currentValue : ''}
                onChange={(e) => onChange(field.field_name, e.target.value)}
                placeholder={
                  field.field_htmltype === 'href' ? 'https://...' : ''
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-orange-500 focus:outline-none"
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
