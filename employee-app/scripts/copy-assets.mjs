import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function copyDir(from, to) {
  await mkdir(to, { recursive: true });
  await cp(from, to, { recursive: true, force: true });
}

await copyDir(
  path.join(root, 'node_modules', '@litertjs', 'core', 'wasm'),
  path.join(root, 'public', 'wasm', 'litert'),
);
await copyDir(
  path.join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm'),
  path.join(root, 'public', 'wasm', 'mediapipe'),
);
console.log('Copied LiteRT and MediaPipe WASM assets to public/wasm/');
