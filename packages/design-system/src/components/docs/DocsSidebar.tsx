'use client';

import { useCallback, useContext, useMemo, useState } from 'react';
import type { HTMLAttributes, RefAttributes } from 'react';
import { ChevronRightIcon } from '../../icons';
import { DocsLink } from './DocsLinkProvider';
import { cn } from '../../lib/recipe';
import { SidebarSectionsContext, type SectionOverrides } from './sidebarSections';
import { useMessages } from '../LocaleProvider';
import { docsSidebar as docsSidebarMessages } from '../../messages/en/shell';
import type { Labels, MessagesOf } from '../../messages/messages';

export interface DocsNavNode {
  label: string;
  /** Omit for a pure grouping node. */
  href?: string;
  items?: readonly DocsNavNode[];
  /** Start collapsed even when it does not contain the active page. */
  defaultCollapsed?: boolean;
}

export interface DocsSidebarProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The tree of pages. A node with `items` is a section. */
  nav: readonly DocsNavNode[];
  /** Current page path, matched against `href` to mark the active item. */
  currentPath?: string;
  /** Shown above the tree. Pass `null` to omit. */
  label?: string | null;
  /** Called after any nav link is clicked — close the mobile drawer here. */
  onNavigate?: () => void;
  /** Words to use instead of this component's own, for this one alone (ADR 0024). */
  labels?: Labels<'docsSidebar'>;
}

/** Does this subtree contain `path`? Drives auto-expansion of the active branch. */
function containsPath(node: DocsNavNode, path: string | undefined): boolean {
  if (!path) return false;
  if (node.href === path) return true;
  return (node.items ?? []).some((child) => containsPath(child, path));
}

/**
 * Collapsible documentation navigation tree.
 *
 * Groups containing the current page expand on mount and cannot be
 * force-collapsed by stale state — expansion is stored as an override keyed by
 * group path, so navigating into a collapsed section still reveals it.
 */
export function DocsSidebar({
  ref,
  nav,
  currentPath,
  label,
  onNavigate,
  className,
  labels,
  ...props
}: DocsSidebarProps & RefAttributes<HTMLElement>) {
  const messages = useMessages('docsSidebar', docsSidebarMessages, labels);
  const heading = label === undefined ? messages.label : label;
  const own = useState<SectionOverrides>({});
  const [overrides, setOverrides] = useContext(SidebarSectionsContext) ?? own;

  const toggle = useCallback((key: string, next: boolean) => {
    setOverrides((prev) => ({ ...prev, [key]: next }));
  }, [setOverrides]);

  return (
    <nav data-slot="docs-sidebar" ref={ref} className={cn('not-prose print:hidden', className)} aria-label={messages.nav} {...props}>
      {heading && <p className="docs-sidebar-label type-group">{heading}</p>}
      <NodeList
        nodes={nav}
        currentPath={currentPath}
        depth={0}
        path=""
        overrides={overrides}
        onToggle={toggle}
        onNavigate={onNavigate}
        messages={messages}
      />
    </nav>
  );
}

interface NodeListProps {
  nodes: readonly DocsNavNode[];
  currentPath: string | undefined;
  depth: number;
  path: string;
  overrides: Record<string, boolean>;
  onToggle: (key: string, next: boolean) => void;
  onNavigate: (() => void) | undefined;
  messages: MessagesOf<'docsSidebar'>;
}

function NodeList({ nodes, depth, path, ...rest }: NodeListProps) {
  return (
    <ul className="docs-sidebar-list" data-depth={depth}>
      {nodes.map((node, index) => (
        <NodeItem
          key={`${path}/${node.href ?? node.label}#${index}`}
          node={node}
          depth={depth}
          path={`${path}/${node.href ?? node.label}`}
          {...rest}
        />
      ))}
    </ul>
  );
}

interface NodeItemProps extends Omit<NodeListProps, 'nodes'> {
  node: DocsNavNode;
}

function NodeItem({
  node,
  currentPath,
  depth,
  path,
  overrides,
  onToggle,
  onNavigate,
  messages,
}: NodeItemProps) {
  const hasChildren = (node.items?.length ?? 0) > 0;
  const isActive = Boolean(node.href && node.href === currentPath);

  const onActiveBranch = useMemo(
    () => containsPath(node, currentPath),
    [node, currentPath],
  );

  // Precedence: an explicit user toggle wins; otherwise the branch holding the
  // current page is open, and `defaultCollapsed` decides the rest.
  const expanded =
    overrides[path] ?? (onActiveBranch || node.defaultCollapsed !== true);

  if (!hasChildren) {
    return (
      <li>
        {node.href ? (
          <DocsLink
            href={node.href}
            className={cn('docs-sidebar-link wrap-anywhere type-note large-targets:min-h-11 large-targets:content-center', isActive && 'type-strong')}
            data-active={isActive ? 'true' : undefined}
            onClick={onNavigate}
            {...(isActive ? { 'aria-current': 'page' as const } : {})}
          >
            {node.label}
          </DocsLink>
        ) : (
          <span className="docs-sidebar-link docs-sidebar-link-static wrap-anywhere type-note">{node.label}</span>
        )}
      </li>
    );
  }

  return (
    <li>
      <div className="docs-sidebar-group">
        <button
          type="button"
          // Drawn at 1.1rem; `after` is the hit area, 1.6rem, past the 24px WCAG 2.5.8 asks for.
          className="docs-sidebar-toggle relative after:absolute after:-inset-1"
          onClick={() => onToggle(path, !expanded)}
          aria-expanded={expanded}
          aria-label={expanded ? messages.collapse({ label: node.label }) : messages.expand({ label: node.label })}
        >
          <ChevronRightIcon size="sm"
 
 
 style={{
 transform: expanded ? 'rotate(90deg)' : 'none',
 transition: 'transform 0.15s ease',
 }} />
        </button>

        {node.href ? (
          <DocsLink
            href={node.href}
            className="docs-sidebar-link docs-sidebar-group-label wrap-anywhere type-note type-strong large-targets:min-h-11 large-targets:content-center"
            data-active={isActive ? 'true' : undefined}
            onClick={onNavigate}
            {...(isActive ? { 'aria-current': 'page' as const } : {})}
          >
            {node.label}
          </DocsLink>
        ) : (
          <button
            type="button"
            className="docs-sidebar-link docs-sidebar-group-label wrap-anywhere type-note type-strong"
            onClick={() => onToggle(path, !expanded)}
            aria-expanded={expanded}
          >
            {node.label}
          </button>
        )}
      </div>

      {expanded && (
        <NodeList
          nodes={node.items ?? []}
          currentPath={currentPath}
          depth={depth + 1}
          path={path}
          overrides={overrides}
          onToggle={onToggle}
          onNavigate={onNavigate}
          messages={messages}
        />
      )}
    </li>
  );
}
