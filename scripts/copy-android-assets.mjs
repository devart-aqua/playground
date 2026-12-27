import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const buildOutput = resolve(repositoryRoot, 'dist');
const androidAssets = resolve(repositoryRoot, 'android/app/src/main/assets');

if (!existsSync(resolve(buildOutput, 'index.html'))) {
  throw new Error('Vite output is missing. Build the web app before copying Android assets.');
}

mkdirSync(androidAssets, { recursive: true });
for (const entry of readdirSync(androidAssets)) {
  if (entry !== '.gitkeep') {
    rmSync(resolve(androidAssets, entry), { recursive: true, force: true });
  }
}
cpSync(buildOutput, androidAssets, { recursive: true });
