'use client';

import { Plus, Trash2, Users } from 'lucide-react';
import type { WidgetContactRow } from '@/types/retion';

interface ContactsSectionProps {
  contacts: WidgetContactRow[];
  isUpdateMode: boolean;
  contactsDirty: boolean;
  onChange: (nextContacts: WidgetContactRow[]) => void;
}

export function ContactsSection({
  contacts,
  isUpdateMode,
  contactsDirty,
  onChange,
}: ContactsSectionProps) {
  const handleAdd = () => {
    onChange([
      ...contacts,
      {
        local_id: `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        first_name: '',
        email: '',
        phone_home: '',
        title: '',
      },
    ]);
  };

  const handleRemove = (localId: string) => {
    onChange(contacts.filter((row) => row.local_id !== localId));
  };

  const handleFieldChange = (
    localId: string,
    field: keyof Omit<WidgetContactRow, 'local_id' | 'contact_id'>,
    value: string
  ) => {
    onChange(
      contacts.map((row) =>
        row.local_id === localId ? { ...row, [field]: value } : row
      )
    );
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-slate-500" />
          <h3 className="text-xs font-semibold text-slate-800">
            Người liên hệ ({contacts.length})
          </h3>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2 py-1 text-[11px] font-medium text-orange-700 hover:bg-orange-100"
        >
          <Plus className="h-3 w-3" />
          Thêm liên hệ
        </button>
      </div>

      {isUpdateMode && !contactsDirty && contacts.length > 0 && (
        <p className="mt-1.5 text-[11px] text-slate-500">
          Chỉ gửi lại danh sách người liên hệ khi bạn chỉnh sửa mục này.
        </p>
      )}

      {contacts.length === 0 ? (
        <p className="mt-2 text-[11px] text-slate-400">
          Chưa có người liên hệ phụ (bỏ qua nếu không cần).
        </p>
      ) : (
        <div className="mt-2.5 space-y-2.5">
          {contacts.map((row, index) => (
            <div
              key={row.local_id}
              className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600">
                  Liên hệ #{index + 1}
                  {row.contact_id ? ` (ID: ${row.contact_id})` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemove(row.local_id)}
                  className="inline-flex items-center gap-1 text-[11px] text-red-600 hover:text-red-700"
                >
                  <Trash2 className="h-3 w-3" />
                  Xóa
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={row.first_name}
                  onChange={(e) =>
                    handleFieldChange(row.local_id, 'first_name', e.target.value)
                  }
                  placeholder="Tên người liên hệ *"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={row.phone_home}
                  onChange={(e) =>
                    handleFieldChange(row.local_id, 'phone_home', e.target.value)
                  }
                  placeholder="Số điện thoại"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
                />
                <input
                  type="email"
                  value={row.email}
                  onChange={(e) =>
                    handleFieldChange(row.local_id, 'email', e.target.value)
                  }
                  placeholder="Email"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={row.title}
                  onChange={(e) =>
                    handleFieldChange(row.local_id, 'title', e.target.value)
                  }
                  placeholder="Chức vụ"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
