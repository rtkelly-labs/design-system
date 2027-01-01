---
status: accepted
---

# No golden images in the repository

Screenshots were once compared with committed images. Every intended change turned the build red until somebody
re-recorded them, and an approval given to unblock a merge is not a review.

## Decision

1. **Nothing is asserted against a committed image.** A pull request is compared with the commit it branched from, both
   drawn in the same environment, and the difference is shown.
2. **That difference gates nothing.** Whether it was meant is the reviewer's judgement.
3. **What has a right answer is checked without a picture**: colour by arithmetic, structure as text, layout by measuring
   elements in one render.
4. **Every component still has an enrolled story**, so that it is measured and shown.

## Why not

- **Re-record automatically.** A baseline that updates itself on every change is not a check.
- **A hosted review service.** It moves the images and keeps the approval, which is the part being removed.
- **Keep a few for the core components.** It keeps all of the machinery for a fraction of the coverage.

## Consequences

- A visual regression can be merged. That is accepted while the package is before 1.0.
- If one kind keeps slipping through, the answer is a check with a right answer, not a picture.
