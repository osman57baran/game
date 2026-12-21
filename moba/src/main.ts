import './ui/style.css';
import { generatePortraits } from './render/portraits';
import { Menus } from './ui/menus';
import { Game } from './game/Game';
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

function start(): void {
  generatePortraits();
  app.innerHTML = '';
  const m = new Menus(app, settings, {
    onStart: (config) => {
      m.hide();
      game = new Game(gameRoot, config, settings, {
        onExit: () => {
          game = null;
          m.show();
        },
      });
      (window as unknown as { __game?: Game | null }).__game = game;
    },
  });
  menus = m;
  m.show();
}

// Portre üretimi birkaç kare sürebilir: önce yükleme yazısını göster.
requestAnimationFrame(() => setTimeout(start, 30));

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
