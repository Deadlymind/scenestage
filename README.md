![SceneStage: a bottle, a can and a box on a sweep of blue paper, lit by a warm softbox and a pink round lamp](.github/screenshot.jpg)

# SceneStage

A photo studio for products, in the browser. Build a bottle, a box or a mug from its measurements or open a 3D model, put your label on it, light it like a photographer and take the picture.

**[Open SceneStage](https://scenestage.deadlymind.com)**. It is free, needs no account and uploads nothing. It is one of the [Loadout](https://deadlymind.com/en/loadout) tools.

## What it does

- **Products without a model.** Bottle, can, box, phone, book and mug are built from millimetres. Write two lines on the label, or wrap your own picture around it and set its place, size and turn.
- **Your own models.** GLB files up to 60 MB and 2 million triangles, checked before they are opened. Up to six products share a set. Drop several files at once: models go onto the table, pictures onto the labels.
- **Light you can grab.** Up to four softboxes, strips, round lamps and spots. Move them on a plan of the set, change their size, height, power, beam and gel. Six finished looks, each for a bright room and a dark one.
- **Paper and floor.** Coloured paper, two colours, your own background picture, or nothing at all. The floor is matt, glossy or a mirror.
- **A real camera.** Orbit, height, focal length, depth of field, white balance and exposure, in five formats. Keep up to twelve angles.
- **Pictures** as PNG, WebP or JPEG up to 4096 pixels.
- **Shot list:** every angle in every size you need, in one ZIP, with a drawing of where the lamps stood.
- **Films:** one full turn as WebM, 2 to 20 seconds.
- **360° pages:** one HTML file that turns by dragging and needs no connection.
- Undo and redo for everything, a draft that is still there tomorrow, a keyboard shortcut for nearly everything (press `?`), 20 languages, a dark room, and it works offline.

Two designs of this app live at the same address: the classic one, which visitors see first, and this new one. The button in the header changes between them, and a cookie remembers the choice. The branch `new-design` holds the finished state of the new design, [`main`](https://github.com/Deadlymind/scenestage/tree/main) the classic one. `.github/workflows/publish.yml` on `main` builds both and publishes them together, and `src/design/` explains how the change works.

## How the light works

The picture is drawn with [three.js](https://threejs.org), but not in one go. A finished picture is the average of up to 72 exposures. Between them, each lamp moves across its own surface, the light of the room comes from another side, the lens opens somewhere else and the grid of pixels shifts by a fraction. That gives soft shadows that harden towards the foot of a product, real depth of field and smooth edges, on any graphics chip with WebGL 2.

- Reflections of lamps, paper and neighbouring products are calculated in the shader from simple shapes, so metal and glass show the lamps where they hang (`src/stage/studio.glsl.ts`).
- One WebGL context serves the whole page. Every preview gets its turn, draws only while something changes, and stops when it is out of view (`src/stage/studio.ts`).
- The studio measures how long a frame takes. While something moves it uses fewer exposures, and on a slow device fewer pixels and smaller shadow maps. At rest it always develops to full resolution.
- Without a graphics chip, or without WebGL, the page shows finished pictures of the same sets. They are taken by the site itself (`e2e/stills.spec.ts`).
- The ZIP and WebM writers are small modules of their own, with tests (`src/stage/zip.ts`, `src/stage/webm.ts`).

## Privacy

There is no server that could take a file. Pictures and models are read, lit and photographed by the browser. The last set stays in the storage of that browser until it is replaced or cleared on the privacy page. No accounts and no analytics. The one cookie there is remembers the design if you change it.

## Development

Needs Node.js 26.

```sh
npm ci
npm run dev        # http://localhost:3000
npm run check      # lint, types, unit tests and the static build
npm run e2e        # browser tests against the built site in out/
```

| Folder | What is in it |
| --- | --- |
| `src/stage` | The set as plain data, the renderer, and everything that becomes a file |
| `src/studio` | The workspace |
| `src/home`, `src/guide` | The home page and the guide |
| `src/app` | Pages, colours, header and footer |
| `src/kit` | What this app shares with the other Loadout tools |

`npm run build` writes a static site to `out/`. A push to `main` checks and publishes it.
