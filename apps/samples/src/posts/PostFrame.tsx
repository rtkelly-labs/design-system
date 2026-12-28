import { cn } from '@rtkelly-labs/design-system';
import { Drawing, Signature, signsItself } from './drawings';
import { POST_FORMATS, type PostFormat } from './formats';
import { stepped } from './motion';
import { lastFrame, type Post } from './posts';

/** One post at one frame of its clip. `data-post` is what `pnpm posts` captures. */
export function PostFrame({ post, format, frame, showSafe = false }: { post: Post; format: PostFormat; frame: number; showSafe?: boolean }) {
  const size = POST_FORMATS[format];
  return (
    <article
      data-post
      data-frame={frame}
      style={{ width: size.width, height: size.height, paddingTop: size.safe.top, paddingBottom: size.safe.bottom }}
      className={cn('relative isolate flex shrink-0 flex-col overflow-hidden bg-surface-base text-content-primary', size.width >= 900 ? 'px-14' : 'px-6')}
    >
      <Drawing post={post} size={size} frame={frame} progress={stepped(frame, lastFrame(post))} />
      {signsItself(post, size) ? null : <Signature size={size} />}
      {showSafe ? (
        <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between">
          {[size.safe.top, size.safe.bottom].map((height, index) => (
            <span key={index} style={{ height }} className="block border-2 border-dashed border-intent-danger" />
          ))}
        </div>
      ) : null}
    </article>
  );
}
