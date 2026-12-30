# Contributing to @refvoy/node

## Repository layout

```
src/                     Hand-written SDK: RefvoyClient, Next.js middleware, cookie and slug helpers
generated/               Client generated from the OpenAPI spec (do not edit)
openapi-generator.yaml   Generator config for generated/
```

Both `src/` and `generated/` are written by Refvoy's release pipeline: `src/` is
synced from Refvoy's main codebase and `generated/` is built from
[refvoy/openapi](https://github.com/refvoy/openapi). A pull request that changes
them is welcome as a proposal; a maintainer applies it upstream, and it lands
here with the next release.

## Development

```bash
npm install
npm run build   # tsc
npm test        # jest
npm run lint    # tsc --noEmit
```

## Reporting bugs

Open an issue with the SDK version (`@refvoy/node@x.y.z`), your Node.js version
and a minimal reproduction.

If the problem is in the API contract itself (a missing field, a wrong type),
open it against [refvoy/openapi](https://github.com/refvoy/openapi).
