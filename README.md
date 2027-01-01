<h1 align="center">roadfolio</h1>

<p align="center"><b>A portfolio you drive through, for any profession.</b><br>Scroll, or hold W and S or the up and down arrows, and a Beetle drives through the night behind your page. Between the sections the camera comes down to the car. At your skills it stops, and you walk all the way around it. After your contact details you stay behind, and it drives off into the sunrise.</p>

<p align="center"><a href="https://baha.is-a.dev/roadfolio/"><b>Live demo</b></a> · <a href="https://github.com/new?template_name=roadfolio&template_owner=yenicibaha"><b>Use this template</b></a> · <a href="#make-it-yours">Make it yours</a></p>

![A Beetle drives down a road at night, the camera circles it while the skills change, and it drives away into the sunrise](docs/demo.gif)

You edit one JSON file. No 3D knowledge needed.

## Not only for developers

Tell it what you do, and the headings, buttons, picture shapes and sample content follow. Open each one in the demo:

[Developer](https://baha.is-a.dev/roadfolio/) · [Designer](https://baha.is-a.dev/roadfolio/for/designer/) · [Photographer](https://baha.is-a.dev/roadfolio/for/photographer/) · [Architect](https://baha.is-a.dev/roadfolio/for/architect/) · [Musician](https://baha.is-a.dev/roadfolio/for/musician/) · [Writer](https://baha.is-a.dev/roadfolio/for/writer/) · [Chef](https://baha.is-a.dev/roadfolio/for/chef/) · [Teacher](https://baha.is-a.dev/roadfolio/for/teacher/) · [Maker](https://baha.is-a.dev/roadfolio/for/maker/) · [Consultant](https://baha.is-a.dev/roadfolio/for/consultant/)

Do something else? Use `"profession": "other"` and write your own headings with `"words"`.

## Pick a style

Try every choice live with the **Style** button of the [demo](https://baha.is-a.dev/roadfolio/), then write the ones you like into `portfolio/portfolio.json`:

| Setting | Choices |
|---|---|
| `"boxes"` | `sheet` (one ruled sheet), `cards`, `glass`, `outline`, `paper` (light) or `none` |
| `"font"` | `inter`, `grotesk`, `serif`, `mono`, `rounded` or `display` |
| `"hover"` | `lift`, `glow`, `zoom` or `none` |
| `"theme"` | `night`, `sunset`, `forest` or `mono` |

![The same page with cards, glass, outline and paper boxes, each in another font](docs/styles.jpg)

Want your own? Every choice is a few lines in `src/styles/style.css`.

## Quick start

You need [Node.js](https://nodejs.org) 22.23 or newer. Click **Use this template**, clone your copy, then:

```bash
npm install
npm run setup
npm run dev
```

`setup` asks what you do, your name and your work, and writes the file for you.

**Developers** can fill it from GitHub instead: `npm run import -- your-github-username`. It reads your public GitHub profile. Your most starred repositories become the projects, the rest go in a list.

## Make it yours

Everything lives in [`portfolio/`](portfolio):

| What | Where |
|---|---|
| Your name, work, jobs, skills and links | `portfolio/portfolio.json` |
| A filled file for every profession | `portfolio/examples/` |
| Project pictures | `portfolio/images/` |
| Your CV | `public/cv.pdf`, then `"cv": "/cv.pdf"` |
| Music | One `.mp3` or `.m4a` in `src/assets/music/`, or `"music": false` |
| Other languages | `src/lib/labels.ts` and `src/lib/professions.mjs` |

A project looks like this. Only `name` and `text` are required:

```json
{
  "name": "Tidepool",
  "text": "A shared calendar that finds the hour everyone is free.",
  "short": "Finds the hour everyone is free",
  "details": "TypeScript, React",
  "image": "tidepool.png",
  "url": "https://tidepool.example",
  "button": "Try it",
  "code": "https://github.com/you/tidepool"
}
```

- **`image`** is shown exactly as you put it in the folder, never shrunk or compressed again. About 2048 pixels wide fits best.
- **`details`** is the small line: what it is built with, the year, the size, the material.
- **`button`** is optional. Links to Spotify, Behance, Etsy, YouTube, the App Store and others name themselves.
- **No pictures yet?** A poster is drawn for every project that has none.
- **Skills** are `["Group", "What belongs to it"]`. Each group gets its own side of the car; three to five work best.
- **Empty sections disappear.** Leave out jobs, education or skills and the road gets shorter.
- **Your own sections** go in `extra`: exhibitions, concerts, prices, opening hours, certificates.

```json
"extra": [
  { "title": "Exhibitions", "items": [{ "title": "First Boat", "text": "City Gallery, solo", "note": "2026" }] }
]
```

More settings:

| Setting | What it does |
|---|---|
| `"profession"` | `developer`, `designer`, `photographer`, `architect`, `musician`, `writer`, `chef`, `teacher`, `maker`, `consultant` or `other` |
| `"words"` | Your own headings, such as `{ "projects": "Gardens", "skills": "Seasons" }` |
| `"pictures"` | The shape of the pictures: `wide`, `photo`, `square` or `tall` |
| `"phone"`, `"address"` | Shown with your contact details |
| `"engine"` | The sound of the engine, `true` or `false`. It idles while the car stands and revs in proportion to its speed. The speed limit is `TOP` in `src/scripts/road.ts` |
| `"plate"` | The car's number plate: `{ "text": "HELLO 42", "country": "DEV" }` |
| `"status"` | A line under your intro, such as "Open to work" |
| `"language"` | `en` or `tr`, or another one you add |

If something in the file is wrong, the build stops and names the setting to fix.

## Put it online

**GitHub Pages:** in your repository, open Settings > Pages, set Source to **GitHub Actions**, and push. The workflow is already here.

**Cloudflare Pages, Netlify or Vercel:** build command `npm run build`, output folder `dist`, and an environment variable `SITE` with your address, such as `https://example.com`.

The menus and the **Use it on GitHub** button belong to the demo. They disappear with the line `"demo": true`; `npm run setup` removes it for you.

Your share picture, favicon, sitemap and search engine data are made from your JSON file.

## Good to know

- Your text is plain HTML, so search engines and screen readers get it without the 3D.
- Visitors who ask their device for less motion get a car that follows the page without gliding, and the page works without WebGL.
- The picture is fully sharp at rest and adapts in motion, so slower phones stay smooth.
- The trees, the grass and the asphalt are drawn by `scripts/land.mjs`, the engine is made of code, and the only model to download is the car.
- The engine waits for the first tap, because browsers ask for one, and the button in the header turns it off for good.

Built with [Astro](https://astro.build) and [three.js](https://threejs.org).

## Contributing

Ideas, bug reports and pull requests are welcome. New professions are the easiest start: one line in `src/lib/professions.mjs` and a sample in `portfolio/examples/`. New themes, cars and landscapes are welcome too. Made a site with roadfolio? Open an issue and show it.

## License

The code is [MIT](LICENSE). The car is CC BY, so keep the small credit line on the page. Details are in [CREDITS.md](CREDITS.md).
