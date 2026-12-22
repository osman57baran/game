import { beforeEach, describe, expect, it, vi } from 'vitest';

const up = vi.hoisted(() => ({ list: vi.fn(), set: vi.fn(), delete: vi.fn(), download: vi.fn(), addListener: vi.fn(), notifyAppReady: vi.fn() }));
const store = new Map<string, string>();
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('@capacitor/app', () => ({ App: { getInfo: async () => ({ build: '2' }) } }));
vi.mock('@capgo/capacitor-updater', () => ({ CapacitorUpdater: up }));
import { applyDownloaded, buildOf, checkForUpdate, newest } from '../src/update';
import { APP_BUILD } from '../src/version';

const yeni = APP_BUILD + 1;
const yayin = (surum: number, enAzUygulama = 2) => ({ surum, enAzUygulama, notlar: '', dosyalar: { 'index.html': 'aa', 'models/kael.glb': 'bb' } });
let pill: { textContent: string; innerHTML: string; className: string; remove: () => void; querySelector: () => { addEventListener: (t: string, f: () => void) => void } };
let click: (() => void) | null = null;

beforeEach(() => {
  Object.values(up).forEach((f) => f.mockReset());
  up.list.mockResolvedValue({ bundles: [] });
  up.set.mockResolvedValue(undefined);
  up.delete.mockResolvedValue(undefined);
  up.addListener.mockResolvedValue({ remove: async () => undefined });
  up.download.mockResolvedValue({ id: 'yeni' });
  store.clear();
  click = null;
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
  pill = { textContent: '', innerHTML: '', className: '', remove: () => undefined, querySelector: () => ({ addEventListener: (_t, f) => (click = f) }) };
  vi.stubGlobal('document', { createElement: () => pill, body: { appendChild: () => undefined } });
  vi.stubGlobal('setTimeout', () => 0);
});
const sunucu = (r: unknown) => vi.stubGlobal('fetch', async () => (r ? { ok: true, json: async () => r } : { ok: false }));

describe('otomatik güncelleme', () => {
  it('sürüm etiketini çözer, en yeni yayını seçer', () => {
    expect(buildOf('2.0.17')).toBe(17);
    expect(buildOf('builtin')).toBe(0);
    expect(newest([null, { surum: 3 }, { surum: 5 }])?.surum).toBe(5);
    expect(newest([{ surum: Number.NaN }, null])).toBeNull();
  });
  it('inmiş yeni sürüme açılışta geçer; eski ve hatalı olana geçmez', async () => {
    up.list.mockResolvedValue({ bundles: [{ id: 'e', version: `2.0.${APP_BUILD}`, status: 'pending' }, { id: 'h', version: `2.0.${yeni + 1}`, status: 'error' }, { id: 'y', version: `2.0.${yeni}`, status: 'pending' }] });
    expect(await applyDownloaded()).toBe(true);
    expect(up.set).toHaveBeenCalledWith({ id: 'y' });
    up.list.mockResolvedValue({ bundles: [{ id: 'e', version: `2.0.${APP_BUILD}`, status: 'pending' }] });
    expect(await applyDownloaded()).toBe(false);
  });
  it('yeni sürümü dosya listesiyle indirir ve düğmeyle geçer', async () => {
    sunucu(yayin(yeni));
    await checkForUpdate();
    const o = up.download.mock.calls[0][0];
    expect(o.version).toBe(`2.0.${yeni}`);
    expect(o.manifest[1]).toMatchObject({ file_name: 'models/kael.glb', file_hash: 'bb' });
    expect(o.manifest[1].download_url).toMatch(/^https:.*\/yayin\/dosyalar\/models\/kael\.glb$/);
    expect(up.set).not.toHaveBeenCalled();
    click!();
    expect(up.set).toHaveBeenCalledWith({ id: 'yeni' });
  });
  it('aynı sürümde, internetsizken ve eski APK ile indirmez', async () => {
    for (const r of [yayin(APP_BUILD), null, yayin(yeni, 99)]) {
      sunucu(r);
      await checkForUpdate();
    }
    expect(up.download).not.toHaveBeenCalled();
  });
  it('kesilen indirmeyi yeniden dener, açılamayan sürümü denemez', async () => {
    sunucu(yayin(yeni));
    up.list.mockResolvedValue({ bundles: [{ id: 'k', version: `2.0.${yeni}`, status: 'error' }] });
    await checkForUpdate();
    expect(up.delete).toHaveBeenCalledWith({ id: 'k' });
    expect(up.download).toHaveBeenCalledTimes(1);
    store.set('kristal-vadisi-denenen-surum', `2.0.${yeni}`);
    await checkForUpdate();
    expect(up.download).toHaveBeenCalledTimes(1);
  });
});
