// Fills portfolio/portfolio.json from a public GitHub profile: npm run import -- your-username
// Your most starred repositories become the projects, the rest go to the list below them. The old file is kept next to it.
import { copyFile, readFile, writeFile } from "node:fs/promises";

const user = process.argv[2], FILE = new URL("../portfolio/portfolio.json", import.meta.url), SHOWN = 6;
if (!/^[a-z\d-]{1,39}$/i.test(user ?? "")) { console.error("Usage: npm run import -- your-github-username"); process.exit(1); }

const headers = { Accept: "application/vnd.github+json", "User-Agent": "roadfolio", ...(process.env.GITHUB_TOKEN && { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }) };
const get = async (path) => {
  const answer = await fetch(`https://api.github.com/${path}`, { headers });
  if (answer.status === 404) throw new Error(`GitHub has no user called ${user}.`);
  if (answer.status === 403 || answer.status === 429) throw new Error("GitHub's hourly limit is used up. Try again later, or set GITHUB_TOKEN.");
  if (!answer.ok) throw new Error(`GitHub answered ${answer.status}.`);
  return answer.json();
};
const web = (url) => (url ? (/^https?:\/\//.test(url) ? url : `https://${url}`) : undefined);

try {
  const [me, found] = await Promise.all([get(`users/${user}`), get(`search/repositories?q=user:${user}+archived:false&sort=stars&per_page=50`)]);
  const mine = found.items.filter((r) => !r.fork && r.name.toLowerCase() !== user.toLowerCase());
  if (!mine.length) throw new Error(`${user} has no public repositories of their own yet.`);
  const best = mine.toSorted((a, b) => b.stargazers_count - a.stargazers_count || Number(Boolean(b.description)) - Number(Boolean(a.description)));
  const old = JSON.parse(await readFile(FILE, "utf8"));
  const tech = (r) => [r.language, ...r.topics.filter((t) => t !== r.language?.toLowerCase()).slice(0, 3)].filter(Boolean).join(", ");
  const next = {
    profession: "developer",
    name: me.name || me.login,
    role: "Developer",
    intro: me.bio || `Projects by ${me.name || me.login}.`,
    ...(me.hireable && { status: "Open to work" }),
    ...(me.email && { email: me.email }),
    github: me.login,
    links: me.blog ? [{ label: "Website", url: web(me.blog) }] : [],
    language: old.language, theme: old.theme, plate: { text: me.login.toUpperCase().slice(0, 12) }, music: old.music,
    projects: best.slice(0, SHOWN).map((r) => ({ name: r.name, text: r.description || r.name, details: tech(r), ...(r.homepage && { url: web(r.homepage) }), code: r.html_url })),
    more: best.slice(SHOWN, SHOWN + 12).map((r) => ({ name: r.name, url: r.html_url, text: r.description || "", details: r.language || "", year: Number(r.created_at.slice(0, 4)) })),
    jobs: [], education: [], skills: [],
  };
  await copyFile(FILE, new URL("../portfolio/portfolio.backup.json", import.meta.url));
  await writeFile(FILE, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`Done: ${next.projects.length} projects and ${next.more.length} more repositories.\nNow open portfolio/portfolio.json and fix your role, add jobs, skills and pictures. The old file is portfolio.backup.json.`);
} catch (error) { console.error(error.message); process.exit(1); }
