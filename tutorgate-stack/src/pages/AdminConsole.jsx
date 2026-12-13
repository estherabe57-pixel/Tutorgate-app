import { useAuth } from '@/lib/AuthContext';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ShieldAlert } from 'lucide-react';
import CoverageTab from '@/components/admin/CoverageTab';
import TutorActivationTable from '@/components/admin/TutorActivationTable';
import ReportsTable from '@/components/admin/ReportsTable';
import SubscriptionsTable from '@/components/admin/SubscriptionsTable';

export default function AdminConsole() {
  const { user } = useAuth();
  if (!user) return null;

  if (user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-accent" />
        <h1 className="mt-4 font-heading font-semibold text-page-title">Admin access required</h1>
        <p className="mt-2 text-sm text-muted-foreground">The admin console is only available to workspace admins with two-factor authentication enabled.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Admin console</p>
      <h1 className="mt-2 font-heading font-semibold text-page-title">Activate, review and track</h1>
      <p className="mt-2 text-sm text-muted-foreground">Verify tutors, resolve reports, manage exam subscriptions and monitor curriculum coverage.</p>
      <Tabs defaultValue="coverage" className="mt-8">
        <TabsList className="rounded-full">
          <TabsTrigger value="coverage" className="rounded-full">Coverage</TabsTrigger>
          <TabsTrigger value="tutors" className="rounded-full">Tutors</TabsTrigger>
          <TabsTrigger value="reports" className="rounded-full">Reports</TabsTrigger>
          <TabsTrigger value="subs" className="rounded-full">Subscriptions</TabsTrigger>
        </TabsList>
        <TabsContent value="coverage" className="mt-6"><CoverageTab /></TabsContent>
        <TabsContent value="tutors" className="mt-6"><TutorActivationTable /></TabsContent>
        <TabsContent value="reports" className="mt-6"><ReportsTable /></TabsContent>
        <TabsContent value="subs" className="mt-6"><SubscriptionsTable /></TabsContent>
      </Tabs>
    </div>
  );
}