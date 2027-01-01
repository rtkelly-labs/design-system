# Skills for working on this repository

For agents changing the code here. The skills the package ships to its consumers are in `packages/design-system/skills`.

`stress-test` is ours: tools and techniques for hunting bugs before a release.

`react-best-practices` and `composition-patterns` are from
[vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) at
`18e8440f8e9eebe072fe1617bf19af957e942a97`, by Vercel, under the MIT licence its README and each `SKILL.md` name.
Two things differ from the originals: each `SKILL.md` has an *In this repository* section, and the parts that repeat
the rules (`REFERENCE.md`, `README.md`, `metadata.json`, the rule template) are left out. To update one, copy it again
at a newer commit, put that section back and change the commit here.

`component-docs`, `storybook-setup`, `storybook-upgrade`, `test-stories`, `ui-review` and `write-stories` are Storybook's
own ([storybookjs/skills](https://github.com/storybookjs/skills)). `storybook upgrade` writes them, here and in
`.agents/skills`, with their versions in `skills-lock.json` and a section in the root `AGENTS.md`. Do not edit them: the
next upgrade replaces them.

What a tool can check is in the lint instead: effects that need not be effects, and a `useSyncExternalStore` that
subscribes again on every render.

## MIT licence

Copyright (c) Vercel, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
