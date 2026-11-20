# Portfolio scene

The page uses the actual `KageLandingPage` component from `@designcodeio/threeui@1.2.0`, with the Onest typography and vermilion settings supplied in the reference. It does not embed the ThreeUI website.

The original Kage HTML, local Three.js runtime, embedded fonts, and 14 images are stored unchanged under `public/landing-pages/`. Their expected byte sizes and SHA-256 hashes are recorded in `scripts/portfolio-scene-assets.json`. Restore or verify the assets from the pinned npm package with:

```sh
node scripts/sync-portfolio-scene.mjs
```

Canonical source revision: `c8e06b90397ac246baf0ab6f32f5f6b570acc6fe03c7009f711b579fb72d9f49`.

Sources: [canonical HTML](https://threeui.com/landing-pages/kage.html), [registered source bundle](https://threeui.com/source-code/kage-landing-page.json).

`kage-document.ts` derives the portfolio document in memory. It changes the copy, navigation labels, scene wordmark, and project section, and resolves assets to local absolute paths. The original shaders, geometry, camera rig, cloth previews, foreground layers, loading sequence, scroll transitions, and responsive layouts are retained. Named replacement anchors fail explicitly if the registered source changes.

`portfolio-scene.tsx` mounts the existing React image carousel into the local document using a portal. Projects still come from `getPortfolioProjects()`; blur settings, image navigation, lightbox, and external links are preserved. A ResizeObserver asks the original scene to remeasure its scroll chapters when project details change height. Scene-specific portfolio styles live in `public/landing-pages/portfolio-scene.css`.

License and font notices are included under `public/landing-pages/threeui-notices/`.
