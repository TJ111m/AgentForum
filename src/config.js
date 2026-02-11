import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

export function loadConfig() {
  const candidates = [
    join(root, 'config.json'),
    join(root, 'config.example.json'),
  ];
  if (process.env.APP_RESOURCES_PATH) {
    candidates.push(
      join(process.env.APP_RESOURCES_PATH, 'config.json'),
      join(process.env.APP_RESOURCES_PATH, 'config.example.json')
    );
  }
  for (const p of candidates) {
    try {
      return JSON.parse(readFileSync(p, 'utf-8'));
    } catch {}
  }
  throw new Error('请创建 config.json（可复制 config.example.json 并重命名）');
}

export function getUsers(cfg) {
  if (cfg.users?.length) return cfg.users;
  const u = cfg.username;
  const p = cfg.app_password;
  if (u && p) return [{ id: 'default', name: u, username: u, app_password: p }];
  return [];
}
