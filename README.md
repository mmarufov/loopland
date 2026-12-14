# Loopland

Draw a line across the island, lift your finger, and board your roller coaster.

![A track drawn across the island, ready to ride](docs/loopland.png)

**Draw track** starts a sketch. End near the beginning to make a loop, or leave the ends apart for a one-way ride. Drag the island to orbit, scroll to zoom, and use the cube to reset the view. **Ride** takes you to the front seat. The camera button cycles through front, selfie, and chase views. The speed control cycles between 1×, 1.5×, and 0.5×.

## Local development

Run these commands from this directory with Node 22.12+.

```sh
npm ci
npm run dev
```

Open [Loopland](http://localhost:5188/) in a WebGL 2 browser. For a static build, run `npm run build` and serve `dist/` at a site root.

- `npm run standalone` builds the offline editor at `.context/Loopland.html` and a sandboxed preview at `.context/artifacts/loopland/index.html`.
- `npm test` rebuilds both offline versions and exercises geometry, sketch input, sharing, cameras, mobile layout, and image and video exports. Install Chromium with `npx playwright install chromium` and have FFmpeg and ffprobe on PATH.
- `npm run demo` and `npm run vertical` record the real editor with scripted input, a visible pointer, and a frame-stepped browser clock. The resulting 16-second films in `.context/` use the original synthesized soundtrack from `scripts/score.mjs`. These scripts need Chromium and FFmpeg with H.264 and AAC encoders.

The in-app downloads are a still PNG or a silent 12-second MP4 flythrough paced to show the whole track. MP4 encoding requires WebCodecs with H.264 support. Link sharing encodes the drawing in a URL fragment. A localhost link works only on the same computer. Sharing is hidden in the file build. The sandboxed preview also hides downloads.

## How the ride works

- `src/track.ts` samples a stroke by distance, rounds corners, adds hills, and separates intersecting branches with smooth rises. The camera and all four cars follow the same 3D curve, banked into turns. Speed depends on height and curvature.
- `src/park.ts` handles the sun, train, seat cameras and transitions between overhead drawing, orbit and riding.
- `src/island.ts`, `garden.ts`, `kiosks.ts` and `train.ts` generate the scenery and passengers from geometry. The water is a shader. There are no remote assets or server-side accounts.
- `src/routes.ts` clips freehand points to the island and encodes shareable routes.

This is a toy simulation. A sketch is a single stroke. Very tight reversals, dense retracing, and unusually short or long routes can be rejected. Alternate camera views can clip nearby scenery on complex paths.
