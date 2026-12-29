'use client';

import { DataTable } from '@rtkelly-labs/design-system';
import { DEPLOYMENTS } from '@/data/fixtures';

const rows = DEPLOYMENTS.slice(0, 6);

export default function BasicTable() {
  return (
    <DataTable
      caption="Latest deployments"
      data={[...rows]}
      keyExtractor={(row) => row.id}
      columns={[
        { header: 'Service', accessor: 'service', rowHeader: true },
        { header: 'Region', accessor: 'region' },
        { header: 'Branch', accessor: 'branch' },
        { header: 'Commit', accessor: 'commit' },
      ]}
    />
  );
}
