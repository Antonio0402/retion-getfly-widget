import { Suspense } from 'react';
import { CustomerForm } from '@/components/widget/CustomerForm';

export default function WidgetPage() {
  return (
    <main className="min-h-screen bg-slate-50">
      <Suspense
        fallback={
          <div className="mx-auto max-w-md p-4 text-xs text-slate-500">
            Đang khởi tạo Widget Getfly CRM...
          </div>
        }
      >
        <CustomerForm />
      </Suspense>
    </main>
  );
}
