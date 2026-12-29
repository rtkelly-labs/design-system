'use client';

import { useState } from 'react';
import { Button, DataTable } from '@rtkelly-labs/design-system';
import { DEPLOYMENTS } from '@/data/fixtures';

// Out here, so that choosing a row does not hand the table new data, which would send it back to page 1.
const ROWS = [...DEPLOYMENTS];

export default function SelectableTable() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Button disabled={selected.size === 0} onClick={() => setSelected(new Set())}>
          Clear selection
        </Button>
        <span role="status">{selected.size} selected</span>
      </div>
      <DataTable
        caption="Deployments"
        data={ROWS}
        pageSize={6}
        keyExtractor={(row) => row.id}
        selectedKeys={selected}
        onSelectionChange={setSelected}
        isRowSelectable={(row) => (row.status === 'BUILDING' ? 'Still building' : true)}
        columns={[
          { header: 'ID', accessor: 'id', rowHeader: true, className: 'font-mono' },
          { header: 'Service', accessor: 'service' },
          { header: 'Status', accessor: 'status' },
        ]}
      />
    </div>
  );
}
