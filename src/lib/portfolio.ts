import type { ImageMetadata } from "astro";
import { z } from "astro/zod";
import raw from "../../portfolio/portfolio.json";
import { cover } from "./cover";
import { LABELS, labelsFor, placeOf, type Labels } from "./labels";
import { PROFESSIONS } from "./professions.mjs";
import { BOXES, FONTS, HOVERS, THEMES } from "./styles.mjs";

const SHAPES = ["wide", "photo", "square", "tall"] as const;
const one = <T extends object>(o: T) => z.enum(Object.keys(o) as [Extract<keyof T, string>, ...Extract<keyof T, string>[]]);
const text = z.string(), maybe = z.string().optional(), ids = PROFESSIONS.map((p) => p.id);
const schema = z.object({
  $schema: maybe, demo: z.boolean().default(false),
  profession: text.refine((v) => ids.includes(v), `pick one of: ${ids.join(", ")}`).default("developer"),
  words: z.record(text, text).refine((w) => Object.keys(w).every((k) => LABELS.includes(k)), `you can change: ${LABELS.join(", ")}`).default({}),
  name: text.min(1), role: text, intro: text, status: maybe, about: maybe,
  email: maybe, phone: maybe, address: maybe, github: maybe, cv: maybe, links: z.array(z.object({ label: text, url: text })).default([]),
  language: text.default("en"), theme: one(THEMES).default("night"), font: one(FONTS).default("inter"), boxes: one(BOXES).default("sheet"), hover: one(HOVERS).default("lift"), pictures: z.enum(SHAPES).optional(),
  plate: z.object({ text, country: maybe }).default({ text: "HELLO" }), music: z.boolean().default(true), engine: z.boolean().default(true),
  projects: z.array(z.object({ name: text, text, short: maybe, details: maybe, tech: maybe, image: maybe, url: maybe, live: maybe, button: maybe, liveLabel: maybe, code: maybe })).min(1),
  more: z.array(z.object({ name: text, url: maybe, text: text.default(""), details: maybe, tech: maybe, year: z.union([z.number(), text]).optional() })).default([]),
  jobs: z.array(z.object({ company: text, url: maybe, role: text, from: text, to: maybe, text: text.default("") })).default([]),
  education: z.array(z.object({ school: text, text, dates: text })).default([]),
  skills: z.array(z.tuple([text, text])).default([]),
  extra: z.array(z.object({ title: text, text: maybe, items: z.array(z.object({ title: text, text: text.default(""), note: maybe, url: maybe })).default([]) })).default([]),
});

const images = import.meta.glob<{ default: ImageMetadata }>("../../portfolio/images/*.{png,jpg,jpeg,webp,avif}", { eager: true });
const picture = (file: string) => {
  const found = images[`../../portfolio/images/${file}`];
  if (!found) throw new Error(`portfolio/portfolio.json uses "${file}", but portfolio/images has no such picture.`);
  return found.default;
};

/** Adds the base path, so the site also works in a subfolder such as github.io/name. */
export const at = (path: string) => (/^(\w+:|\/\/|#)/.test(path) ? path : `${import.meta.env.BASE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`);

function read(given: object, file: string) {
  const old = given as { repos?: unknown }, found = schema.safeParse({ ...(old.repos ? { more: old.repos } : {}), ...given }); // "repos" is the older name of "more"
  if (!found.success) throw new Error(`${file} needs a fix:\n${found.error.issues.map((i) => `  ${i.path.join(".") || "file"}: ${i.message}`).join("\n")}`);
  const site = found.data, t = labelsFor(site.language, site.profession, site.words as Partial<Labels>), shape = site.pictures ?? (PROFESSIONS.find((p) => p.id === site.profession)!.pictures as (typeof SHAPES)[number]);
  /** Pictures are served exactly as they are in the folder. Projects without one get a drawn poster. */
  const projects = site.projects.map((p, i) => {
    const url = p.url ?? p.live, details = p.details ?? p.tech ?? "";
    return { name: p.name, text: p.text, details, url: url && at(url), button: p.button ?? p.liveLabel ?? ((url && placeOf(url)) || t.open), code: p.code, picture: p.image ? picture(p.image) : undefined, cover: cover(p.name, p.short ?? details, i, shape) };
  });
  const github = site.github && `https://github.com/${site.github}`;
  return { site, t, shape, projects, github, more: site.more.map((m) => ({ ...m, details: m.details ?? m.tech })) };
}

/** "demo": true shows the style menu and a page for every profession. Yours does not need it. */
export const demo = (raw as { demo?: boolean }).demo === true;
const examples = import.meta.glob<{ default: object }>("../../portfolio/examples/*.json", { eager: true });
const own = read(raw, "portfolio/portfolio.json"), samples = new Map<string, ReturnType<typeof read>>();
if (demo) for (const [path, file] of Object.entries(examples)) samples.set(/(\w+)\.json$/.exec(path)![1], read({ ...raw, github: undefined, cv: undefined, about: undefined, repos: undefined, more: undefined, status: undefined, ...file.default }, path.slice(6)));
/** Every page asks for its content here. Yours is always the same; the demo has another one under /for/<profession>/. */
export const open = (url: URL) => samples.get(/\/for\/(\w+)/.exec(url.pathname)?.[1] ?? "") ?? own;
export const trades = [...samples.keys()];
