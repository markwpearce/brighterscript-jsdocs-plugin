#!/usr/bin/env node
/**
 * Helpers used by the release workflows in .github/workflows. Node built-ins only (plus the `npm` and `git` CLIs).
 *
 *   node scripts/release.mjs update-dependencies   lockstep-upgrade brighterscript (see below)
 *   node scripts/release.mjs changelog <version>   move the [Unreleased] CHANGELOG section to [<version>] - <today>
 *   node scripts/release.mjs notes <version>       print the CHANGELOG section for <version> (GitHub release body)
 *
 * Dependency rule (matches rokucommunity/workflows, which the RokuCommunity release tracker mirrors):
 * if this project and brighterscript are on the same prerelease build (eg. both `alpha.58`) and brighterscript's
 * next build (`alpha.59`) is published, install exactly that. Otherwise install the newest published version above
 * the current pin, never a downgrade, and never a stable version from an older major.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const LOCKSTEP_DEPENDENCIES = ['brighterscript'];

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const npm = (...args) => execFileSync('npm', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

/** `1.0.0-alpha.58` -> `{ core: '1.0.0', preid: 'alpha', num: 58 }`, or undefined preid/num for non-prereleases */
function parsePrerelease(version) {
    const match = /^(\d+\.\d+\.\d+)(?:-([0-9A-Za-z-]+)\.(\d+))?$/.exec(version ?? '');
    return match ? { core: match[1], preid: match[2], num: match[3] === undefined ? undefined : Number(match[3]) } : undefined;
}

function npmVersions(spec) {
    try {
        const out = npm('view', spec, 'version', '--json');
        if (!out) {
            return [];
        }
        const parsed = JSON.parse(out);
        return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
        return [];
    }
}

function updateDependencies() {
    const pkg = readJson('package.json');
    const project = parsePrerelease(pkg.version);
    for (const name of LOCKSTEP_DEPENDENCIES) {
        const range = pkg.dependencies?.[name] ?? pkg.devDependencies?.[name];
        if (!range) {
            continue;
        }
        const floor = readJson(`node_modules/${name}/package.json`).version;
        const dep = parsePrerelease(floor);
        let target;

        if (project?.preid && dep?.preid === project.preid && dep.num === project.num) {
            const lockstep = `${dep.core}-${dep.preid}.${dep.num + 1}`;
            if (npmVersions(`${name}@${lockstep}`).includes(lockstep)) {
                target = lockstep;
                console.log(`${name}: lockstep ${floor} -> ${target}`);
            }
        }
        if (!target) {
            //npm sorts ascending; keep to the same major so a prerelease line never "upgrades" to an older stable major
            const major = Number(floor.split('.')[0]);
            const candidates = npmVersions(`${name}@>${floor} <${major + 1}.0.0-0`);
            target = candidates.at(-1);
            console.log(target ? `${name}: ${floor} -> ${target} (newest above current)` : `${name}: ${floor} is already the newest`);
        }
        if (target) {
            const isDev = !pkg.dependencies?.[name];
            execFileSync('npm', ['install', `${name}@^${target}`, isDev ? '--save-dev' : '--save'], { stdio: 'inherit' });
        }
    }
}

function previousTag() {
    try {
        return git('describe', '--tags', '--abbrev=0', '--match', 'v*');
    } catch {
        return undefined;
    }
}

function updateChangelog(version) {
    if (!version) {
        throw new Error('changelog: version is required');
    }
    const file = 'CHANGELOG.md';
    const text = readFileSync(file, 'utf8');
    const match = /^## \[Unreleased\][^\n]*\n([\s\S]*?)(?=^## \[)/m.exec(text);
    if (!match) {
        throw new Error(`${file} has no "## [Unreleased]" section followed by a release section`);
    }
    if (new RegExp(`^## \\[${version.replace(/\./g, '\\.')}\\]`, 'm').test(text)) {
        throw new Error(`${file} already has a section for ${version}`);
    }
    let body = match[1].trim();
    if (!body) {
        //nothing written by hand: seed the section from commit subjects so the release PR has something to edit
        const tag = previousTag();
        const subjects = git('log', '--no-merges', '--format=%s', ...(tag ? [`${tag}..HEAD`] : []))
            .split('\n')
            .filter(s => s && !/^chore/i.test(s));
        body = `### Changed\n\n${subjects.length ? subjects.map(s => `- ${s}`).join('\n') : '- Maintenance release'}`;
    }
    const pkg = readJson('package.json');
    const tag = previousTag();
    let previousPkg = {};
    try {
        previousPkg = tag ? JSON.parse(git('show', `${tag}:package.json`)) : {};
    } catch { }
    for (const name of LOCKSTEP_DEPENDENCIES) {
        const range = pkg.dependencies?.[name] ?? pkg.devDependencies?.[name];
        const previousRange = previousPkg.dependencies?.[name] ?? previousPkg.devDependencies?.[name];
        if (range && range !== previousRange && !body.includes(`${name}@${range}`)) {
            body += `${body.includes('### Changed') ? '\n' : '\n\n### Changed\n\n'}- Updated to \`${name}@${range}\``;
        }
    }
    const date = new Date().toISOString().slice(0, 10);
    const updated = text.slice(0, match.index) + `## [Unreleased]\n\n## [${version}] - ${date}\n\n${body}\n\n` + text.slice(match.index + match[0].length);
    writeFileSync(file, updated);
    console.log(`${file}: moved [Unreleased] to [${version}] - ${date}`);
}

function releaseNotes(version) {
    const text = readFileSync('CHANGELOG.md', 'utf8');
    const start = text.search(new RegExp(`^## \\[${version.replace(/\./g, '\\.')}\\][^\n]*\n`, 'm'));
    if (start < 0) {
        return '';
    }
    const rest = text.slice(start).replace(/^[^\n]*\n/, '');
    const end = rest.search(/^## \[/m);
    return (end < 0 ? rest : rest.slice(0, end)).trim();
}

const [command, arg] = process.argv.slice(2);
switch (command) {
    case 'update-dependencies':
        updateDependencies();
        break;
    case 'changelog':
        updateChangelog(arg);
        break;
    case 'notes':
        process.stdout.write(releaseNotes(arg) + '\n');
        break;
    default:
        console.error(`Unknown command "${command}". Expected update-dependencies | changelog <version> | notes <version>`);
        process.exit(1);
}
