import { describe, expect, it } from 'vitest';

import { visibleText } from './visible-text.mjs';

const found = (source) => visibleText('X.tsx', source).map(({ kind, where, text }) => `${kind} ${where}: ${text}`);

describe('visibleText', () => {
  it('finds text between tags, and a string in braces there', () => {
    expect(found('const a = <p>Close dialog</p>;')).toEqual(['text text: Close dialog']);
    expect(found("const a = <p>{'to'}</p>;")).toEqual(['text text: to']);
  });

  it('follows a condition, a fallback and the holes of a template', () => {
    expect(found("const a = <p>{open ? 'Hide' : 'Show'}</p>;")).toEqual(['text text: Hide', 'text text: Show']);
    expect(found("const a = <p>{open && 'shown'}</p>;")).toEqual(['text text: shown']);
    expect(found("const a = <p>{`${n} ${n === 1 ? 'use' : 'uses'}`}</p>;")).toEqual(['text text: use', 'text text: uses']);
    expect(found('const a = <p>{`Page ${n} of ${total}`}</p>;')).toEqual(['text text: Page … of …']);
  });

  it('finds an attribute a reader meets, and a prop named like one', () => {
    expect(found('const a = <button aria-label="Close" />;')).toEqual(['attribute aria-label: Close']);
    expect(found('const a = <input placeholder={`Search ${name}`} />;')).toEqual(['attribute placeholder: Search …']);
    expect(found('const a = <Select emptyText="none" />;')).toEqual(['attribute emptyText: none']);
  });

  it('finds a default and a key named like one', () => {
    expect(found("function A({ closeLabel = 'close' }) {}")).toEqual(['default closeLabel: close']);
    expect(found("function A({ alt = 'Avatar' }) {}")).toEqual(['default alt: Avatar']);
    expect(found("function A({ thumbLabels = ['Minimum', 'Maximum'] }) {}")).toEqual(['default thumbLabels: Minimum', 'default thumbLabels: Maximum']);
    expect(found("function A({ thumbLabels = (['Low', 'High'] as const) }) {}")).toEqual(['default thumbLabels: Low', 'default thumbLabels: High']);
    expect(found("function A({ edgeLabels = 'auto' }) {}")).toEqual([]);
    expect(found("const a = { label: 'go' };")).toEqual(['property label: go']);
  });

  it('finds a sentence anywhere', () => {
    expect(found("const a = sorted ? 'Sort ascending' : 'Sort descending';")).toEqual(['sentence sentence: Sort ascending', 'sentence sentence: Sort descending']);
    expect(found('const a = `Updated ${age}`;')).toEqual(['sentence sentence: Updated …']);
  });

  it('passes what has no letter, a message, a class list and an address', () => {
    expect(found('const a = <p>·</p>;')).toEqual([]);
    expect(found('const a = <p aria-label={messages.close}>{messages.count(3)}</p>;')).toEqual([]);
    expect(found("const a = { label: 'type-label text-content-secondary' };")).toEqual([]);
    expect(found('const a = <a title="https://example.com/a" data-state="Open now" className="Flex row" />;')).toEqual([]);
  });

  it('takes lower case with a hyphen or a colon for words, where only words go', () => {
    expect(found('const a = <input placeholder="e-mail address" />;')).toEqual(['attribute placeholder: e-mail address']);
    expect(found('const a = <p>error: invalid input</p>;')).toEqual(['text text: error: invalid input']);
  });

  it('passes what is written for a developer', () => {
    expect(found("throw new Error('Tabs needs a value');")).toEqual([]);
    expect(found("console.warn('Tabs needs a value');")).toEqual([]);
  });

  it('says where', () => {
    expect(visibleText('src/A.tsx', '\n\nconst a = <p>Close</p>;')[0]).toMatchObject({ file: 'src/A.tsx', line: 3 });
  });
});
