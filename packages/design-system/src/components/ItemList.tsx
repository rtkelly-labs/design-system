import { useId } from 'react';
import type { HTMLAttributes, LiHTMLAttributes, ReactNode, RefAttributes } from 'react';
import { CheckIcon, FailedIcon, InfoIcon, WarningIcon, type Icon } from '../icons';
import { controlSizeAttribute } from '../lib/composition';
import { recipe } from '../lib/recipe';
import type { Intent } from '../lib/theme';
import type { ControlSize } from '../theme/media';

const ICON: Readonly<Record<Intent, Icon>> = { info: InfoIcon, success: CheckIcon, warning: WarningIcon, danger: FailedIcon };

// Where there is room, the list has the columns and every group and item takes them from it, so items line up across
// groups. It asks for 64rem, because with less than that facts and three buttons leave the description a sliver. A
// column no item fills is no width at all, which is why the space between two is the padding of the second and not a
// gap. Where there is no room, an item is a block of its own.
const itemList = recipe({
  slots: {
    root: '@container min-w-0 max-w-full [contain-intrinsic-inline-size:15rem] text-content-primary',
    list: 'm-0 list-none p-0 @5xl:grid @5xl:grid-cols-[fit-content(40%)_minmax(0,1fr)_repeat(2,fit-content(14rem))_max-content]',
    group: 'not-first:mt-6 @5xl:col-span-full @5xl:grid @5xl:grid-cols-subgrid',
    heading: 'm-0 border-b border-edge-subtle pb-2 wrap-anywhere type-group text-content-secondary @5xl:col-span-full',
    count: 'tabular-nums text-content-muted',
    groupList: 'm-0 list-none p-0 @5xl:col-span-full @5xl:grid @5xl:grid-cols-subgrid',
    item:
      'flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-edge-subtle py-3 last:border-b-0 '
      + '@5xl:col-span-full @5xl:grid @5xl:min-h-12 @5xl:grid-cols-subgrid @5xl:items-center @5xl:gap-x-0 @5xl:py-2 roomy:@5xl:py-3',
    main: 'flex min-w-0 grow basis-48 flex-col gap-1 @5xl:contents',
    name: 'min-w-0 wrap-anywhere type-body type-strong @5xl:col-start-1',
    body: 'flex min-w-0 flex-col gap-1 @5xl:col-start-2 @5xl:ps-6',
    status: 'min-w-0 wrap-anywhere type-note type-strong',
    icon: 'me-1',
    description: 'min-w-0 wrap-anywhere type-note text-content-secondary',
    facts: 'flex min-w-0 flex-wrap gap-x-4 type-data text-content-muted @5xl:contents',
    fact: 'min-w-0 wrap-anywhere @5xl:ps-6',
    actions: 'flex max-w-full shrink-0 flex-wrap items-center gap-control @5xl:col-start-5 @5xl:justify-end @5xl:ps-6',
  },
  variants: {
    intent: {
      none: { status: 'text-content-primary' },
      info: { status: 'text-intent-info' },
      success: { status: 'text-intent-success' },
      warning: { status: 'text-intent-warning' },
      danger: { status: 'text-intent-danger' },
    },
  },
  defaultVariants: { intent: 'none' },
});

const FACT_COLUMN = ['@5xl:col-start-3', '@5xl:col-start-4'] as const;

export interface ItemListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'className'> {
  /** `ItemListItem`s, or `ItemListGroup`s of them. Not both. */
  children: ReactNode;
  /** The name of the list, for where no heading over it says what it is a list of. Goes on the list itself. */
  'aria-label'?: string;
  /** The id of the heading over the list. Goes on the list itself. */
  'aria-labelledby'?: string;
  /** The control step of every item's actions. Default `sm`. */
  controlSize?: ControlSize;
  /** Merged into the classes of the box around the list. */
  className?: string;
}

/**
 * Things that each have a name and a state: jobs, keys, sources, worktrees.
 *
 * Use it where a table would hold one fact between its columns, and the reader looks for the item that needs them. Use
 * `DataTable` where they compare values down a column, sort or select.
 *
 * Put what needs somebody first, in an `ItemListGroup` of its own. Items line up across groups where the list has room
 * for columns. In a pane or on a phone each is a block: its name, its state, then the rest, and nothing is off the side.
 *
 * ```tsx
 * <ItemList>
 *   <ItemListGroup title="Failing" count={1}>
 *     <ItemListItem name="backup" intent="danger" status="Exited with code 1" facts={['Daily', '5h ago']} />
 *   </ItemListGroup>
 *   <ItemListGroup title="Passing" count={1}>
 *     <ItemListItem name="sync" description="Fetch every clone." facts={['Hourly', '7m ago']} />
 *   </ItemListGroup>
 * </ItemList>
 * ```
 */
