'use client';

import { useState } from 'react';
import { Button, cn, Prose, Select } from '@rtkelly-labs/design-system';
import { CODE } from '@/apps/code/colours';
import { POST_FORMATS, type PostFormat } from '@/posts/formats';
import { PostFrame } from '@/posts/PostFrame';
import { POST_FPS, lastFrame, postById } from '@/posts/posts';
import { useClip } from '@/posts/useClip';
import { BEATS } from './beats';
import Rules from './rules.mdx';

const POST = postById('countdown')!;
const LAST = lastFrame(POST);
/** The ones that fit beside the list. Every size is in the studio. */
const FORMATS: readonly PostFormat[] = ['story', 'portrait', 'square'];

/** One clip to play and to stop on, with the rule behind each of its moments, and the rules in full. */
export default function ClipExample() {
  const [format, setFormat] = useState<PostFormat>('story');
  const { frame, playing, play, show } = useClip(LAST);
  const shown = frame ?? LAST;
  const current = BEATS.findLast((beat) => shown >= beat.at);

  return (
    <main id="main-content" className="px-4 py-8 sm:px-8 lg:px-12">
      <h1 className="m-0 font-display text-4xl font-black sm:text-5xl">A clip, taken apart</h1>
      <p className="mt-4 mb-8 max-w-prose text-lg text-content-secondary">
        Forty backgrounds, three accents, two surfaces, one system. It is made of parts the system already has, and of
        nothing else. Play it, then pick a moment to see why it is there.
      </p>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-12">
        <div>
          <div className="max-w-full overflow-x-auto">
            <PostFrame post={POST} format={format} frame={shown} />
          </div>
          <div className="mt-4 text-sm text-content-secondary">
            <span className="flex justify-between tabular-nums">
              <span>Frame {shown + 1} of {LAST + 1}</span>
              <span>{(shown / POST_FPS).toFixed(1)} s</span>
            </span>
            <input
              type="range"
              aria-label="Frame"
              min={0}
              max={LAST}
              value={shown}
              onChange={(event) => show(Number(event.target.value))}
              className="mt-2 block h-6 w-full cursor-pointer accent-accent-primary"
            />
          </div>
          <div className="mt-4 flex items-end gap-4">
            <Button variant="primary" onClick={() => (playing ? show(shown) : play(shown === LAST ? 0 : shown))}>{playing ? 'Pause' : 'Play'}</Button>
            <Select
              label="Format"
              value={format}
              options={FORMATS.map((id) => ({ value: id, label: POST_FORMATS[id].label }))}
              onValueChange={(next) => setFormat(next as PostFormat)}
              className="flex-1"
            />
          </div>
        </div>

        <ol className="m-0 list-none self-start border-t border-edge-default p-0">
          {BEATS.map((beat) => (
            <li key={beat.title} className="border-b border-edge-default">
              <button
                type="button"
                aria-current={beat === current ? 'step' : undefined}
                onClick={() => show(beat.at)}
                className="group grid w-full cursor-pointer grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3 border-0 bg-transparent px-2 py-3 text-left text-content-primary hover:bg-surface-raised aria-current:bg-surface-raised"
              >
                <span className="text-sm leading-6 text-content-muted tabular-nums group-aria-current:text-accent-primary">{(beat.at / POST_FPS).toFixed(1)} s</span>
                <span>
                  <span className="block font-bold group-aria-current:text-accent-primary">{beat.title}</span>
                  <span className="mt-1 block text-content-secondary">{beat.rule}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <Prose className={cn('mt-14 max-w-[68ch] text-lg', CODE)}>
        <Rules />
      </Prose>
    </main>
  );
}
