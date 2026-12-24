# Wrong Dimension

An unofficial 3D field guide to 500 Rick and Morty characters. Step through the portal, search, filter, switch gravity off.

**[Open the app](https://maryterebenavides.github.io/LIM014-data-lovers/)**

![The portal opens and the character gallery appears behind it](docs/preview.gif)

It started in 2021 as *Data Lovers*, a pair project at the Laboratoria bootcamp (cohort LIM014). In 2026 I went back to it, working with Claude Code, fixed what had broken and rebuilt the interface around a real-time 3D scene.

## What you can do

- **Search and combine filters**: name, status, species, gender, origin and episode. Every option shows how many results it would give.
- **Order** by name or by default order, and move through pages of 20.
- **Open an identification card** with the full record, and jump from it to everyone from the same place or episode.
- **See the statistics** by status, gender and episode. Every figure is a shortcut to the characters behind it, and has a table version.
- **Misuse the gallery**: turn gravity off, or put the cards in orbit around the portal.
- **Set the chaos level**, from Frozen to Unhinged.
- **Share any view**: filters, page and open card live in the address bar.

| Orbit view | Statistics |
| --- | --- |
| ![Cards in a 3D ring around the portal](docs/orbit.jpg) | ![Test tubes, planets and a bar chart](docs/statistics.jpg) |

![Four screens of the app on a phone](docs/phone.jpg)

## How it is built

Plain JavaScript modules, HTML and CSS, with [three.js](https://threejs.org) for the 3D scene. There is no framework and no build step: `src/` is what gets published.

```text
src/
  data.js        pure functions: filter, sort, count, paginate
  state.js       address bar <-> state
  main.js        connects state, screens and scene
  ui/            gallery, filters, identification card, statistics, gravity and orbit
  scene/         portal, sky, creatures, toon material, camera and quality control
  data/          the 500 records
  vendor/        the parts of three.js the scene uses, bundled
```

Some decisions worth a look:

- **Cartoon rendering.** Meshes use three flat light steps, plus an ink outline made by drawing the same mesh inside out ([`toon.js`](src/scene/toon.js)). Everything in the scene is modelled in code; there are no 3D files to download.
- **A portal that stays cheap.** Its noise is computed in a small off-screen texture and only cut into flat colours at full size, so edges stay sharp ([`fields.js`](src/scene/fields.js)). On my laptop, with integrated graphics, that and calmer lettering took the home screen from about 20 to 60 frames per second.
- **It adapts.** Resolution drops if the device cannot keep up, and if that is not enough the scene stays as a still picture. Without WebGL, a flat CSS portal takes over and everything else keeps working.
- **Accessibility.** The app works with a keyboard, status is always written as well as coloured, and visitors who ask their system for reduced motion get a still scene until they choose otherwise.

## Run it

```bash
npm install
npm start      # serves src/
npm test       # unit and page tests, with coverage
npm run lint
```

`npm run vendor` rebuilds the three.js bundle after adding a class to `scripts/three.entry.js`.

## What changed since 2021

- The data file on `main` had an unresolved merge in it, so the app did not start from a fresh clone. It is repaired, and the seven characters that were being added are now in: 493 became 500.
- The chosen order was lost when a filter changed. It now stays.
- Origins were typed by hand, one of them with a typo that matched nobody. Options now come from the data.
- Cards and the identification card could only be used with a mouse, and zoom was blocked on phones.
- Chart.js, Font Awesome and Babel are gone, Jest was replaced by Vitest, and the original 11 tests still pass next to the new ones.

The original research, user stories and prototypes are in [docs/design-process-2021.md](docs/design-process-2021.md) (Spanish).

## Credits

- Original app, 2021: [Marytere Benavides](https://github.com/MarytereBenavides) and [Raquel](https://github.com/Raquel-95), at [Laboratoria](https://www.laboratoria.la).
- Data: [The Rick and Morty API](https://rickandmortyapi.com), through the dataset Laboratoria prepared for the course.
- Fonts: Climate Crisis, Rubik and Martian Mono, under the [SIL Open Font License](src/fonts/OFL.txt).

This is an unofficial fan project. It is not affiliated with or endorsed by Adult Swim. *Rick and Morty* was created by Justin Roiland and Dan Harmon for Adult Swim; the character images are loaded from public sources and belong to their owners. The portal, the planets and everything else in the 3D scene are original designs.
