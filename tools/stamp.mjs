#!/usr/bin/env node
// Gives every local file the site loads an address that changes whenever the file changes:
// index.html asks for css/pages.css?v=<first 10 characters of its SHA-256>, and so on.
// A browser that saved an older copy of a file can then never show it beside newer ones
// (the old logo once showed through under the new cover line this way).
//
// It rewrites href, src and poster in the top-level .html pages and url(...) in stylesheets.
// A stylesheet's version covers the files it points at, so a new image gives it a new version too.
// A script with a folder of the same name (js/guide.js and js/guide/) loads that folder under its
// own version, so its version covers every file in that folder.
//
// Run it with `node tools/stamp.mjs`; the pre-commit hook in .githooks runs it before every commit.
// It prints the files it rewrote, one per line, and changes nothing when every version is current.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PATTERNS = {
    '.html': /\b(href|src|poster)="([^"]+)"/g,
    '.css': /url\(\s*(["']?)([^"')]+)\1\s*\)/g,
};

const versions = new Map();
const busy = new Set();
const rewritten = [];

const isLocal = ref => ref.trim() !== '' && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\/)/i.test(ref);
const isFile = path => existsSync(path) && statSync(path).isFile();

function* walk(folder) {
    for (const name of readdirSync(folder).sort()) {
        const path = join(folder, name);
        if (statSync(path).isDirectory()) yield* walk(path);
        else yield path;
    }
}

function withVersion(query, version) {
    const kept = query.replace(/^\?/, '').split('&').filter(part => part && !part.startsWith('v='));
    return `?${[...kept, `v=${version}`].join('&')}`;
}

// The file's final contents, after its own references are stamped.
function settle(file) {
    const pattern = PATTERNS[extname(file)];
    const original = readFileSync(file);
    if (!pattern) return original;
    const text = original.toString('utf8');
    const stamped = text.replace(pattern, (whole, _, ref) => {
        if (!isLocal(ref)) return whole;
        const [, path, query = '', hash = ''] = ref.match(/^([^?#]*)(\?[^#]*)?(#.*)?$/);
        const target = resolve(dirname(file), decodeURI(path));
        if (!path || extname(target) === '.html' || !target.startsWith(root + sep) || !isFile(target)) return whole;
        const version = versionOf(target);
        return version ? whole.replace(ref, () => path + withVersion(query, version) + hash) : whole;
    });
    if (stamped !== text) {
        writeFileSync(file, stamped);
        rewritten.push(relative(root, file));
    }
    return Buffer.from(stamped);
}

function versionOf(file) {
    if (versions.has(file)) return versions.get(file);
    if (busy.has(file)) return null;
    busy.add(file);
    const hash = createHash('sha256').update(settle(file));
    const folder = file.slice(0, -extname(file).length);
    if (extname(file) === '.js' && existsSync(folder) && statSync(folder).isDirectory())
        for (const part of walk(folder)) hash.update(relative(root, part)).update(readFileSync(part));
    const version = hash.digest('hex').slice(0, 10);
    busy.delete(file);
    versions.set(file, version);
    return version;
}

for (const page of readdirSync(root).filter(name => name.endsWith('.html')).sort()) settle(join(root, page));
if (rewritten.length) console.log(rewritten.join('\n'));
