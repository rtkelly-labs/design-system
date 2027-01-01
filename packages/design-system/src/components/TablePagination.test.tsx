import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TablePagination } from './TablePagination';

const says = () => screen.getByRole('status').textContent;

describe('TablePagination', () => {
  it('says which rows these are, and stops at the last one', () => {
    const { rerender } = render(<TablePagination currentPage={2} pageSize={25} rowCount={3204} noun="runs" onPageChange={() => {}} />);
    expect(says()).toBe('26–50 of 3,204 runs');
    rerender(<TablePagination currentPage={129} pageSize={25} rowCount={3204} noun="runs" onPageChange={() => {}} />);
    expect(says()).toBe('3,201–3,204 of 3,204 runs');
    // A filter left fewer pages than the one being shown.
    rerender(<TablePagination currentPage={129} pageSize={25} rowCount={30} noun="runs" onPageChange={() => {}} />);
    expect(says()).toBe('26–30 of 30 runs');
  });

  it('claims no last page when the count is a guess or missing', () => {
    const { rerender } = render(<TablePagination currentPage={3} pageSize={25} rowCount={10000} rowCountIs="at-least" hasNext onPageChange={() => {}} />);
    expect(says()).toBe('51–75 of 10,000+ rows');
    expect(screen.queryByRole('button', { name: 'Page 400' })).toBeNull();
    rerender(<TablePagination currentPage={3} pageSize={25} rowCount={10000} rowCountIs="about" hasNext onPageChange={() => {}} />);
    expect(says()).toBe('51–75 of about 10,000 rows');
    rerender(<TablePagination currentPage={3} pageSize={25} onPageChange={() => {}} />);
    expect(says()).toBe('51–75 rows');
    expect(screen.getByRole('button', { name: 'Next Page' }).getAttribute('aria-disabled')).toBe('true');
    // None counted yet is not none.
    rerender(<TablePagination currentPage={2} pageSize={25} rowCount={0} rowCountIs="at-least" hasNext onPageChange={() => {}} />);
    expect(says()).toBe('26–50 rows');
    // The last page is where a caller can count: two full pages and the ten rows it has.
    rerender(<TablePagination currentPage={3} pageSize={25} rowCount={60} onPageChange={() => {}} />);
    expect(says()).toBe('51–60 of 60 rows');
  });

  it('has no pages to turn with one page or no rows', () => {
    const { rerender } = render(<TablePagination currentPage={1} pageSize={25} rowCount={9} onPageChange={() => {}} />);
    expect(says()).toBe('1–9 of 9 rows');
    expect(screen.queryByRole('navigation')).toBeNull();
    rerender(<TablePagination currentPage={1} pageSize={25} rowCount={0} noun="runs" onPageChange={() => {}} />);
    expect(says()).toBe('No runs');
  });

  it('goes to a page typed behind a gap, refuses one there is not, and submits no form around it', () => {
    const onPageChange = vi.fn();
    const onSubmit = vi.fn();
    render(<form onSubmit={onSubmit}><TablePagination currentPage={7} pageSize={25} rowCount={3204} onPageChange={onPageChange} /></form>);
    fireEvent.click(screen.getByRole('button', { name: 'Later pages. Go to page' }));
    const field = screen.getByLabelText('Page number, 1 to 129');
    fireEvent.change(field, { target: { value: '999' } });
    fireEvent.submit(field);
    expect(screen.getByText('There is no page 999.')).toBeDefined();
    expect(onPageChange).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: '90' } });
    fireEvent.submit(field);
    expect(onPageChange).toHaveBeenCalledExactlyOnceWith(90);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each([['129', 'Page 129'], ['90', 'Later pages. Go to page']])('after a jump to page %s, focus is on "%s"', async (to, name) => {
    function Held() {
      const [page, setPage] = useState(7);
      return <TablePagination currentPage={page} pageSize={25} rowCount={3204} onPageChange={setPage} />;
    }
    render(<Held />);
    const gap = screen.getByRole('button', { name: 'Later pages. Go to page' });
    gap.focus();
    fireEvent.click(gap);
    const field = screen.getByLabelText('Page number, 1 to 129');
    fireEvent.change(field, { target: { value: to } });
    fireEvent.submit(field);
    // Page 129 has no later gap, so the button that opened the field is gone.
    await waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toBe(name));
  });

  it('keeps the first row on screen when the page size changes, and offers a size it was not told of', () => {
    const onPageSizeChange = vi.fn();
    render(<TablePagination currentPage={5} pageSize={20} rowCount={500} onPageChange={() => {}} onPageSizeChange={onPageSizeChange} />);
    const size = screen.getByRole('combobox', { name: 'Per page' });
    expect(size.textContent).toContain('20');
    fireEvent.click(size);
    // Row 81 is first now, and is on page 2 of fifty.
    const fifty = screen.getByRole('option', { name: '50' });
    fireEvent.pointerDown(fifty, { pointerType: 'mouse' });
    fireEvent.click(fifty);
    expect(onPageSizeChange).toHaveBeenCalledWith(50, 2);
  });

  it('leaves the order of the sentence to its message, with the range strong wherever that puts it', () => {
    const labels = { status: (range: string, noun: string, count?: number) => `${count} ${noun}: ${range}` };
    const { rerender } = render(<TablePagination currentPage={2} pageSize={25} rowCount={100} labels={labels} onPageChange={() => {}} />);
    expect(says()).toBe('100 rows: 26–50');
    expect(screen.getByText('26–50').className).toContain('type-strong');
    rerender(<TablePagination currentPage={2} pageSize={25} rowCount={100} labels={{ status: () => 'Page two' }} onPageChange={() => {}} />);
    expect(says()).toBe('Page two');
  });

  it('says a page is loading while the last one is still shown', () => {
    render(<TablePagination currentPage={3} pageSize={25} rowCount={500} busy onPageChange={() => {}} />);
    expect(screen.getByText('Loading page 3')).toBeDefined();
  });
});
