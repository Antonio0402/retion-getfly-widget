'use client';

import { useState } from 'react';
import { Bug, ChevronDown, ChevronUp } from 'lucide-react';
import type { DebugEventEntry, RetionCustomerInfo } from '@/types/retion';

interface DebugInspectorProps {
  events: DebugEventEntry[];
  customerInfo: RetionCustomerInfo | null;
  defaultOpen?: boolean;
}

export function DebugInspector({
  events,
  customerInfo,
  defaultOpen = false,
}: DebugInspectorProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="rounded-xl border border-slate-200 bg-slate-900 text-slate-100">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-medium"
      >
        <span className="inline-flex items-center gap-1.5">
          <Bug className="h-4 w-4 text-amber-400" />
          Debug Payload Inspector ({events.length})
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-slate-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-400" />
        )}
      </button>

      {open && (
        <div className="space-y-2.5 border-t border-slate-800 p-3 text-xs">
          <div>
            <p className="font-semibold text-amber-300">
              CustomerInfo hiện tại:
            </p>
            <pre className="mt-1 max-h-40 overflow-auto rounded bg-slate-950 p-2.5 font-mono text-[11px] text-emerald-300">
              {JSON.stringify(customerInfo, null, 2)}
            </pre>
          </div>

          <div>
            <p className="font-semibold text-amber-300">
              Nhật ký sự kiện gần nhất:
            </p>
            {events.length === 0 ? (
              <p className="mt-1 text-slate-400">
                Chưa ghi nhận URL query / postMessage / API call nào.
              </p>
            ) : (
              <div className="mt-1 max-h-60 space-y-2 overflow-auto">
                {events.map((evt) => (
                  <div
                    key={evt.id}
                    className="rounded border border-slate-800 bg-slate-950 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="font-semibold text-sky-300">
                        [{evt.kind}] {evt.summary}
                      </span>
                      <span>{evt.timestamp}</span>
                    </div>
                    <pre className="mt-1 overflow-x-auto font-mono text-[11px] text-slate-200">
                      {JSON.stringify(evt.payload, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
