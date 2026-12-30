'use client';

import { forwardRef, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from './Button';
import { Input } from './Input';
import { Popover } from './Popover';
import type { PopoverProps } from './Popover';

interface JumpProps {
  totalPages: number;
  currentPage: number;
  onPageChange: (page: number) => void;
}

function JumpForm({ totalPages, currentPage, onPageChange }: JumpProps) {
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  // Opened to type a number, so the number is where it starts, and not the cross.
  useEffect(() => field.current?.focus(), []);
  const wanted = Number(text);
  const bad = text !== '' && !(Number.isInteger(wanted) && wanted >= 1 && wanted <= totalPages);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    // A portal's events still reach the form its trigger is in.
    event.stopPropagation();
    if (text !== '' && !bad) onPageChange(wanted);
  };
  return (
    <form onSubmit={submit} className="flex flex-col items-start gap-2">
      <Input
        ref={field}
        label={`Page number, 1 to ${totalPages.toLocaleString('en')}`}
        size="sm"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        placeholder={String(currentPage)}
        error={bad ? `There is no page ${text}.` : undefined}
        onChange={(event) => setText(event.target.value)}
      />
      <Button type="submit" size="sm">Go</Button>
    </form>
  );
}

type PageJumpProps = JumpProps & Omit<PopoverProps, 'title' | 'children' | 'open' | 'defaultOpen' | 'onOpenChange'>;

/** A field for a page number, opened from `trigger`. Internal: `TablePagination` puts it behind the gaps in the page list. */
export const PageJump = forwardRef<HTMLDivElement, PageJumpProps>(function PageJump({ totalPages, currentPage, onPageChange, align = 'center', ...props }, ref) {
  const [open, setOpen] = useState(false);
  return (
    <Popover ref={ref} title="Go to page" align={align} open={open} onOpenChange={setOpen} {...props}>
      <JumpForm totalPages={totalPages} currentPage={currentPage} onPageChange={(to) => { setOpen(false); onPageChange(to); }} />
    </Popover>
  );
});
