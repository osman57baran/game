import './ui/style.css';
import { loadAssets } from './render/assets';
import { applyDownloaded, checkForUpdate, confirmReady } from './update';
import { Menus } from './ui/menus';
import { Game, type GameOptions } from './game/Game';
import type { MatchConfig } from './sim/World';
import { loadSettings } from './settings';
import { sfx } from './audio/Sfx';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

const app = document.getElementById('app')!;
const gameRoot = document.getElementById('game')!;
const settings = loadSettings();
sfx.setVolume(settings.volume);
sfx.setMusicVolume(settings.music);

let game: Game | null = null;
let menus: Menus | null = null;

async function start(): Promise<void> {
  if (await applyDownloaded()) return;
  const bar = app.querySelector<HTMLElement>('.boot-bar i');
  const text = app.querySelector<HTMLElement>('.boot small');
  try {
    await loadAssets((d, t) => {
      if (bar) bar.style.width = `${Math.round((d / t) * 100)}%`;
    });
  } catch (e) {
    console.error(e);
    if (text) text.innerHTML = 'Oyun dosyaları yüklenemedi. <button onclick="location.reload()">Yeniden dene</button>';
    return;
  }
  app.innerHTML = '';
  const m = new Menus(app, settings, {
    onStart: (config) => launch(config),
    onStartOnline: (config, slot, net) => launch(config, { net, localSlot: slot }),
  });
  menus = m;
  m.show();
  void confirmReady().then(checkForUpdate);

  function launch(config: MatchConfig, opts: GameOptions = {}): void {
    m.hide();
    document.body.classList.add('in-game');
    game = new Game(gameRoot, config, settings, {
      onExit: (r) => {
        game = null;
        document.body.classList.remove('in-game');
        if (r.reason) {
          m.online();
          showNotice(r.reason);
        } else m.show();
      },
    }, opts);
    (window as unknown as { __game?: Game | null }).__game = game;
  }
}

function showNotice(text: string): void {
  const d = document.createElement('div');
  d.className = 'modal';
  d.innerHTML = `<div class="modal-box" style="width:min(420px,92vw);text-align:center"><h2>Bağlantı</h2><p></p><button class="primary" data-close>Tamam</button></div>`;
  d.querySelector('p')!.textContent = text;
  d.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).dataset.close !== undefined || e.target === d) d.remove();
  });
  document.body.appendChild(d);
}

void start();

window.addEventListener('beforeunload', () => game?.dispose());

// Uygulama arka plana geçince oyunu duraklat ve sesi kapat.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    sfx.suspend();
    if (game && !game.paused) game.hud.toggleMenu(true);
  } else sfx.unlock();
});

// Android geri tuşu: açık pencereyi kapat → oyunda menüyü aç/kapat → menüde ana ekrana dön → çıkış.
if (Capacitor.isNativePlatform()) {
  void App.addListener('backButton', () => {
    const modal = document.querySelector('.modal');
    if (modal) {
      modal.remove();
      return;
    }
    if (game) {
      game.hud.toggleMenu();
      return;
    }
    if (menus && !document.querySelector('.main-menu')) {
      menus.mainMenu();
      return;
    }
    void App.exitApp();
  });
}
