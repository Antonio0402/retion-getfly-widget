import { Suspense } from 'react';
import { CustomerForm } from '@/components/widget/CustomerForm';

export default function WidgetPage() {
  return (
    <main className="mx-auto min-h-[300px] w-full max-w-[395px] bg-slate-50">
      <Suspense
        fallback={
          <div className="p-3 text-xs text-slate-500">
            Đang khởi tạo Widget Getfly CRM...
          </div>
        }
      >
        <CustomerForm />
      </Suspense>
    </main>
  );
}
