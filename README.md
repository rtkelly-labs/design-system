# design-system-samples

Whole product pages built on [`@rtkelly-labs/design-system`](https://github.com/rtkelly-labs/design-system),
consumed exactly as npm users get it.

| Sample | Source |
|---|---|
| Kanban board, Inbox, Settings, Calendar, Editor workbench | this repo (`src/apps/`) |
| SaaS landing page, Observability console, Review report, Pull request review | compositions the package exports |

## Quick start

```bash
pnpm ds    # pack the design-system (default: its main branch), then install everything
pnpm dev   # http://localhost:8131
```

`pnpm ds npm:0.21.0`, `pnpm ds git:<ref>` and `pnpm ds path:../design-system` switch the source. Each
one is packed into the same tarball npm would serve, so what the samples see is what any consumer of
the package gets.

## License

MIT
