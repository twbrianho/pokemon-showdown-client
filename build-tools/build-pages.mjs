#!/usr/bin/env node
/**
 * Unified build & Cloudflare Pages packager for the custom DnD Showdown Client.
 *
 * Usage:
 *   node build-tools/build-pages.mjs           # Sync sprites/config + build client locally
 *   node build-tools/build-pages.mjs --pages   # Also stage symlink-free dist-pages/ for Cloudflare Pages
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PLAY_DIR = path.join(ROOT_DIR, 'play.pokemonshowdown.com');
const CUSTOM_SPRITES_DIR = path.join(ROOT_DIR, 'custom-sprites');
const CACHES_DIR = path.join(ROOT_DIR, 'caches');
const CACHE_SERVER_DIR = path.join(CACHES_DIR, 'pokemon-showdown');
const DIST_PAGES_DIR = path.join(ROOT_DIR, 'dist-pages');

const stagePages = process.argv.includes('--pages');

function copyDirMerge(src, dest, filterFn = () => true) {
	if (!fs.existsSync(src)) return;
	fs.mkdirSync(dest, { recursive: true });
	for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
		if (!filterFn(entry, src)) continue;
		const srcPath = path.join(src, entry.name);
		const destPath = path.join(dest, entry.name);
		if (entry.isSymbolicLink()) {
			// Skip dangling or out-of-tree symlinks
			if (!fs.existsSync(srcPath)) continue;
			const realStat = fs.statSync(srcPath);
			if (realStat.isDirectory()) {
				copyDirMerge(srcPath, destPath, filterFn);
			} else if (realStat.isFile()) {
				fs.copyFileSync(srcPath, destPath);
			}
		} else if (entry.isDirectory()) {
			copyDirMerge(srcPath, destPath, filterFn);
		} else if (entry.isFile()) {
			fs.copyFileSync(srcPath, destPath);
		}
	}
}

// 1. Ensure config/config.js exists (in CI, seed from tracked config/config-prod.js)
const configPath = path.join(ROOT_DIR, 'config', 'config.js');
const prodConfigPath = path.join(ROOT_DIR, 'config', 'config-prod.js');
if (!fs.existsSync(configPath) && fs.existsSync(prodConfigPath)) {
	console.log('[build-dnd] Seeding config/config.js from config/config-prod.js');
	fs.copyFileSync(prodConfigPath, configPath);
}

// 2. Ensure caches/pokemon-showdown points to the sibling server repo locally if not already present
if (!fs.existsSync(CACHE_SERVER_DIR)) {
	const siblingServer = process.env.SHOWDOWN_SERVER_DIR
		? path.resolve(process.env.SHOWDOWN_SERVER_DIR)
		: path.resolve(ROOT_DIR, '..', 'pokemon-showdown');

	if (fs.existsSync(siblingServer)) {
		fs.mkdirSync(CACHES_DIR, { recursive: true });
		fs.symlinkSync(siblingServer, CACHE_SERVER_DIR, 'dir');
		console.log(`[build-dnd] Linked caches/pokemon-showdown -> ${siblingServer}`);
	} else {
		console.error(
			'[build-dnd] Missing caches/pokemon-showdown and no sibling ../pokemon-showdown found.\n' +
			'Set SHOWDOWN_SERVER_DIR or check out twbrianho/pokemon-showdown into caches/pokemon-showdown.'
		);
		process.exit(1);
	}
}

// 3. Copy tracked custom-sprites/ into play.pokemonshowdown.com/sprites/ BEFORE build-minidex runs
if (fs.existsSync(CUSTOM_SPRITES_DIR)) {
	console.log('[build-dnd] Syncing custom-sprites/ -> play.pokemonshowdown.com/sprites/');
	copyDirMerge(
		CUSTOM_SPRITES_DIR,
		path.join(PLAY_DIR, 'sprites'),
		(entry) => !entry.name.startsWith('.')
	);
}

// 4. Run full Showdown client build without pulling upstream over our custom server repo
console.log('[build-dnd] Running: node build full --no-update');
execSync('node build full --no-update', { cwd: ROOT_DIR, stdio: 'inherit' });

// 5. Optionally stage clean, symlink-free dist-pages/ for Cloudflare Pages
if (stagePages) {
	console.log('[build-pages] Staging dist-pages/ for Cloudflare Pages...');
	fs.rmSync(DIST_PAGES_DIR, { recursive: true, force: true });
	fs.mkdirSync(DIST_PAGES_DIR, { recursive: true });

	const SKIP_TOP_LEVEL = new Set(['src', 'caches', 'config', 'dirindex']);
	copyDirMerge(PLAY_DIR, DIST_PAGES_DIR, (entry, parentDir) => {
		if (entry.name.startsWith('.')) return false;
		if (entry.name.endsWith('.php')) return false;
		if (parentDir === PLAY_DIR && SKIP_TOP_LEVEL.has(entry.name)) return false;
		return true;
	});

	// Write real config/config.js (no symlinks!)
	const distConfigDir = path.join(DIST_PAGES_DIR, 'config');
	fs.mkdirSync(distConfigDir, { recursive: true });
	fs.copyFileSync(configPath, path.join(distConfigDir, 'config.js'));

	// Write Cloudflare Pages _headers for optimal caching + CORS for custom sprites
	const headersContent = `/index.html
  Cache-Control: public, max-age=0, must-revalidate

/config/*
  Cache-Control: public, max-age=0, must-revalidate

/sprites/*
  Access-Control-Allow-Origin: *
  Cache-Control: public, max-age=604800

/fx/*
  Cache-Control: public, max-age=604800

/js/*
  Cache-Control: public, max-age=86400

/data/*
  Cache-Control: public, max-age=86400

/style/*
  Cache-Control: public, max-age=86400
`;
	fs.writeFileSync(path.join(DIST_PAGES_DIR, '_headers'), headersContent, 'utf-8');
	console.log(`[build-pages] Ready to deploy: ${DIST_PAGES_DIR}`);
}
