import type { ImageMetadata } from "astro";
import front from "../assets/tower/front.webp";
import left from "../assets/tower/left.webp";
import right from "../assets/tower/right.webp";
import ground from "../assets/tower/ground.webp";

/** Pictures the building wears, on the road and in flight. */
export const towerFiles = { front: front.src, left: left.src, right: right.src, ground: ground.src };

/** The stork: its model and one small picture per part. */
import stork from "../assets/models/stork.glb?url";
const skins: Record<string, string> = {};
for (const [path, file] of Object.entries(import.meta.glob<{ default: ImageMetadata }>("../assets/models/stork*.webp", { eager: true }))) skins[path.at(-6)!] = file.default.src;
export const birdFiles = { model: stork, skins };
