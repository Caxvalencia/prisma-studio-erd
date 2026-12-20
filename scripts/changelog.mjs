import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const CHANGELOG_PATH = resolve('CHANGELOG.md');
const PACKAGE_JSON_PATH = resolve('package.json');
const HEADER = `# Changelog

Todos los cambios notables de **prisma-studio-erd** se documentan en este archivo.
`;

const SECTIONS = [
  { key: 'feat', title: 'Novedades' },
  { key: 'fix', title: 'Correcciones' },
  { key: 'perf', title: 'Rendimiento' },
  { key: 'refactor', title: 'Refactorización' },
  { key: 'docs', title: 'Documentación' },
  { key: 'chore', title: 'Mantenimiento' },
  { key: 'other', title: 'Otros' },
];

const MAINTENANCE_TYPES = new Set(['chore', 'build', 'ci', 'style', 'test']);
const CONVENTIONAL_RE = /^([a-z]+)(\([^)]+\))?(!)?:\s*(.+)$/i;

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function getLatestTag() {
  try {
    return git(['describe', '--tags', '--abbrev=0']) || null;
  } catch {
    return null;
  }
}

function getRepositoryBaseUrl(pkg) {
  const raw = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url;
  if (!raw) return null;

  return raw.replace(/^git\+/, '').replace(/\.git$/, '');
}

function getCommitsSince(tag) {
  const args = ['log', '--pretty=format:%s%x1f%h'];
  if (tag) args.push(`${tag}..HEAD`);

  const output = git(args);
  if (!output) return [];

  return output
    .split('\n')
    .map((line) => {
      const [subject, hash] = line.split('\x1f');
      return { subject: subject?.trim() ?? '', hash: hash?.trim() ?? '' };
    })
    .filter((c) => c.subject && !/^chore\(release\):/i.test(c.subject));
}

function categorize(subject) {
  const match = subject.match(CONVENTIONAL_RE);
  if (!match) {
    return { key: 'other', scope: null, breaking: false, description: subject };
  }

  const rawType = match[1].toLowerCase();
  const scope = match[2] ? match[2].slice(1, -1) : null;
  const breaking = Boolean(match[3]);
  const description = match[4];

  if (rawType === 'feat' || rawType === 'fix' || rawType === 'perf' || rawType === 'refactor') {
    return { key: rawType, scope, breaking, description };
  }

  if (rawType === 'docs') {
    return { key: 'docs', scope, breaking, description };
  }

  if (MAINTENANCE_TYPES.has(rawType)) {
    return { key: 'chore', scope, breaking, description };
  }

  return { key: 'other', scope, breaking, description };
}

function buildSection(version, lastTag, repoUrl, commits) {
  const date = new Date().toISOString().slice(0, 10);
  const tagName = `v${version}`;
  const heading =
    repoUrl && lastTag
      ? `## [${tagName}](${repoUrl}/compare/${lastTag}...${tagName}) - ${date}`
      : `## ${tagName} - ${date}`;

  const grouped = new Map(SECTIONS.map((s) => [s.key, []]));

  for (const commit of commits) {
    const parsed = categorize(commit.subject);
    const scopePrefix = parsed.scope ? `**${parsed.scope}:** ` : '';
    const breakingPrefix = parsed.breaking ? '**BREAKING:** ' : '';
    const hashRef =
      repoUrl && commit.hash ? ` ([${commit.hash}](${repoUrl}/commit/${commit.hash}))` : '';

    grouped
      .get(parsed.key)
      .push(`- ${breakingPrefix}${scopePrefix}${parsed.description}${hashRef}`);
  }

  const blocks = [heading];

  for (const section of SECTIONS) {
    const items = grouped.get(section.key);
    if (items.length === 0) continue;
    blocks.push('', `### ${section.title}`, '', ...items);
  }

  if (blocks.length === 1) {
    blocks.push('', '_Sin cambios registrados._');
  }

  return `${blocks.join('\n')}\n`;
}

function main() {
  const pkg = JSON.parse(readFileSync(PACKAGE_JSON_PATH, 'utf8'));
  const version = (process.argv[2] ?? pkg.version).replace(/^v/, '');
  const lastTag = getLatestTag();
  const repoUrl = getRepositoryBaseUrl(pkg);
  const commits = getCommitsSince(lastTag);

  const newSection = buildSection(version, lastTag, repoUrl, commits);
  const existing = existsSync(CHANGELOG_PATH) ? readFileSync(CHANGELOG_PATH, 'utf8') : '';

  if (existing.includes(`## v${version} `) || existing.includes(`## [v${version}]`)) {
    console.log(`CHANGELOG.md ya contiene una sección para v${version}.`);
    return;
  }

  let body = existing.trim();
  if (body.startsWith('# Changelog')) {
    const firstSectionIndex = body.indexOf('\n## ');
    body = firstSectionIndex === -1 ? '' : body.slice(firstSectionIndex + 1);
  }

  const nextContent = body ? `${HEADER}\n${newSection}\n${body}\n` : `${HEADER}\n${newSection}`;
  writeFileSync(CHANGELOG_PATH, nextContent, 'utf8');
  console.log(`CHANGELOG.md actualizado con v${version} (${commits.length} commits).`);
}

main();
