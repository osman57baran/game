// Otomatik güncelleme yayını: node tools/yayinla.mjs ["sürüm notu"] [--ayni]
// Sürüm numarasını artırır, oyunu derler ve yayin/ klasörünü hazırlar.
// Klasör commit'lenip push'lanınca telefonlar bir sonraki açılışta yeni sürümü indirir.
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const v = JSON.parse(readFileSync(join(root, 'surum.json'), 'utf8'));
if (!args.includes('--ayni')) v.surum++;
const note = args.find((a) => !a.startsWith('--'));
if (note) v.notlar = note;
writeFileSync(join(root, 'surum.json'), JSON.stringify(v, null, 2) + '\n');
execSync('npm run build', { cwd: root, stdio: 'inherit' });

const dist = join(root, 'dist');
const out = join(root, 'yayin');
rmSync(out, { recursive: true, force: true });
cpSync(dist, join(out, 'dosyalar'), { recursive: true });
const dosyalar = {};
for (const e of readdirSync(dist, { recursive: true, withFileTypes: true }).sort((a, b) => (join(a.parentPath, a.name) < join(b.parentPath, b.name) ? -1 : 1)))
  if (e.isFile()) {
    const f = join(e.parentPath, e.name);
    dosyalar[relative(dist, f).split(sep).join('/')] = createHash('sha256').update(readFileSync(f)).digest('hex');
  }
writeFileSync(join(out, 'surum.json'), JSON.stringify({ ...v, dosyalar }, null, 1) + '\n');
console.log(`Sürüm ${v.surum} hazır: ${Object.keys(dosyalar).length} dosya`);
