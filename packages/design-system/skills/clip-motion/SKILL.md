---
name: clip-motion
description: >
  Direct a short clip, social post or animated graphic made with
  @rtkelly-labs/design-system. Activate when making or reviewing a video, a
  story, a reel, a GIF or a moving hero, or when one looks generic, restless or
  slow. Covers what to decide before code, how things move in this brand, and
  how to review the rendered frames.
metadata:
  type: core
  version: '1.0'
---

# Clip motion

How to make a clip that looks like this system and not like a template.
[`deterministic-rendering.md`](https://github.com/rtkelly-labs/design-system/blob/main/packages/design-system/docs/deterministic-rendering.md)
covers rendering one correctly. The worked example is `apps/samples/src/posts/countdown/`, explained at `/clip/` in the samples.

## Before code, write this down

1. **The one thing it says**, in one sentence. Two things are two clips.
2. **The thread**: what stays in place while the rest changes.
3. **The beats**: each with a time, what happens, and what causes it. About one a second and a half.
4. **The material**: which generated backgrounds, heroes, charts or components it uses. Start from these before drawing anything new.

Show the beats to whoever asked, and agree them, before building.

## Move

- **Step, do not glide.** Hold each pose for 2 or 3 frames at 30 a second.
- **Burst, then hold.** Quick changes for a second, then most of a second of nothing. Stepping throughout looks like dropped frames.
- **Give every move a cause** that is on screen: a press, a hit, a shape that has filled the frame.
- **Arrive on a long tail, leave by speeding up.** An exit is about half as long as an entrance.
- **Join scenes by something they share**: a colour, a shape, a direction. Cover and uncover with a drawing. Never cross-fade.
- **A word lands and is still.** Hold it 0.5 s, and 0.3 s more for each word. Hold the last frame for 2 s.
- **One way to change scene and one way to bring in a word**, in one clip.
- **Use what the brand is made of**: a hard wipe, a block that covers, an offset shadow pressed flat, split-flap digits, a line drawing itself, tiles turning, a cut from one theme to the other.

Do not use blur, glow, gradients, particles, bounce, or anything that drifts or pulses to fill time.

## Build

- Every value comes from the frame number. No CSS transition, timer, `requestAnimationFrame` or library with a clock.
- `GeneratedBackground` takes `at`. Do not capture it with `animated`.
- Keep all the times in one file.
- Lay out at reading size and raise the device scale. Nothing to be read is under 14px in a feed post.
- Words stay clear of the bottom third and the right edge of a story. The picture can run under them.
- Lines that matter are 3px or more. No moving grain. Dither cells are 9px or more in the saved file.
- No more than three flashes in any second, and no flicker between the two themes.

## Review the frames, not the code

1. Make a sheet of one frame in every eight. Look for a word cut off, two frames that say the same thing, and a second in which nothing changes for no reason.
2. Look at the frames either side of each change of scene. Say what caused it. If you cannot, change it.
3. Look at the sheet at the size of a phone. Can you still read it?
4. Watch the encoded file, not the page. Banding and mush show only there.
5. Render it twice and compare the files. They must be identical.

Fix the worst thing and look again. After two or three rounds, ask a person.

## Credit

Some timings and the habit of reviewing sheets are adapted from
[HyperFrames](https://github.com/heygen-com/hyperframes) (Apache-2.0) and
[claude-code-video-toolkit](https://github.com/digitalsamba/claude-code-video-toolkit) (MIT).
