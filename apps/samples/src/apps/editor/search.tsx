'use client';

import { useMemo, useState } from 'react';
import type { RefObject } from 'react';
import { Command } from 'cmdk';
import { Search as SearchIcon } from 'lucide-react';
import { nameOf, search } from './data';
import type { Found, Sources } from './data';

export interface SearchProps {
  sources: Sources;
  text: string;
  onText: (text: string) => void;
  onGo: (found: Found) => void;
  field: RefObject<HTMLInputElement | null>;
}

/**
 * Search the project, from the bar. It is one field for a file by its name and
 * a line by what is in it, and while it holds something every match in the open
 * file is marked, so there is no second search for that.
 *
 * cmdk has the keyboard and the listbox. The matching stays in `search`: cmdk
 * ranks by a fuzzy score, and lines of code are wanted in the order they come.
 */
export function Search({ sources, text, onText, onGo, field }: SearchProps) {
  const [open, setOpen] = useState(false);
  const found = useMemo(() => search(sources, text), [sources, text]);
  const wanted = text.trim();
  return (
    <Command
      label="Search the project"
      shouldFilter={false}
      loop
      // Ctrl K is this field's own shortcut.
      vimBindings={false}
      className="flex h-full min-w-0 flex-1 shrink! outline-none sm:relative"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        onText('');
        setOpen(false);
      }}
    >
      {/* eslint-disable-next-line jsx-a11y/label-has-associated-control -- cmdk's input is in it, and has a name of its own */}
      <label className="flex h-full min-w-0 flex-1 cursor-text items-center gap-2 border-l border-edge-default px-3 -outline-offset-2 outline-accent-primary strong:border-l-2 strong:border-edge-strong focus-within:bg-surface-raised has-focus-visible:outline-2 sm:gap-3 sm:px-4">
        <SearchIcon aria-hidden="true" className="size-5 shrink-0 text-content-secondary" />
        <Command.Input
          ref={field}
          aria-keyshortcuts="Control+K Meta+K"
          placeholder="Search"
          value={text}
          onValueChange={(next) => {
            onText(next);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 font-sans text-base text-content-primary outline-none! placeholder:text-content-secondary"
        />
        <kbd className="font-sans text-sm text-content-secondary max-lg:hidden">Ctrl K</kbd>
      </label>
      {/* Let down from the field, or from the whole bar on a phone. Always there, because the field names it. */}
      <Command.List
        label="Found in the project"
        hidden={!open || wanted === ''}
        // The field keeps focus, or the list would shut before the click.
        onMouseDown={(event) => event.preventDefault()}
        className="absolute inset-x-0 top-full border-2 border-edge-strong bg-surface-raised py-1 whitespace-normal shadow-hard-lg [&[hidden]]:hidden max-sm:border-x-0"
      >
        <Command.Empty className="px-4 py-2 text-sm text-content-secondary">Nothing in this project matches “{wanted}”.</Command.Empty>
        {found.map((one) => (
          <Command.Item
            key={one.id}
            value={one.id}
            onSelect={() => {
              setOpen(false);
              onGo(one);
            }}
            className="group flex min-h-8 cursor-pointer items-baseline gap-x-6 px-4 py-1.5 text-sm text-content-primary data-[selected=true]:bg-accent-primary data-[selected=true]:text-content-inverse pointer-coarse:min-h-11 pointer-coarse:py-2.5"
          >
            {one.kind === 'file'
              ? <span className="font-semibold">{one.text}</span>
              : <code className="min-w-0 flex-1 truncate font-mono">{one.text}</code>}
            {one.kind === 'line' && <span className="shrink-0 text-content-muted group-data-[selected=true]:text-inherit">{nameOf(one.path)}, line {one.line}</span>}
          </Command.Item>
        ))}
      </Command.List>
    </Command>
  );
}
