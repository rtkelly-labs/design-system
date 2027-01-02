import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sentence } from './sentence';

const drawn = (message: (values: { author: string; head: string; base: string }) => string) =>
  render(<p>{sentence(message, { author: <b>Ada</b>, head: <code>fix</code>, base: <code>main</code> })}</p>).container.innerHTML;

describe('sentence', () => {
  it('puts each element where the message has its value', () => {
    expect(drawn(({ author, head, base }) => `${author} wants to merge ${head} into ${base}`))
      .toBe('<p><bdi><b>Ada</b></bdi> wants to merge <bdi><code>fix</code></bdi> into <bdi><code>main</code></bdi></p>');
  });

  it('leaves the order to the message, which may say a value twice or not at all', () => {
    expect(drawn(({ author, head, base }) => `${base}に${head}を（${author}、${head}）`))
      .toBe('<p><bdi><code>main</code></bdi>に<bdi><code>fix</code></bdi>を（<bdi><b>Ada</b></bdi>、<bdi><code>fix</code></bdi>）</p>');
    expect(drawn(() => 'Ready')).toBe('<p>Ready</p>');
  });

  it('has an element for each value', () => {
    const one = ({ name }: { name: string }) => `Hello ${name}`;
    // @ts-expect-error there is no element for `name`
    sentence(one, {});
    // @ts-expect-error the message has no value `other`
    sentence(one, { name: 'Ada', other: 'Grace' });
  });
});
