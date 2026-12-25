import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const pkgPath = path.join(rootDir, 'package.json');
const appVersionPath = path.join(rootDir, 'src', 'utils', 'appVersion.ts');
const nsiPath = path.join(rootDir, 'build', 'installer.nsi');

const nextVersion = (process.argv[2] || '').trim().replace(/^v/, '');
const semverRe = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

if (!semverRe.test(nextVersion)) {
  console.error('Usage: npm run version:set -- <major.minor.patch>');
  console.error('Example: npm run version:set -- 1.1.3');
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const prevVersion = pkg.version;
pkg.version = nextVersion;
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

if (fs.existsSync(appVersionPath)) {
  let content = fs.readFileSync(appVersionPath, 'utf8');
  content = content.replace(
    /export const APP_VERSION = '[^']*';/,
    `export const APP_VERSION = '${nextVersion}';`,
  );
  const today = new Date().toISOString().slice(0, 10);
  content = content.replace(
    /export const APP_RELEASE_DATE = '[^']*';/,
    `export const APP_RELEASE_DATE = '${today}';`,
  );
  fs.writeFileSync(appVersionPath, content, 'utf8');
}

if (fs.existsSync(nsiPath)) {
  let nsi = fs.readFileSync(nsiPath, 'utf8');
  nsi = nsi.replace(/!define VERSION "[^"]*"/, `!define VERSION "${nextVersion}"`);
  fs.writeFileSync(nsiPath, nsi, 'utf8');
}

console.log(`Updated version: ${prevVersion} -> ${nextVersion} (package.json, appVersion.ts, installer.nsi)`);
console.log(`Next APK output will be named: ServerForge-v${nextVersion}.apk`);
console.log(`Next Windows installer will be named: ServerForge-Setup-${nextVersion}.exe`);
