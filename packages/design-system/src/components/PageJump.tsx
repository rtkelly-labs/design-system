'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent, RefAttributes } from 'react';
import { Button } from './Button';
import { Input } from './Input';
import { Popover } from './Popover';
import type { PopoverProps } from './Popover';
import { useMessages } from './LocaleProvider';
import { pageJump as pageJumpMessages } from '../messages/en/controls';
import type { Labels, MessagesOf } from '../messages/messages';

interface JumpProps {
  totalPages: number;
  currentPage: number;
  onPageChange: (page: number) => void;
}

function JumpForm({ totalPages, currentPage, onPageChange, messages }: JumpProps & { messages: MessagesOf<'pageJump'> }) {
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
        label={messages.label({ total: totalPages })}
        size="sm"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        placeholder={String(currentPage)}
        error={bad ? messages.noPage({ typed: text }) : undefined}
        onChange={(event) => setText(event.target.value)}
      />
      <Button type="submit" size="sm">{messages.go}</Button>
    </form>
  );
}

type PageJumpProps = JumpProps & Omit<PopoverProps, 'title' | 'children' | 'open' | 'defaultOpen' | 'onOpenChange' | 'labels'> & {
  /** Words to use instead of this component's own, and its popover's, for this one alone (ADR 0024). */
  labels?: Labels<'pageJump'> & Labels<'popover'>;
};

/** A field for a page number, opened from `trigger`. Internal: `TablePagination` puts it behind the gaps in the page list. */
export function PageJump({ ref, totalPages, currentPage, onPageChange, align = 'center', labels, ...props }: PageJumpProps & RefAttributes<HTMLDivElement>) {
  const messages = useMessages('pageJump', pageJumpMessages, labels);
  const [open, setOpen] = useState(false);
  return (
    <Popover ref={ref} title={messages.title} labels={labels} align={align} open={open} onOpenChange={setOpen} {...props}>
      <JumpForm messages={messages} totalPages={totalPages} currentPage={currentPage} onPageChange={(to) => { setOpen(false); onPageChange(to); }} />
    </Popover>
  );
}
