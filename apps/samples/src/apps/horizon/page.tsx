import { cn } from '@rtkelly-labs/design-system';
import { CLEAR, Floor, Sun } from '../blog/Horizon';
import { FrontPage, TopRow } from '../front/Front';
import { STANDING, Title } from '../front/Title';

/** The horizon crosses the ring just below its middle, which leaves the most room inside. */
const LOW = 20;

/** A front page that is one screen: the blog's horizon, with a ring large enough for the title to stand in. */
export default function HorizonPage({ title }: { title?: string }) {
  return (
    <FrontPage path="/horizon/" places="/docs-home/" className="flex min-h-svh flex-col">
      {/* `--ring` is how high the ring stands. */}
      <main id="main-content" className="flex grow flex-col [--ring:51vw] sm:landscape:[--ring:min(58svh,50vw)]">
        <div className="relative isolate flex grow-2 flex-col overflow-clip max-lg:min-h-[calc(var(--ring)+3rem)] border-b-4 border-edge-strong">
          <TopRow start="/docs-home/#docs" />
          <div aria-hidden="true" className="absolute inset-y-0 left-1/2 -z-10 w-0">
            <Sun horizon={LOW} paper="tint" className="h-(--ring)" />
          </div>
          <Title className="mx-auto mt-auto w-[calc(var(--ring)*1.34)] text-center [--tall:calc(var(--ring)*0.66)]" textClassName={cn(STANDING, CLEAR)}>{title}</Title>
        </div>
        <div aria-hidden="true" className="relative min-h-40 grow overflow-hidden">
          <div className="absolute inset-y-0 left-1/2 w-0">
            <Floor horizon={LOW} sunClassName="w-[calc(var(--ring)*1.85)] origin-top scale-y-50" />
          </div>
        </div>
      </main>
    </FrontPage>
  );
}
