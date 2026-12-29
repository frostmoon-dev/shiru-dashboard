export const STATUSES = { working: 'Working on it', resting: 'Resting', finished: 'Finished' } as const;
export type Status = keyof typeof STATUSES;

export interface Project {
  id: string;
  name: string;
  status: Status;
  /** The next small step, left by the person for themselves. Empty when there is none. */
  step: string;
  /** Where it can be seen, or empty. Always http or https. */
  link: string;
  /** "owner/name" on GitHub, or null for one added by hand. */
  repo: string | null;
  /** When GitHub last saw work on it, as an ISO time. */
  pushed: string | null;
}

/** Whose public list is read. This is the account the day book itself lives in. */
const OWNER = 'frostmoon-dev';
const DAY = 86_400_000;

export interface Repo {
  name: string;
  repo: string;
  about: string;
  link: string;
  pushed: string;
  archived: boolean;
}

/** A web address, with https added when it was left out. Null for anything that is not one. */
export function parseLink(typed: string): string | null {
  const text = typed.trim();
  if (!text) return '';
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

/** Reads GitHub's answer, leaving out anything that is not whole. Newest work first. */
export function readRepos(answer: unknown): Repo[] {
  if (!Array.isArray(answer)) return [];
  return answer
    .filter((r) => typeof r?.name === 'string' && typeof r.full_name === 'string' && !Number.isNaN(Date.parse(r.pushed_at)))
    .map((r) => ({
      name: r.name,
      repo: r.full_name,
      about: typeof r.description === 'string' ? r.description : '',
      link: typeof r.homepage === 'string' ? (parseLink(r.homepage) ?? '') : '',
      pushed: r.pushed_at,
      archived: r.archived === true,
    }))
    .sort((a, z) => z.pushed.localeCompare(a.pushed));
}

let kept: { at: number; repos: Promise<Repo[]> } | null = null;
/** The public list, asked for at most every ten minutes: GitHub allows sixty questions an hour without a key. */
export function loadRepos(): Promise<Repo[]> {
  if (kept && Date.now() - kept.at < 600_000) return kept.repos;
  const repos = fetch(`https://api.github.com/users/${OWNER}/repos?type=owner&sort=pushed&per_page=100`, {
    headers: { Accept: 'application/vnd.github+json' },
  })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then(readRepos);
  kept = { at: Date.now(), repos };
  // a failed question may be asked again
  repos.catch(() => (kept = null));
  return repos;
}

/** One touched in the last month is most likely still on the person's mind; the rest begin at rest. */
export const projectFrom = (r: Repo, now: number): Project => ({
  id: crypto.randomUUID(),
  name: r.name,
  status: r.archived ? 'finished' : now - Date.parse(r.pushed) < 30 * DAY ? 'working' : 'resting',
  step: '',
  link: r.link,
  repo: r.repo,
  pushed: r.pushed,
});
