import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { TablePagination } from '../components/TablePagination';
import type { TablePaginationProps } from '../components/TablePagination';

/** A pager that keeps its own page and size, so the story can be used. */
function Held({ currentPage, pageSize, onPageSizeChange, ...props }: TablePaginationProps) {
  const [at, setAt] = useState({ page: currentPage, size: pageSize });
  return (
    <TablePagination
      {...props}
      currentPage={at.page}
      pageSize={at.size}
      onPageChange={(page) => setAt({ ...at, page })}
      onPageSizeChange={onPageSizeChange && ((size, page) => setAt({ size, page }))}
    />
  );
}

const meta: Meta<typeof TablePagination> = {
  title: 'Components/Navigation/TablePagination',
  component: TablePagination,
  tags: ['autodocs', 'experimental'],
  args: { currentPage: 7, pageSize: 25, rowCount: 3204, noun: 'runs' },
  render: (args) => <Held {...args} />,
};

export default meta;
type Story = StoryObj<typeof TablePagination>;

/** Press a gap to type a page number. In a narrow container, press `7 of 129`. */
export const Default: Story = {};

/** With `onPageSizeChange`, the reader chooses the page size. The first row stays on screen when it changes. */
export const PageSizes: Story = { args: { onPageSizeChange: () => {} } };

/** Some servers cannot say how many rows there are, so the foot says only what is true. */
export const HowMany: Story = {
  render: () => (
    <div className="flex flex-col gap-8">
      <Held label="Exact" noun="runs" currentPage={7} pageSize={25} rowCount={3204} onPageChange={() => {}} />
      <Held label="At least" noun="runs" currentPage={4} pageSize={25} rowCount={10000} rowCountIs="at-least" hasNext onPageChange={() => {}} />
      <Held label="About" noun="runs" currentPage={2} pageSize={25} rowCount={48000} rowCountIs="about" hasNext onPageChange={() => {}} />
      <Held label="Not known" noun="runs" currentPage={5} pageSize={25} onPageChange={() => {}} />
      <Held label="One page" noun="runs" currentPage={1} pageSize={25} rowCount={9} onPageChange={() => {}} />
      <Held label="None" noun="runs" currentPage={1} pageSize={25} rowCount={0} onPageChange={() => {}} />
    </div>
  ),
};

/** The next page is on its way, and the rows on screen are still the last one's. */
export const Busy: Story = { args: { busy: true } };
