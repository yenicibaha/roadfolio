<h1 align="center">roadfolio</h1>

<p align="center"><b>A developer portfolio you drive through.</b><br>Scroll, and a Beetle drives through the night behind your page. Between the sections the camera comes down to the car. At your skills it stops, and you walk all the way around it. At your contact details it parks.</p>

<p align="center"><a href="https://baha.is-a.dev/roadfolio/"><b>Live demo</b></a> · <a href="https://github.com/new?template_name=roadfolio&template_owner=yenicibaha"><b>Use this template</b></a> · <a href="#make-it-yours">Make it yours</a></p>

![A Beetle drives down a road at night, the camera circles it while the skills change, and it parks where the road ends](docs/demo.gif)

You edit one JSON file. No 3D knowledge needed.

## Quick start

You need [Node.js](https://nodejs.org) 22.23 or newer. Click **Use this template**, clone your copy, then:

```bash
npm install
npm run import -- your-github-username
npm run dev
```

`import` reads your public GitHub profile. Your most starred repositories become the projects, the rest go in a list. Skip it if you prefer to write everything yourself.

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
  "live": "https://tidepool.example",
  "liveLabel": "App Store",
  "code": "https://github.com/you/tidepool"
}
```

- **`image`** is shown exactly as you put it in the folder, never shrunk or compressed again. About 2048 × 1000 pixels fits best.
- **No pictures yet?** A poster is drawn for every project that has none.
- **Skills** are `["Group", "What belongs to it"]`. Each group gets its own side of the car; three to five work best.
- **Empty sections disappear.** Leave out jobs, education or skills and the road gets shorter.

More settings:

| Setting | What it does |
|---|---|
| `"theme"` | `night`, `sunset`, `forest` or `mono` |
| `"plate"` | The car's number plate: `{ "text": "HELLO 42", "country": "DEV" }` |
| `"status"` | A line under your intro, such as "Open to work" |
| `"language"` | The language code of your page, such as `en` or `tr` |

If something in the file is wrong, the build stops and names the setting to fix.

## Put it online

**GitHub Pages:** in your repository, open Settings > Pages, set Source to **GitHub Actions**, and push. The workflow is already here.

**Cloudflare Pages, Netlify or Vercel:** build command `npm run build`, output folder `dist`, and an environment variable `SITE` with your address, such as `https://ada.dev`.

The **Use it on GitHub** button belongs to the demo and disappears once your own name is in the file.

Your share picture, favicon, sitemap and search engine data are made from your JSON file.

## Good to know

- Your text is plain HTML, so search engines and screen readers get it without the 3D.
- Visitors who ask their device for less motion get a car that follows the page without gliding, and the page works without WebGL.
- The picture is fully sharp at rest and adapts in motion, so slower phones stay smooth.
- The sky, the woods and the road are drawn in code. The only model to download is the car.

Built with [Astro](https://astro.build) and [three.js](https://threejs.org).

## Contributing

Ideas, bug reports and pull requests are welcome. New themes, cars and landscapes most of all. Made a site with roadfolio? Open an issue and show it.

## License

The code is [MIT](LICENSE). The car is CC BY, so keep the small credit line on the page. Details are in [CREDITS.md](CREDITS.md).
