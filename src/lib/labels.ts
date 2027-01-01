import { PROFESSIONS } from "./professions.mjs";

/** The words every profession shares. Add a language by copying a block here and in professions.mjs. */
const en = {
  projects: "Work", more: "More work", skills: "Skills", open: "Open", // these four come from the profession
  experience: "Experience", education: "Education", about: "About", contact: "Contact", code: "Code", allRepos: "All repositories", cv: "Download CV", present: "Present",
  music: "Music", engine: "Engine sound", engineOn: "Turn the engine sound on", engineOff: "Turn the engine sound off", copyEmail: "Copy my email", copied: "Email copied", adapted: "adapted", notFound: "Page not found", home: "Go to the home page", again: "Back to the start", down: "Scroll down", downKeys: "or hold W",
};
export type Labels = typeof en;
const tr: Labels = {
  projects: "İşler", more: "Diğer işler", skills: "Yetenekler", open: "Aç",
  experience: "Deneyim", education: "Eğitim", about: "Hakkımda", contact: "İletişim", code: "Kod", allRepos: "Bütün depolar", cv: "CV'yi indir", present: "Bugün",
  music: "Müzik", engine: "Motor sesi", engineOn: "Motor sesini aç", engineOff: "Motor sesini kapat", copyEmail: "E-postamı kopyala", copied: "E-posta kopyalandı", adapted: "uyarlandı", notFound: "Sayfa bulunamadı", home: "Ana sayfaya git", again: "Başa sar", down: "Aşağı kaydır", downKeys: "ya da W tuşuna basılı tut",
};
const languages: Record<string, Labels> = { en, tr };
export const LABELS = Object.keys(en);
/** Language first, then the profession, then your own "words". */
export function labelsFor(language: string, profession: string, words: Partial<Labels>): Labels {
  const job = PROFESSIONS.find((p) => p.id === profession)!;
  return { ...(languages[language] ?? en), ...(language === "tr" ? job.tr : job.en), ...words };
}

const HOSTS: [RegExp, string][] = [
  [/(^|\.)apps\.apple\.com$/, "App Store"], [/^play\.google\.com$/, "Google Play"], [/(^|\.)github\.com$/, "GitHub"], [/(^|\.)behance\.net$/, "Behance"], [/(^|\.)dribbble\.com$/, "Dribbble"], [/(^|\.)spotify\.com$/, "Spotify"],
  [/(^|\.)soundcloud\.com$/, "SoundCloud"], [/(^|\.)bandcamp\.com$/, "Bandcamp"], [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"], [/(^|\.)vimeo\.com$/, "Vimeo"], [/(^|\.)instagram\.com$/, "Instagram"], [/(^|\.)etsy\.com$/, "Etsy"],
  [/(^|\.)amazon\.[a-z.]+$/, "Amazon"], [/(^|\.)medium\.com$/, "Medium"], [/(^|\.)substack\.com$/, "Substack"], [/(^|\.)linkedin\.com$/, "LinkedIn"],
];
/** What a button says when you did not name it: the shop or site it leads to, when it is a known one. */
export const placeOf = (url: string) => { try { const { hostname } = new URL(url); return HOSTS.find(([h]) => h.test(hostname))?.[1]; } catch { return undefined; } };
