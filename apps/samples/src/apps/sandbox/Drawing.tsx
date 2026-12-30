import { useCallback, useState } from 'react';
import type { ElementType, ReactNode } from 'react';
import {
  Avatar, Badge, Button, Card, Checkbox, DeltaValue, Divider, EmptyState, ErrorSummary, FieldAction, Fieldset, IdChip, Inline, Input, MetadataGrid,
  NoteBlock, PageHeader, Pagination, Progress, SegmentedControl, Select, SeverityBadge, Skeleton, Sparkline, Stack, StatCard, Switch, Table, TableBody,
  TableCell, TableHead, TableHeader, TableRow, Tabs, TabsList, TabsPanel, TabsTab, Tag, TextArea, Toolbar, cn,
} from '@rtkelly-labs/design-system';
import type { PaginationProps, SegmentedControlProps } from '@rtkelly-labs/design-system';
import { isHandler, isPiece } from './draw';
import type { Piece } from './draw';
import type { ComponentName } from './drawn';
import { find } from './find';

/** The two that show only what they are told, given somewhere to keep it. */
function HeldSegmentedControl({ value, ...props }: SegmentedControlProps) {
  const [now, setNow] = useState(value);
  return <SegmentedControl {...props} value={now} onValueChange={setNow} />;
}
function HeldPagination({ currentPage, totalPages }: PaginationProps) {
  const [now, setNow] = useState(currentPage);
  return <Pagination totalPages={totalPages} currentPage={now} onPageChange={setNow} />;
}

const COMPONENTS: Record<ComponentName, ElementType> = {
  Avatar, Badge, Button, Card, Checkbox, DeltaValue, Divider, EmptyState, ErrorSummary, FieldAction, Fieldset, IdChip, Inline, Input, MetadataGrid,
  NoteBlock, PageHeader, Pagination: HeldPagination, Progress, SegmentedControl: HeldSegmentedControl, Select, SeverityBadge, Skeleton, Sparkline, Stack,
  StatCard, Switch, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Tabs, TabsList, TabsPanel, TabsTab, Tag, TextArea, Toolbar,
};

/** `scope` goes before every id, because a page has many drawings on it and each has a `field-0`. */
export function Drawn({ piece, scope }: { piece: Piece; scope: string }): ReactNode {
  const Component = piece.name === 'div' ? 'div' : COMPONENTS[piece.name];
  const props = Object.fromEntries(
    Object.entries(piece.props)
      .filter(([, value]) => !isHandler(value))
      .map(([key, value]) => {
        if (isPiece(value)) return [key, <Drawn key={key} piece={value} scope={scope} />];
        if (key === 'id') return [key, `${scope}-${value}`];
        if (key === 'errors') return [key, (value as { id: string }[]).map((one) => ({ ...one, id: `${scope}-${one.id}` }))];
        return [key, value];
      }),
  );
  if (piece.children.length === 0) return <Component {...props} />;
  return (
    <Component {...props}>
      {piece.children.map((child, i) => (typeof child === 'string' ? child : <Drawn key={i} piece={child} scope={scope} />))}
    </Component>
  );
}

/** A drawing on ground of its own, measured whenever its size changes. `level` puts it on one that is not the page's. */
export function Stage({ piece, scope, level, className, onFound }: { piece: Piece; scope: string; level?: string; className?: string; onFound: (found: readonly string[]) => void }) {
  const measure = useCallback((element: HTMLDivElement) => {
    const look = () => onFound(find(element));
    const observer = new ResizeObserver(look);
    observer.observe(element);
    // A prop can change what is inside without changing the size of it.
    const changes = new MutationObserver(look);
    changes.observe(element, { attributes: true, childList: true, subtree: true });
    return () => {
      observer.disconnect();
      changes.disconnect();
    };
  }, [onFound]);
  return (
    <div data-theme={level} className={cn('bg-surface-base p-4 text-content-primary', className)}>
      <div ref={measure} data-stage="">
        <Drawn piece={piece} scope={scope} />
      </div>
    </div>
  );
}
