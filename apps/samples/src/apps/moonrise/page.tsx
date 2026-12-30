import { Sun } from '../blog/Horizon';
import { WaterPage } from '../still-water/page';

/** Still water, with the blog's ring coming up behind the title. */
export default function MoonrisePage({ title }: { title?: string }) {
  return (
    <WaterPage path="/moonrise/" title={title} className="[--sky:1] [--stretch:2.6] [--tall:26vw] sm:landscape:[--sky:1.3] sm:landscape:[--stretch:2] sm:landscape:[--tall:26svh]">
      <Sun horizon={40} paper="none" className="h-[min(84%,52vw)]" />
    </WaterPage>
  );
}
