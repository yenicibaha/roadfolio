// npm run setup                  asks a few questions and writes portfolio/portfolio.json
// npm run setup -- photographer  the same, for that profession
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { PROFESSIONS } from "../src/lib/professions.mjs";
import { BOXES, FONTS, HOVERS, THEMES } from "../src/lib/styles.mjs";

const FILE = new URL("../portfolio/portfolio.json", import.meta.url), lines = createInterface({ input: process.stdin })[Symbol.asyncIterator]();
async function ask(question, fallback = "") {
  process.stdout.write(`${question}${fallback ? ` (${fallback})` : ""}: `);
  const { value, done } = await lines.next(); if (done) process.stdout.write("\n");
  return value?.trim() || fallback;
}
const web = (link) => (/^https?:\/\//i.test(link) ? link : `https://${link}`), filled = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v !== undefined));
const pick = (word) => PROFESSIONS.find((p, i) => p.id === word.toLowerCase() || String(i + 1) === word || p.name.toLowerCase() === word.toLowerCase());
const sample = async (id) => { try { return JSON.parse(await readFile(new URL(`../portfolio/examples/${id}.json`, import.meta.url), "utf8")); } catch { return {}; } };

try {
  console.log("Press Enter to skip a question or keep the answer in brackets. You can change everything later in portfolio/portfolio.json.\n");
  let job = process.argv[2] && pick(process.argv[2]);
  if (process.argv[2] && !job) throw new Error(`Pick one of: ${PROFESSIONS.map((p) => p.id).join(", ")}`);
  if (!job) { console.log(PROFESSIONS.map((p, i) => `  ${i + 1}. ${p.name}`).join("\n")); job = pick(await ask("What do you do", "1")); if (!job) throw new Error("That is not in the list. Nothing was changed."); }
  const name = await ask("Your name"); if (!name) throw new Error("A name is needed. Nothing was changed.");
  const like = await sample(job.id), role = await ask("Your title", like.role ?? job.name), intro = await ask("One or two sentences about what you do"), status = await ask("A short notice, such as “Open to work”");
  const email = await ask("Email (visitors copy it with a tap)"), phone = await ask("Phone"), github = job.id === "developer" ? (await ask("GitHub username")).replace(/^.*github\.com\/|^@|\/+$/g, "") : "", links = [];
  for (let link; (link = await ask("A link, such as Instagram or LinkedIn (Enter when done)")); ) {
    try { const url = web(link); if (!new URL(url).hostname.includes(".")) throw 0; const host = new URL(url).hostname.replace(/^www\./, "").split(".")[0]; links.push({ label: await ask("  Its label", { linkedin: "LinkedIn", youtube: "YouTube", x: "X" }[host] ?? host[0].toUpperCase() + host.slice(1)), url }); } catch { console.log("  That is not a link."); }
  }
  const language = (await ask("Language of the page, en or tr", "en")).toLowerCase(), theme = await ask("Colours: night, sunset, forest or mono", like.theme ?? "night"), font = (await ask(`Font: ${Object.keys(FONTS).join(", ")}`, "inter")).toLowerCase(), boxes = (await ask(`Boxes: ${Object.keys(BOXES).join(", ")}`, "sheet")).toLowerCase(), hover = (await ask(`Hover effect: ${Object.keys(HOVERS).join(", ")}`, "lift")).toLowerCase(), what = (job[language] ?? job.en).projects;
  console.log(`\nNow the section “${what}”, the best one first.`);
  const projects = [];
  for (let title; (title = await ask("Title (Enter when done)")); ) { const text = await ask("  In one sentence", title), details = await ask("  Details, such as the year, the size or what you used"), link = await ask("  Link"); projects.push(filled({ name: title, text, details, url: link && web(link) })); }
  const old = JSON.parse(await readFile(FILE, "utf8")), kept = !old.demo && !projects.length ? old.projects : undefined; // never throws your own work away
  const next = {
    profession: job.id, name, role, intro: intro || role, ...filled({ status, email, phone, github }), links, language, theme: theme in THEMES ? theme : "night", font: font in FONTS ? font : "inter", boxes: boxes in BOXES ? boxes : "sheet", hover: hover in HOVERS ? hover : "lift", plate: { text: name.split(" ")[0].toUpperCase().slice(0, 9) }, music: old.music ?? true, engine: old.engine ?? true,
    projects: projects.length ? projects : kept ?? like.projects ?? old.projects, more: [], jobs: [], education: [], skills: [], extra: [],
  };
  await copyFile(FILE, new URL("../portfolio/portfolio.backup.json", import.meta.url));
  await writeFile(FILE, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`\nDone. See it with: npm run dev\nPictures, jobs, skills and your own sections go into portfolio/portfolio.json. ${like.projects ? `portfolio/examples/${job.id}.json shows a filled one.` : "The files in portfolio/examples show filled ones."} The old file is portfolio.backup.json.${projects.length || kept ? "" : "\nThe projects are still samples: replace them before you publish."}`);
  process.exit(0);
} catch (e) { console.error(`\n${e.message}`); process.exit(1); }
