'use client';

import {
  getActiveCustomFieldOptions,
  resolveCustomFieldControlType,
  resolveCustomFieldLabel,
} from '@/lib/mappers';
import {
  isCustomFieldValueEmpty,
  isRequiredCustomField,
} from '@/lib/required-fields';
import type { GetflyCustomField } from '@/types/getfly';
import { WidgetSelect } from './WidgetSelect';

interface DynamicCustomFieldsProps {
  definitions: GetflyCustomField[];
  values: Record<string, string | boolean>;
  requireFields?: boolean;
  highlightMissing?: boolean;
  onChange: (fieldName: string, value: string | boolean) => void;
}

export function DynamicCustomFields({
  definitions,
  values,
  requireFields = false,
  highlightMissing = false,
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
          const label = resolveCustomFieldLabel(field);
          const currentValue = values[field.field_name];
          const controlType = resolveCustomFieldControlType(
            field.field_htmltype,
            field.field_name
          );
          const isRequired =
            requireFields && isRequiredCustomField(field.field_name);
          const isMissing =
            isRequired &&
            highlightMissing &&
            isCustomFieldValueEmpty(currentValue);
          const fieldBorderClass = isMissing
            ? 'border-red-400 bg-red-50/40'
            : 'border-slate-300 bg-white';

          if (controlType === 'checkbox') {
            const checked = currentValue === true || currentValue === '1';
            return (
              <label
                key={field.field_id}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs text-slate-800 ${
                  isMissing
                    ? 'border-red-400 bg-red-50/40'
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  required={isRequired}
                  onChange={(e) => onChange(field.field_name, e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                />
                <span>
                  {label}
                  {isRequired ? (
                    <span className="ml-0.5 text-red-500">*</span>
                  ) : null}
                </span>
              </label>
            );
          }

          if (controlType === 'select') {
            const selectedValue =
              typeof currentValue === 'string' ? currentValue : '';
            const activeOptions = getActiveCustomFieldOptions(
              field.options,
              selectedValue
            );

            return (
              <div key={field.field_id}>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  {label}
                  {isRequired ? (
                    <span className="ml-0.5 text-red-500">*</span>
                  ) : null}
                </label>
                <WidgetSelect
                  value={selectedValue}
                  label={label}
                  placeholder="-- Chọn --"
                  required={isRequired}
                  invalid={isMissing}
                  options={activeOptions.map((opt) => ({
                    value: opt.id,
                    label: opt.label,
                  }))}
                  onChange={(nextValue) => onChange(field.field_name, nextValue)}
                />
              </div>
            );
          }

          if (controlType === 'textarea') {
            return (
              <div key={field.field_id}>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  {label}
                  {isRequired ? (
                    <span className="ml-0.5 text-red-500">*</span>
                  ) : null}
                </label>
                <textarea
                  rows={2}
                  required={isRequired}
                  value={typeof currentValue === 'string' ? currentValue : ''}
                  onChange={(e) => onChange(field.field_name, e.target.value)}
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs text-slate-900 focus:border-orange-500 focus:outline-none ${fieldBorderClass}`}
                />
              </div>
            );
          }

          return (
            <div key={field.field_id}>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                {label}
                {isRequired ? (
                  <span className="ml-0.5 text-red-500">*</span>
                ) : null}
              </label>
              <input
                type={controlType}
                required={isRequired}
                value={typeof currentValue === 'string' ? currentValue : ''}
                onChange={(e) => onChange(field.field_name, e.target.value)}
                placeholder={controlType === 'url' ? 'https://...' : ''}
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs text-slate-900 focus:border-orange-500 focus:outline-none ${fieldBorderClass}`}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
