import { Suspense } from 'react';
import { CustomerForm } from '@/components/widget/CustomerForm';

export default function WidgetPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-slate-50">
      <Suspense
        fallback={
          <div className="p-4 text-sm text-slate-500">
            Đang khởi tạo Widget Getfly CRM...
          </div>
        }
      >
        <CustomerForm />
      </Suspense>
    </main>
  );
}
