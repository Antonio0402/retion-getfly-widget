import { notFound } from 'next/navigation';
import { SetupHomeClient } from '@/components/SetupHomeClient';

export default function SetupHomePage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return <SetupHomeClient />;
}