export function ItemList(
  {
    ref,
    children,
    'aria-label': label,
    'aria-labelledby': labelledBy,
    controlSize = 'sm',
    className,
    ...props
  }: ItemListProps & RefAttributes<HTMLDivElement>,
) {
  const styles = itemList();
  return (
    <div ref={ref} data-slot="item-list" {...controlSizeAttribute(controlSize)} className={styles.root({ class: className })} {...props}>
      <ul aria-label={label} aria-labelledby={labelledBy} className={styles.list()}>{children}</ul>
    </div>
  );
}

export interface ItemListGroupProps extends Omit<LiHTMLAttributes<HTMLLIElement>, 'title' | 'className'> {
  /** What its items share, usually their state: `Failing`. */
  title: string;
  /** How many there are, beside the title. */
  count?: number;
  /** The level of the title, one below the heading the list is under. Default `2`. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** `ItemListItem`s. */
  children: ReactNode;
  /** Merged into the group's classes. */
  className?: string;
}

/** Items that share a state, under a heading that counts them. Goes in an `ItemList`. */
export function ItemListGroup(
  { ref, title, count, headingLevel = 2, children, className, ...props }: ItemListGroupProps & RefAttributes<HTMLLIElement>,
) {
  const id = useId();
  const styles = itemList();
  const Heading = `h${headingLevel}` as const;
  return (
    <li ref={ref} data-slot="item-list-group" className={styles.group({ class: className })} {...props}>
      <Heading className={styles.heading()}>
        <span id={id}>{title}</span>
        {count === undefined ? null : <> <span data-slot="item-list-count" className={styles.count()}>{count}</span></>}
      </Heading>
      <ul aria-labelledby={id} className={styles.groupList()}>{children}</ul>
    </li>
  );
}

export interface ItemListItemProps extends Omit<LiHTMLAttributes<HTMLLIElement>, 'className' | 'children'> {
  /** What it is called. May be a `Link` or a button that opens it. */
  name: ReactNode;
  /** What is wrong, or what it is waiting for, in a few words. Leave it out where the item needs nobody. */
  status?: ReactNode;
  /** What the status means: its colour, and the icon before it. */
  intent?: Intent;
  /** One sentence on what it is. */
  description?: ReactNode;
  /** Up to two short facts, such as how often and when last. The same kind in the same place on every item. */
  facts?: readonly [first: ReactNode, second?: ReactNode];
  /** What can be done about it. Name the item in each button's accessible name, after the words on it: `Run now: backup`. */
  actions?: ReactNode;
  /** Merged into the item's classes. */
  className?: string;
}

/** One thing in an `ItemList`: its name, its state, and what can be done about it. */
export function ItemListItem(
  { ref, name, status, intent, description, facts, actions, className, ...props }: ItemListItemProps & RefAttributes<HTMLLIElement>,
) {
  const styles = itemList({ intent: intent ?? 'none' });
  const StatusIcon = intent && ICON[intent];
  return (
    <li ref={ref} data-slot="item-list-item" data-intent={intent} className={styles.item({ class: className })} {...props}>
      <div className={styles.main()}>
        <div data-slot="item-list-name" className={styles.name()}>{name}</div>
        {status != null || description != null ? (
          <div className={styles.body()}>
            {status != null ? (
              <div data-slot="item-list-status" className={styles.status()}>
                {StatusIcon ? <StatusIcon className={styles.icon()} /> : null}
                {status}
              </div>
            ) : null}
            {description != null ? <div data-slot="item-list-description" className={styles.description()}>{description}</div> : null}
          </div>
        ) : null}
        {facts ? (
          <div className={styles.facts()}>
            {facts.map((fact, index) =>
              fact == null ? null : (
                <div key={FACT_COLUMN[index]} data-slot="item-list-fact" className={styles.fact({ class: FACT_COLUMN[index] })}>{fact}</div>
              ))}
          </div>
        ) : null}
      </div>
      {actions != null ? <div data-slot="item-list-actions" className={styles.actions()}>{actions}</div> : null}
    </li>
  );
}
