import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { APP_BUILD } from './version';

/** Yayın klasörü: önce ana dal, yoksa geliştirme dalı. En yüksek sürüm kazanır. */
const REPO = 'https://raw.githubusercontent.com/osman57baran/game';
const SOURCES = [`${REPO}/main/moba/yayin/`, `${REPO}/claude/cool-thompson-lmxhor/moba/yayin/`];

interface Release {
  surum: number;
  /** Bu sürümün çalışabildiği en eski APK (versionCode). */
  enAzUygulama: number;
  notlar: string;
  dosyalar: Record<string, string>;
}

/** Açmayı denediğimiz son sürüm: kesilen indirmeyi, açılamayan sürümden ayırır. */
const TRIED = 'kristal-vadisi-denenen-surum';
async function activate(b: { id: string; version: string }): Promise<void> {
  localStorage.setItem(TRIED, b.version);
  await CapacitorUpdater.set({ id: b.id });
}

const label = (n: number): string => `2.0.${n}`;
export const buildOf = (version: string): number => Number(/^2\.0\.(\d+)$/.exec(version)?.[1] ?? 0);

/** Birden çok kaynaktan en yeni geçerli yayını seçer. */
export function newest<T extends { surum: number }>(list: (T | null)[]): T | null {
  return list.reduce<T | null>((a, b) => (b && Number.isInteger(b.surum) && (!a || b.surum > a.surum) ? b : a), null);
}

async function fetchRelease(base: string): Promise<(Release & { base: string }) | null> {
  try {
    const r = await fetch(`${base}surum.json?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    return r.ok ? { ...((await r.json()) as Release), base } : null;
  } catch {
    return null; // internet yok: oyun eldeki sürümle açılır
  }
}

/** Açılışta: daha önce inmiş yeni sürüm varsa ona geç. true dönerse sayfa yeniden yükleniyor. */
export async function applyDownloaded(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const { bundles } = await CapacitorUpdater.list();
    // 'pending' = indi ama hiç denenmedi; açılamayan sürüm 'error' olur ve bir daha seçilmez
    const ready = bundles.filter((b) => b.status === 'pending' && buildOf(b.version) > APP_BUILD).sort((a, b) => buildOf(b.version) - buildOf(a.version))[0];
    if (!ready) return false;
    await activate(ready);
    return true;
  } catch (e) {
    console.warn('Güncelleme uygulanamadı', e);
    return false;
  }
}

/** Oyun sağlıklı açıldı: bu çağrılmazsa eklenti önceki çalışan sürüme döner. */
export async function confirmReady(): Promise<void> {
  if (Capacitor.isNativePlatform()) await CapacitorUpdater.notifyAppReady().catch(() => undefined);
}

/** Arka planda yeni sürümü denetler; yalnızca değişen dosyalar iner. */
export async function checkForUpdate(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const rel = newest(await Promise.all(SOURCES.map(fetchRelease)));
  if (!rel || rel.surum <= APP_BUILD) return;
  const pill = document.createElement('div');
  pill.className = 'update-pill';
  document.body.appendChild(pill);
  if (Number((await App.getInfo()).build) < rel.enAzUygulama) {
    pill.textContent = 'Yeni sürüm için yeni APK kurman gerekiyor';
    setTimeout(() => pill.remove(), 12000);
    return;
  }
  const version = label(rel.surum);
  const sub = await CapacitorUpdater.addListener('updaterEvent', (e) => {
    if (e.type === 'download') pill.textContent = `Yeni sürüm iniyor… %${Math.round(e.data.percent)}`;
  });
  try {
    const { bundles } = await CapacitorUpdater.list();
    const old = bundles.find((b) => b.version === version);
    if (old && old.status !== 'pending') {
      if (old.status === 'error' && localStorage.getItem(TRIED) === version) {
        pill.remove(); // bu sürüm bu telefonda açılmadı; sonrakini bekle
        return;
      }
      await CapacitorUpdater.delete({ id: old.id }).catch(() => undefined); // yarım kalan indirme: baştan
    }
    let id = old?.status === 'pending' ? old.id : '';
    if (!id) {
      pill.textContent = 'Yeni sürüm iniyor…';
      const manifest = Object.entries(rel.dosyalar).map(([file_name, file_hash]) => ({
        file_name,
        file_hash,
        download_url: `${rel.base}dosyalar/${file_name.split('/').map(encodeURIComponent).join('/')}`,
      }));
      id = (await CapacitorUpdater.download({ url: `${rel.base}surum.json`, version, manifest })).id;
    }
    pill.innerHTML = '<span>Yeni sürüm hazır</span><button>Şimdi geç</button>';
    pill.querySelector('button')!.addEventListener('click', () => void activate({ id, version }));
  } catch (e) {
    console.warn('Güncelleme indirilemedi', e);
    pill.remove();
  } finally {
    void sub.remove();
  }
}
