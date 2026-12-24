'use client';

import { useSearchParams } from 'next/navigation';
import { Community, Resources } from '@/components/admin/community';
import { Accounts } from '@/components/admin/accounts';
import { Jobs, Questions } from '@/components/admin/content';
import { Refunds } from '@/components/admin/refunds';
import { Overview } from '@/components/admin/overview';
import { Activity, Settings } from '@/components/admin/platform';

export default function AdminPage() {
  const params = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const admins = params.get('role') === 'admin';
  const pages = {
    overview: <Overview />,
    users: <Accounts admins={admins} />,
    approvals: <Accounts approvals />,
    refunds: <Refunds />,
    questions: <Questions />,
    jobs: <Jobs />,
    resources: <Resources />,
    community: <Community />,
    analytics: <Overview analytics />,
    activity: <Activity />,
    settings: <Settings />,
  };
  return <div className="admin-space tool-page" key={tab + admins}>
    {Object.hasOwn(pages, tab) ? pages[tab] : pages.overview}
  </div>;
}
