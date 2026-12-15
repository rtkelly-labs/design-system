/**
 * A visual review, recorded: each page compared with itself drawn strong (the
 * root) and drawn at the default weight (the candidate), at desktop width.
 *
 * The figures are fixed, so the sample renders the same every time. They were
 * measured once by the compendium's review edition (`pnpm compendium --edition
 * review`, harness/compendium/diff.ts) on design-system 0.21-preview and are
 * illustrative here: the thumbnails are this build, live. Colour values are
 * described, not written out (colour by role, budget zero).
 */
import type { DeltaSignificance } from '@rtkelly-labs/design-system';

export type ChangeKind = 'restyled' | 'resized' | 'moved' | 'added' | 'removed';

export interface ViewChange {
  kind: ChangeKind;
  /** What changed, e.g. `shadow 4px 4px offset → none`. */
  text: string;
  /** How many elements changed this way. */
  count: number;
}

export interface ReviewedView {
  slug: string;
  title: string;
  /** Share of the screen restyled, resized, added or removed, 0..1. Reflow counts zero. */
  share: number;
  counts: Record<ChangeKind, number>;
  changes: readonly ViewChange[];
}

export const ROOT = { label: 'strong', weight: 'strong', note: 'the original drawing' } as const;
export const CANDIDATE = { label: 'default', weight: 'default', note: 'quiet unless asked' } as const;

/** The design system's own bands (DeltaValue's DEFAULT_SIGNIFICANCE). */
export const BANDS: Required<DeltaSignificance> = { noise: 0.02, major: 0.1 };

export const VIEWS: readonly ReviewedView[] = [
  {
    "slug": "observability",
    "title": "Observability console",
    "share": 0.0419,
    "counts": {
      "restyled": 6,
      "resized": 0,
      "moved": 0,
      "added": 0,
      "removed": 0
    },
    "changes": [
      {
        "kind": "restyled",
        "text": "border colour changed",
        "count": 5
      },
      {
        "kind": "restyled",
        "text": "shadow 2px 2px offset → none",
        "count": 2
      }
    ]
  },
  {
    "slug": "landing-page",
    "title": "SaaS landing page",
    "share": 0.0371,
    "counts": {
      "restyled": 3,
      "resized": 0,
      "moved": 0,
      "added": 0,
      "removed": 0
    },
    "changes": [
      {
        "kind": "restyled",
        "text": "shadow 4px 4px offset → none",
        "count": 2
      },
      {
        "kind": "restyled",
        "text": "border colour changed",
        "count": 1
      }
    ]
  },
  {
    "slug": "pull-request",
    "title": "Pull request",
    "share": 0.0265,
    "counts": {
      "restyled": 1,
      "resized": 0,
      "moved": 0,
      "added": 0,
      "removed": 0
    },
    "changes": [
      {
        "kind": "restyled",
        "text": "border colour changed",
        "count": 1
      },
      {
        "kind": "restyled",
        "text": "shadow 4px 4px offset → none",
        "count": 1
      }
    ]
  },
  {
    "slug": "review-report",
    "title": "Review report",
    "share": 0.0265,
    "counts": {
      "restyled": 1,
      "resized": 0,
      "moved": 0,
      "added": 0,
      "removed": 0
    },
    "changes": [
      {
        "kind": "restyled",
        "text": "border colour changed",
        "count": 1
      },
      {
        "kind": "restyled",
        "text": "shadow 4px 4px offset → none",
        "count": 1
      }
    ]
  },
  {
    "slug": "kanban",
    "title": "Kanban board",
    "share": 0.0252,
    "counts": {
      "restyled": 21,
      "resized": 0,
      "moved": 0,
      "added": 0,
      "removed": 0
    },
    "changes": [
      {
        "kind": "restyled",
        "text": "shadow 3px 3px offset → none",
        "count": 10
      },
      {
        "kind": "restyled",
        "text": "border colour changed",
        "count": 7
      },
      {
        "kind": "restyled",
        "text": "shadow 4px 4px offset → none",
        "count": 1
      },
      {
        "kind": "restyled",
        "text": "shadow 2px 2px offset → none",
        "count": 3
      }
    ]
  },
  {
    "slug": "inbox",
    "title": "Inbox",
    "share": 0.0184,
    "counts": {
      "restyled": 13,
      "resized": 0,
      "moved": 0,
      "added": 0,
      "removed": 0
    },
    "changes": [
      {
        "kind": "restyled",
        "text": "border colour changed",
        "count": 13
      },
      {
        "kind": "restyled",
        "text": "shadow 2px 2px offset → none",
        "count": 4
      }
    ]
  },
  {
    "slug": "settings",
    "title": "Repository settings",
    "share": 0.0109,
    "counts": {
      "restyled": 2,
      "resized": 0,
      "moved": 0,
      "added": 0,
      "removed": 0
    },
    "changes": [
      {
        "kind": "restyled",
        "text": "shadow 2px 2px offset → none",
        "count": 1
      },
      {
        "kind": "restyled",
        "text": "border colour changed",
        "count": 1
      }
    ]
  },
  {
    "slug": "calendar",
    "title": "Calendar",
    "share": 0.002,
    "counts": {
      "restyled": 1,
      "resized": 0,
      "moved": 0,
      "added": 0,
      "removed": 0
    },
    "changes": [
      {
        "kind": "restyled",
        "text": "shadow 4px 4px offset → none",
        "count": 1
      }
    ]
  },
  {
    "slug": "editor",
    "title": "Editor workbench",
    "share": 0.0015,
    "counts": {
      "restyled": 1,
      "resized": 0,
      "moved": 0,
      "added": 0,
      "removed": 0
    },
    "changes": [
      {
        "kind": "restyled",
        "text": "border colour changed",
        "count": 1
      }
    ]
  }
];
