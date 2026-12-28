'use client';

import type { ReactNode } from 'react';
import { BACKGROUNDS, GeneratedBackground, Terminal, TimeSeriesChart, cn } from '@rtkelly-labs/design-system';
import type { TimeSeries } from '@rtkelly-labs/design-system';
import { MiniApp } from '@/cards/MiniApp';
import { EPOCH, seeded } from '@/data/fixtures';
import { Countdown } from './countdown/Countdown';
import type { PostFrameSize } from './formats';
import { during, steadily } from './motion';
import type { Post } from './posts';

export interface DrawingProps<K extends Post['kind']> {
  post: Extract<Post, { kind: K }>;
  size: PostFrameSize;
  /** 0 on the first frame of the clip, 1 on the last, which is the still. */
  progress: number;
}

/** A square and a link preview have half the room of a story, so they say the same with less. */
const isSmall = (size: PostFrameSize) => size.height < 400;
/** Watched from further away than a phone is held, so its type is larger. */
const isVideo = (size: PostFrameSize) => size.width >= 900;

function Title({ size, children }: { size: PostFrameSize; children: ReactNode }) {
  const step = isVideo(size) ? 'text-6xl' : size.shape === 'tall' ? 'text-[2.75rem]' : isSmall(size) ? 'text-3xl' : 'text-4xl';
  // The leading comes after the size: a size brings its own, and `cn` keeps the last.
  return <h2 className={cn('m-0 font-display font-extrabold text-balance', step, 'leading-[1.02]')}>{children}</h2>;
}

/** One turn of a background at its own pace, as `GeneratedBackground` plays it on a page. */
const LOOP_SECONDS = 12;

/** Words on a picture stand on a panel of their own, so the picture can be at full strength. */
function Announce({ post, size, progress }: DrawingProps<'announce'>) {
  const background = BACKGROUNDS.find((each) => each.name === post.background);
  if (!background) throw new Error(`No background "${post.background}", asked for by the post "${post.id}"`);
  const arrived = during(progress, 0.05, 0.4);
  return (
    <>
      <GeneratedBackground
        background={background}
        use="art"
        at={(progress * post.seconds * background.pace) / LOOP_SECONDS}
        // Composed in the post's own proportions, so a tall frame is filled and not cropped out of a wide one.
        scene={{ width: size.width * 2, height: size.height * 2 }}
        className="-z-10"
      />
      <div
        className={cn('mt-auto border-2 border-edge-strong bg-surface-base p-5 shadow-hard-lg', size.shape === 'wide' && 'max-w-[62%]')}
        style={{ transform: `translateY(${(1 - arrived) * 110}%)` }}
      >
        <Title size={size}>{post.title}</Title>
        <p className={cn('m-0 mt-3 leading-snug text-content-secondary', isVideo(size) ? 'text-2xl' : 'text-lg')}>{post.detail}</p>
      </div>
    </>
  );
}

function BigNumber({ post, size, progress }: DrawingProps<'number'>) {
  const shown = Math.round(post.value * during(progress, 0, 0.7));
  return (
    <div className={cn('flex flex-1 gap-x-8', size.shape === 'wide' ? 'items-center' : 'flex-col justify-center')}>
      <span
        className="font-display leading-[0.8] font-extrabold text-accent-primary tabular-nums"
        style={{ fontSize: size.shape === 'tall' ? 250 : size.height * (size.shape === 'wide' ? 0.6 : 0.5) }}
      >
        {shown}{post.unit}
      </span>
      <div className={size.shape === 'wide' ? '' : 'mt-6'}><Title size={size}>{post.title}</Title></div>
    </div>
  );
}

const MINUTE = 60_000;
/** An hour of latency in which the slowest requests climb before the rest do. */
const LATENCY: readonly TimeSeries[] = [['p50', 90, 0, 60], ['p95', 190, 110, 38], ['p99', 280, 420, 22]].map(([label, base, rise, from]) => {
  const random = seeded(Number(base));
  return {
    id: String(label),
    label: String(label),
    points: Array.from({ length: 31 }, (_, i) => {
      const minute = i * 2;
      const climb = Math.min(1, Math.max(0, (minute - Number(from)) / 20));
      return [EPOCH + minute * MINUTE, Math.round(Number(base) + random.int(-14, 14) + Number(rise) * climb * climb)] as const;
    }),
  };
});

