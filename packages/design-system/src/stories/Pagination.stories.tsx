import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Pagination } from '../components/Pagination';

const meta: Meta<typeof Pagination> = {
  title: 'Components/Navigation/Pagination',
  component: Pagination,
  tags: ['autodocs', 'stable'],
};

export default meta;
type Story = StoryObj<typeof Pagination>;

/**
 * The first page. Previous has nowhere to go, so it is muted and announced with
 * `aria-disabled` — still in place and still in the tab order, rather than a
 * gap or a control the keyboard skips.
 */
export const Default: Story = {
  args: { totalPages: 5, currentPage: 1 },
};

/**
 * Both ends live, and every page listed: at seven pages or fewer there is no
 * gap, because the whole run is shorter to read than any abbreviation of
 * it. The current page is a thicker piece of the rule, and bold.
 */
export const MiddlePage: Story = {
  args: { totalPages: 5, currentPage: 3 },
};

/** The last page — the mirror of `Default`, with next the unavailable end. */
export const LastPage: Story = {
  args: { totalPages: 5, currentPage: 5 },
};

/**
 * Twenty pages, on page 7: first, last, the current page with a neighbour
 * either side, and a gap for each run in between. Seven slots wherever the
 * current page is, each as wide as the longest number, so nothing moves as a
 * reader clicks along it. In a container under 30rem the list gives way to
 * `7 of 20` instead of wrapping onto a second line.
 */
export const ManyPages: Story = {
  args: { totalPages: 20, currentPage: 7 },
};

/**
 * The same twenty pages in a 360px pane on a wide window. The strip measures the pane, not the
 * window, so it shows `7 of 20` here too.
 */
export const InANarrowPane: Story = {
  args: { totalPages: 20, currentPage: 7 },
  render: (args) => (
    <div className="w-[360px] border border-edge-default p-4">
      <Pagination {...args} />
    </div>
  ),
};

/**
 * The first and the last page in a 240px pane. The row is one line on both, and
 * the same height, so going to the last page moves nothing under it.
 */
export const FirstAndLastInASidebar: Story = {
  args: { totalPages: 12, currentPage: 1 },
  render: (args) => (
    <div className="flex w-60 flex-col">
      <Pagination {...args} currentPage={1} label="First page" />
      <Pagination {...args} currentPage={12} label="Last page" />
    </div>
  ),
};

/**
 * Navigation mode. `getPageHref` renders anchors instead of buttons, for
 * crawlable pagination that survives middle-click; the ends carry
 * `rel="prev"` and `rel="next"`, which only mean something on a link.
 */
export const AsLinks: Story = {
  args: {
    totalPages: 4,
    currentPage: 2,
    getPageHref: (page) => `?page=${page}`,
  },
};

/** Navigation mode across enough pages to need both gaps. */
export const AsLinksManyPages: Story = {
  args: {
    totalPages: 100,
    currentPage: 50,
    getPageHref: (page) => `?page=${page}`,
  },
};

/** Nobody has counted the pages, so the strip ends at this one and next says whether there is more. */
export const UnknownLength: Story = {
  args: { currentPage: 8, hasNext: true },
};

/**
 * Callback mode, wired to state. Every control is a `<button type="button">`,
 * so dropping this inside a `<form>` never submits it.
 */
export const Interactive: Story = {
  render: function Render() {
    const [page, setPage] = useState(1);
    return <Pagination totalPages={20} currentPage={page} onPageChange={setPage} />;
  },
};
