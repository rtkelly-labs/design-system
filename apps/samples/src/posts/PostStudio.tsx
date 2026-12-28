'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { Button, CodeBlock, Select, Switch, useTheme } from '@rtkelly-labs/design-system';
import { POST_FORMATS, POST_FORMAT_IDS, isPostFormat } from './formats';
import type { PostFormat } from './formats';
import { POSTS, POST_FPS, framesIn, lastFrame, postById } from './posts';
import { PostFrame } from './PostFrame';

const never = () => () => {};
const search = () => window.location.search;

/**
 * Every post in every frame, still or playing, with the command that writes the
 * file. `?post=`, `?format=` and `?frame=` pin what is shown. A capture then
 * asks for each frame with a `post-frame` event, and it is on the page when the
 * event returns.
 */
export function PostStudio() {
  const asked = new URLSearchParams(useSyncExternalStore(never, search, () => ''));
  const [picked, setPicked] = useState<{ post?: string; format?: PostFormat }>({});
  const [frame, setFrame] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [showSafe, setShowSafe] = useState(false);
  const { level } = useTheme();

  const post = postById(picked.post ?? asked.get('post')) ?? POSTS[0]!;
  const askedFormat = asked.get('format');
  const format = picked.format ?? (isPostFormat(askedFormat) ? askedFormat : 'story');
  const end = lastFrame(post);
  const askedFrame = asked.get('frame');
  const shown = Math.min(end, Math.max(0, frame ?? (askedFrame === null ? end : Math.trunc(Number(askedFrame)) || 0)));

  useEffect(() => {
    const show = (event: Event) => flushSync(() => setFrame((event as CustomEvent<number>).detail));
    window.addEventListener('post-frame', show);
    return () => window.removeEventListener('post-frame', show);
  }, []);

  // The preview alone keeps time. It asks for whichever frame is due, so a slow machine drops frames and stays in step.
  useEffect(() => {
    if (!playing) return undefined;
    let request = 0;
    let began: number | undefined;
    const tick = (now: number) => {
      began ??= now;
      const due = Math.floor(((now - began) / 1000) * POST_FPS);
      setFrame(Math.min(due, end));
      if (due < end) request = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [playing, end]);

  const pick = (next: { post?: string; format?: PostFormat }) => {
    setPlaying(false);
    setFrame(null);
    setPicked((was) => ({ ...was, ...next }));
  };
  const size = POST_FORMATS[format];
  const name = `--post ${post.id} --format ${format} --level ${level}`;

  return (
    <main id="main-content" className="flex flex-col gap-8 p-4 sm:p-8 xl:flex-row xl:items-start [[data-embed]_&]:p-0">
      <div className="max-w-full shrink-0 overflow-x-auto">
        <PostFrame post={post} format={format} frame={shown} showSafe={showSafe} />
      </div>
      <div className="flex max-w-xl min-w-0 flex-1 flex-col gap-5 [[data-embed]_&]:hidden">
        <p className="m-0 text-content-secondary">
          Posts are laid out at the width of a phone and saved at {size.scale} times that, so the type is as big in the
          feed as it is here. This one is saved at {size.width * size.scale} by {size.height * size.scale}.
        </p>
        <Select
          label="Post"
          value={post.id}
          options={POSTS.map((each) => ({ value: each.id, label: each.label }))}
          onValueChange={(next) => pick({ post: next })}
        />
        <Select
          label="Format"
          value={format}
          options={POST_FORMAT_IDS.map((id) => ({ value: id, label: POST_FORMATS[id].label }))}
          onValueChange={(next) => pick({ format: next as PostFormat })}
        />
        <Switch
          label="Show what the app covers"
          helperText="In a story, the app draws its own header and reply bar over the marked bands."
          checked={showSafe}
          onCheckedChange={setShowSafe}
        />
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="primary" onClick={() => { setFrame(0); setPlaying(true); }} disabled={playing}>Play clip</Button>
          <span className="text-sm text-content-muted tabular-nums">Frame {shown + 1} of {framesIn(post)}, {POST_FPS} a second</span>
        </div>
        <CodeBlock title="Save the image" language="bash">{`pnpm posts ${name}`}</CodeBlock>
        <CodeBlock title="Save the clip" language="bash">{`pnpm posts ${name} --clip`}</CodeBlock>
      </div>
    </main>
  );
}
