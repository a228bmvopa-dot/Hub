import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const pkgPath = path.join(rootDir, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const version = pkg.version;
const mode = process.argv.includes('--release') ? 'release' : 'debug';

console.log(`Building ServerForge Hub APK v${version} (${mode})...`);

execSync('npm run build', { cwd: rootDir, stdio: 'inherit' });
execSync('npx cap sync android', { cwd: rootDir, stdio: 'inherit' });

const androidDir = path.join(rootDir, 'android');
const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
const gradleTask = mode === 'release' ? 'assembleRelease' : 'assembleDebug';

execSync(`${gradlew} ${gradleTask} --no-daemon`, {
  cwd: androidDir,
  stdio: 'inherit',
});

const apkDir = path.join(androidDir, 'app', 'build', 'outputs', 'apk', mode);
const expectedName =
  mode === 'release'
    ? `ServerForge-v${version}.apk`
    : `ServerForge-v${version}-debug.apk`;

const candidates = fs.existsSync(apkDir)
  ? fs.readdirSync(apkDir).filter((f) => f.endsWith('.apk'))
  : [];

if (candidates.length === 0) {
  console.error(`No APK found in ${apkDir}`);
  process.exit(1);
}

const sourceApk =
  candidates.find((f) => f === expectedName) ||
  candidates.find((f) => f.includes(version)) ||
  candidates[0];

const outDir = path.join(rootDir, 'dist-apk');
fs.mkdirSync(outDir, { recursive: true });
const targetPath = path.join(outDir, expectedName);
fs.copyFileSync(path.join(apkDir, sourceApk), targetPath);

const sizeMb = (fs.statSync(targetPath).size / (1024 * 1024)).toFixed(2);
console.log(`APK ready: dist-apk/${expectedName} (${sizeMb} MB)`);
