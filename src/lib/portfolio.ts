import type { ImageMetadata } from "astro";
import { z } from "astro/zod";
import raw from "../../portfolio/portfolio.json";
import { cover } from "./cover";

const link = z.object({ label: z.string(), url: z.string() });
const schema = z.object({
  $schema: z.string().optional(),
  name: z.string().min(1), role: z.string(), intro: z.string(), status: z.string().optional(), about: z.string().optional(),
  email: z.string().optional(), github: z.string().optional(), cv: z.string().optional(), links: z.array(link).default([]),
  language: z.string().default("en"),
  theme: z.enum(["night", "sunset", "forest", "mono"]).default("night"),
  plate: z.object({ text: z.string(), country: z.string().optional() }).default({ text: "HELLO" }),
  music: z.boolean().default(true),
  projects: z.array(z.object({ name: z.string(), text: z.string(), short: z.string().optional(), tech: z.string().default(""), image: z.string().optional(), live: z.string().optional(), liveLabel: z.string().optional(), code: z.string().optional() })).min(1),
  repos: z.array(z.object({ name: z.string(), url: z.string(), text: z.string().default(""), tech: z.string().default(""), year: z.number().optional() })).default([]),
  jobs: z.array(z.object({ company: z.string(), url: z.string().optional(), role: z.string(), from: z.string(), to: z.string().optional(), text: z.string() })).default([]),
  education: z.array(z.object({ school: z.string(), text: z.string(), dates: z.string() })).default([]),
  skills: z.array(z.tuple([z.string(), z.string()])).default([]),
});

const read = schema.safeParse(raw);
if (!read.success) throw new Error(`portfolio/portfolio.json needs a fix:\n${read.error.issues.map((i) => `  ${i.path.join(".") || "file"}: ${i.message}`).join("\n")}`);
const data = read.data;

const images = import.meta.glob<{ default: ImageMetadata }>("../../portfolio/images/*.{png,jpg,jpeg,webp,avif}", { eager: true });
const picture = (file: string) => {
  const found = images[`../../portfolio/images/${file}`];
  if (!found) throw new Error(`portfolio/portfolio.json uses "${file}", but portfolio/images has no such picture.`);
  return found.default;
};

/** Adds the base path, so the site also works in a subfolder such as github.io/name. */
export const at = (path: string) => (/^(\w+:|\/\/|#)/.test(path) ? path : `${import.meta.env.BASE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`);

export const site = data;
/** Pictures are served exactly as they are in the folder. Projects without one get a drawn poster. */
export const projects = data.projects.map((p, i) => ({ ...p, picture: p.image ? picture(p.image) : undefined, cover: cover(p.name, p.short ?? p.tech, i) }));
