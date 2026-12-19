# Releasing

Releases go to npm from GitHub Actions with [trusted publishing](https://docs.npmjs.com/trusted-publishers): no npm token is stored anywhere, and every release carries a signed provenance statement.

## One-time setup

1. Make the repository public. Provenance is only generated for public repositories.
2. Publish the first version by hand, so the package exists on npm:
   ```sh
   pnpm install && pnpm build
   cd packages/pierlight && npm publish --access public
   ```
3. On npmjs.com, open the package's settings, add a trusted publisher: GitHub Actions, repository `rhythmbhandari/pierlight`, workflow `release.yml`.
4. In the repository settings, under Secrets and variables › Actions › Variables, add `RELEASE_ENABLED` with the value `true`. Until then the release workflow does nothing.
5. In the repository settings, under Pages, set the source to GitHub Actions so the docs deploy, set the custom domain to `pierlight.rhyb.dev` and tick Enforce HTTPS. The DNS record for it is a CNAME from `pierlight` to `rhythmbhandari.github.io` in Cloudflare, with the proxy off.

## Every release

1. Pull requests that change the package include a changeset (`pnpm changeset`).
2. On `main`, the release workflow keeps a "Version packages" pull request up to date with the version bump and changelog.
3. Merging that pull request publishes to npm. That merge is the decision to release.
