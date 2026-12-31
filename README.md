<h1 align="center">roadfolio</h1>

<p align="center"><b>A developer portfolio you drive through.</b><br>Scroll, and a Beetle takes a stork down the road. It parks where the road ends, the stork climbs out of the passenger window and flies you up a building where every window is one of your projects. One page, one continuous scene.</p>

<p align="center"><a href="https://yenicibaha.github.io/roadfolio/"><b>Live demo</b></a> · <a href="https://github.com/new?template_name=roadfolio&template_owner=yenicibaha"><b>Use this template</b></a> · <a href="#make-it-yours">Make it yours</a></p>

![A Beetle parks at the end of the road, a stork climbs out of the passenger window and flies past the windows of a building](docs/demo.gif)

You edit one JSON file. No 3D knowledge needed.

## Quick start

You need [Node.js](https://nodejs.org) 22.23 or newer. Click **Use this template**, clone your copy, then:

```bash
npm install
npm run import -- your-github-username
npm run dev
```

`import` reads your public GitHub profile. Your most starred repositories get the windows, the rest go in a list. Skip it if you prefer to write everything yourself.

## Make it yours

Everything lives in [`portfolio/`](portfolio):

| What | Where |
|---|---|
| Your name, projects, jobs, skills and links | `portfolio/portfolio.json` |
| Project pictures | `portfolio/images/` |
| Your CV | `public/cv.pdf`, then `"cv": "/cv.pdf"` |
| Music | One `.mp3` or `.m4a` in `src/assets/music/`, or `"music": false` |
| Button texts and other languages | `src/lib/labels.ts` |

A project looks like this. Only `name` and `text` are required:

```json
{
  "name": "Tidepool",
  "text": "A shared calendar that finds the hour everyone is free.",
  "short": "Finds the hour everyone is free",
  "tech": "TypeScript, React",
  "image": "tidepool.png",
  "inside": "tidepool-screen.png",
  "live": "https://tidepool.example",
  "liveLabel": "App Store",
  "code": "https://github.com/you/tidepool"
}
```

- **`image`** shows in the window first, then the glass turns to **`inside`**. About 2048 × 1000 pixels works best.
- **No pictures yet?** A poster is drawn for every project that has none.
- **Order matters.** The first project gets the top window, which is also the largest. The building shows up to 11; the page lists them all.
- **Empty sections disappear.** Leave out jobs, education or skills and the road gets shorter.

More settings:

| Setting | What it does |
|---|---|
| `"theme"` | `night`, `sunset`, `forest` or `mono` |
| `"plate"` | The car's number plate: `{ "text": "HELLO 42", "country": "DEV" }` |
| `"building"` | The lit sign: `{ "name": "Ada's building", "sign": ["6 PROJECTS", "ONE BUILDING"] }` |
| `"status"` | A line under your intro, such as "Open to work" |
| `"language"` | The language code of your page, such as `en` or `tr` |

If something in the file is wrong, the build stops and names the setting to fix.

## Put it online

**GitHub Pages:** in your repository, open Settings > Pages, set Source to **GitHub Actions**, and push. The workflow is already here.

**Cloudflare Pages, Netlify or Vercel:** build command `npm run build`, output folder `dist`, and an environment variable `SITE` with your address, such as `https://ada.dev`.

Your share picture, favicon, sitemap and search engine data are made from your JSON file.

## Good to know

- Your text is plain HTML, so search engines and screen readers get it without the 3D.
- Visitors who ask their device for less motion get a still scene, and the page works without WebGL.
- Sharpness adapts to slower devices.

Built with [Astro](https://astro.build) and [three.js](https://threejs.org).

## Contributing

Ideas, bug reports and pull requests are welcome. New themes, cars and buildings most of all. Made a site with roadfolio? Open an issue and show it.

## License

The code is [MIT](LICENSE). The two 3D models are CC BY, so keep the small credit lines on the page. Details are in [CREDITS.md](CREDITS.md).