function Chart({ post, size, progress }: DrawingProps<'chart'>) {
  const drawn = Math.max(2, Math.round(31 * steadily(progress, 0, 0.85)));
  const room = size.height - size.safe.top - size.safe.bottom;
  return (
    <>
      <Title size={size}>{post.title}</Title>
      <div className="mt-auto pt-3">
        <TimeSeriesChart
          title="Request latency"
          showTitle={false}
          unit="ms"
          // Fewer things on the plot than a page would have: a post is read in a second.
          colorStrategy="emphasis"
          emphasisSeriesId={post.emphasis}
          legend="inline"
          strokeWidth={size.shape === 'wide' ? 3 : 2.5}
          points="none"
          yDomain={[0, 800]}
          range={{ from: EPOCH, to: EPOCH + 60 * MINUTE }}
          // What is left under the title, which runs to three lines on a phone and one on a wide frame.
          height={Math.round(room * (isVideo(size) ? 0.52 : size.shape === 'wide' ? 0.55 : isSmall(size) ? 0.42 : 0.48))}
          series={LATENCY.map((series) => ({ ...series, points: series.points.slice(0, drawn) }))}
        />
        <p className={cn('m-0 mt-1 text-content-muted', isVideo(size) ? 'text-xl' : 'text-sm')}>{post.note}</p>
      </div>
    </>
  );
}

function Shell({ post, size, progress }: DrawingProps<'terminal'>) {
  const typed = post.command.slice(0, Math.round(post.command.length * steadily(progress, 0.05, 0.5)));
  const output = isSmall(size) ? post.output.slice(-2) : post.output;
  const lines = Math.floor(output.length * steadily(progress, 0.55, 0.85));
  const finished = progress >= 0.85;
  return (
    <>
      <Title size={size}>{post.title}</Title>
      <div className={cn('min-h-0 flex-1 border-2 border-edge-strong shadow-hard-lg', isSmall(size) ? 'mt-4' : 'mt-6')}>
        <Terminal
          label="Installing the package"
          wrap
          className={isVideo(size) ? '[&]:p-6 [&]:text-2xl' : isSmall(size) ? '[&]:text-sm' : '[&]:text-base'}
          runs={[{ id: 'install', command: typed, output: output.slice(0, lines).join('\n'), exitCode: finished ? 0 : undefined }]}
        />
      </div>
    </>
  );
}

/** Who the post is from. It is in every frame, because a post travels without its caption. */
export function Signature({ size }: { size: PostFrameSize }) {
  return (
    <p data-signature className={cn('relative m-0 mt-3 self-start bg-surface-base font-bold', isVideo(size) ? 'text-xl' : 'text-sm')}>
      design-system.ryankelly.dev
    </p>
  );
}

/** Whether a drawing places the signature itself, because it runs off the bottom of the frame. */
export const signsItself = (post: Post, size: PostFrameSize) => post.kind === 'countdown' || (post.kind === 'screen' && size.shape !== 'wide');

/** A phone, cropped by the frame. The screen in it is 312px wide or more, so its components are at their real size. */
function Screen({ post, size, progress }: DrawingProps<'screen'>) {
  const arrived = during(progress, 0, 0.6);
  const wide = size.shape === 'wide';
  return (
    <div className={cn('flex min-h-0 flex-1', wide ? 'gap-8' : 'flex-col gap-5')}>
      <div className={wide ? 'flex-1 self-center' : ''}>
        <Title size={size}>{post.title}</Title>
        <p className={cn('m-0 mt-3 text-content-muted', isVideo(size) ? 'text-xl' : 'text-sm')}>{post.detail}</p>
        {wide ? null : <Signature size={size} />}
      </div>
      <div
        className={cn('relative shrink-0', wide ? 'w-[312px]' : 'w-full')}
        style={{ transform: `translateY(${(1 - arrived) * 100}%)` }}
      >
        <div className="absolute inset-x-0 top-0 border-4 border-edge-strong bg-surface-raised shadow-hard-lg">
          <div className="flex justify-center border-b-2 border-edge-subtle py-2"><span className="h-1.5 w-14 bg-edge-strong" /></div>
          <div className="p-3 pb-8"><MiniApp /></div>
        </div>
      </div>
    </div>
  );
}

export function Drawing({ post, size, progress, frame }: { post: Post; size: PostFrameSize; progress: number; frame: number }) {
  switch (post.kind) {
    case 'announce': return <Announce post={post} size={size} progress={progress} />;
    case 'number': return <BigNumber post={post} size={size} progress={progress} />;
    case 'chart': return <Chart post={post} size={size} progress={progress} />;
    case 'terminal': return <Shell post={post} size={size} progress={progress} />;
    // Times its own poses.
    case 'countdown': return <Countdown frame={frame} size={size} />;
    case 'screen': return <Screen post={post} size={size} progress={progress} />;
  }
}
