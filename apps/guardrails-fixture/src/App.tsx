import React from 'react';
import { Button, Card, Badge, StatCard } from '@rtkelly-labs/design-system';

export const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-surface-base text-content-primary p-6 space-y-6">
      <header className="border-b border-edge-subtle pb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold font-display">
          Guardrails test application
        </h1>
        <Badge accent="info">Verified</Badge>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Compliance score" value="100%" subtitle="0 negative guardrail hits" />
        <StatCard title="Tokens grounded" value="--ds-*" subtitle="Dual-theme midnight & sketch" />
        <StatCard title="Border radius" value="0px" subtitle="Square corners everywhere" />
      </div>

      <Card variant="panel" className="p-4 space-y-4 border border-edge-default">
        <h2 className="text-base font-bold font-display">Operational surface</h2>
        <p className="text-sm text-content-secondary">
          All styles resolve cleanly through design-system semantic role tokens.
        </p>
        <div className="flex items-center gap-3">
          <Button variant="primary">Run audit</Button>
          <Button variant="secondary">Show diff</Button>
        </div>
      </Card>
    </div>
  );
};
