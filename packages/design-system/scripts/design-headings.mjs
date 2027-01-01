/** The headings of `DESIGN.md`, in order, each with the numbered section it is in and whether it is divided further. */
export function designHeadings(source) {
  let section = 0;
  const all = [...source.matchAll(/^(##|###) (?:(\d+)\. )?(.+)$/gm)].map(([, level, number, says]) => {
    if (number) section = Number(number);
    return { section, says, level };
  });
  return all.map(({ level, ...one }, at) => ({ ...one, divided: level === '##' && all[at + 1]?.level === '###' }));
}
