import { expect, it } from 'vitest';
import { looksOf } from './looks';

it.each([
  ['p-4', 'padding-x padding-y'],
  ['max-sm:ps-control', 'padding-x'],
  ['hover:bg-surface-raised', 'ground'],
  ['text-content-muted/50', 'ink'],
  ['text-[#fff]', 'ink'],
  ['text-control-md/4', 'type'],
  ['text-[calc(1rem-2px)]', 'type'],
  ['text-(length:--ds-type-body)', 'type'],
  ['border-t-2', 'border'],
  ['focus-visible:outline-content-inverse!', 'outline'],
  ['shadow-hard-md', 'shadow'],
  ['[&:hover]:underline', 'type'],
  ['[[data-barred]_&]:bg-transparent', 'ground'],
  ['[&:has(>svg)]:p-4', 'padding-x padding-y'],
  ['[&:not(:hover)_svg]:p-4', ''],
  ['[background-color:red]', 'ground'],
  ['[padding-block:0]', 'padding-y'],
  // Placing, sizing, and what is on something else.
  ['text-center', ''],
  ['border-collapse', ''],
  ['-mt-2', ''],
  ['h-control-md', ''],
  ['[&_svg]:p-2', ''],
  ['[&>[data-slot=card]]:p-2', ''],
  ['before:border', ''],
  ['print:prose-code:border', ''],
  ['peer', ''],
])('%s changes "%s"', (name, looks) => expect(looksOf(name).join(' ')).toBe(looks));
