// Reads public GitHub data for the profile cards and saves it to profile/data/github.json.
// Needs GITHUB_TOKEN. Without it, prints a note and exits cleanly; render.mjs then refuses to run,
// so cards are only ever drawn from real data.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(readFileSync(join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('fetch: GITHUB_TOKEN is not set, skipping. render.mjs needs fetched data, so set the token to render.');
  process.exit(0);
}

async function gql(query, variables = {}) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.errors) throw new Error(`GitHub GraphQL ${res.status}: ${JSON.stringify(body.errors ?? body)}`);
  return body.data;
}

const login = cfg.username;

// 1. Profile, totals and the contribution calendar (last 12 months).
const base = await gql(
  `query($login:String!){
    user(login:$login){
      login name
      followers{totalCount}
      pullRequests{totalCount}
      issues{totalCount}
      repositories(ownerAffiliations:OWNER, privacy:PUBLIC){totalCount}
      contributionsCollection{
        contributionYears
        contributionCalendar{
          totalContributions
          weeks{contributionDays{date contributionCount contributionLevel}}
        }
      }
    }
  }`,
  { login },
);
const user = base.user;
if (!user) throw new Error(`User ${login} not found`);

// 2. Commits across every contribution year.
const years = user.contributionsCollection.contributionYears;
let commits = 0;
for (const y of years) {
  const from = `${y}-01-01T00:00:00Z`;
  const to = `${y}-12-31T23:59:59Z`;
  const d = await gql(
    `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){totalCommitContributions restrictedContributionsCount}}}`,
    { login, from, to },
  );
  commits += d.user.contributionsCollection.totalCommitContributions;
}

// 3. Public, non-fork repos: stars and language sizes.
let stars = 0;
const sizes = new Map();
const excluded = new Set((cfg.languages?.excludeRepos ?? []).map((r) => r.toLowerCase()));
let cursor = null;
do {
  const d = await gql(
    `query($login:String!,$cursor:String){user(login:$login){repositories(first:100, after:$cursor, ownerAffiliations:OWNER, privacy:PUBLIC, isFork:false){
      pageInfo{hasNextPage endCursor}
      nodes{name stargazerCount languages(first:20, orderBy:{field:SIZE, direction:DESC}){edges{size node{name color}}}}
    }}}`,
    { login, cursor },
  );
  const page = d.user.repositories;
  for (const r of page.nodes) {
    stars += r.stargazerCount;
    if (excluded.has(r.name.toLowerCase())) continue;
    for (const e of r.languages.edges) {
      const cur = sizes.get(e.node.name) ?? { name: e.node.name, color: e.node.color, size: 0 };
      cur.size += e.size;
      sizes.set(e.node.name, cur);
    }
  }
  cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (cursor);

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const cal = user.contributionsCollection.contributionCalendar;
const days = cal.weeks.flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 }));

const out = {
  fetchedAt: new Date().toISOString(),
  user: { login: user.login, name: user.name },
  totals: {
    commits,
    prs: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars,
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount,
  },
  calendar: { total: cal.totalContributions, days },
  languages: [...sizes.values()].sort((a, b) => b.size - a.size),
};

const file = join(here, 'data', 'github.json');
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
console.log(
  `fetch: saved ${file}: ${commits} commits, ${out.totals.prs} PRs, ${out.totals.issues} issues, ${stars} stars, ${out.totals.repos} repos, ${days.length} days, ${out.languages.length} languages`,
);
