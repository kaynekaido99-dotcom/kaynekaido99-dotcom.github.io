import fs from 'node:fs/promises';

const username = process.env.GH_USERNAME;
const token = process.env.GH_TOKEN;
const year = Number(process.env.GH_YEAR || new Date().getUTCFullYear());

if (!username || !token) {
    throw new Error('Missing GH_USERNAME or GH_TOKEN');
}
if (!Number.isInteger(year) || year < 2008) {
    throw new Error(`Invalid contribution year: ${year}`);
}

const from = `${year}-01-01T00:00:00Z`;
const to = `${year}-12-31T23:59:59Z`;
const query = `
  query($username: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $username) {
      contributionsCollection(from: $from, to: $to) {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables: { username, from, to } }),
});

if (!response.ok) {
    throw new Error(`GitHub GraphQL request failed: ${response.status} ${await response.text()}`);
}

const json = await response.json();
if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
}

const calendar = json.data?.user?.contributionsCollection?.contributionCalendar;
if (!calendar || !Array.isArray(calendar.weeks)) {
    throw new Error(`GitHub returned no contribution calendar for ${username}.`);
}

const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
};
const weeks = calendar.weeks.map((week) => ({
    contributionDays: week.contributionDays.map((day) => ({
        date: day.date,
        contributionCount: day.contributionCount,
        level: levelMap[day.contributionLevel] ?? 0,
    })),
}));
const activeDays = weeks
    .flatMap((week) => week.contributionDays)
    .filter((day) => day.contributionCount > 0).length;

const output = {
    username,
    year,
    updatedAt: new Date().toISOString(),
    totalContributions: calendar.totalContributions,
    activeDays,
    weeks,
};

await fs.mkdir('public', { recursive: true });
await fs.writeFile('public/github-contributions.json', JSON.stringify(output, null, 2));
