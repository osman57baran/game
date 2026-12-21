import './ui/style.css';
import { generatePortraits } from './render/portraits';
import { Menus } from './ui/menus';
import { Game } from './game/Game';
import { loadSettings } from './settings';
import { sfx } from './audio/Sfx';

const app = document.getElementById('app')!;
const gameRoot = document.getElementById('game')!;
const settings = loadSettings();
sfx.setVolume(settings.volume);
sfx.setMusicVolume(settings.music);

let game: Game | null = null;

function start(): void {
  generatePortraits();
  app.innerHTML = '';
  const menus = new Menus(app, settings, {
    onStart: (config) => {
      menus.hide();
      game = new Game(gameRoot, config, settings, {
        onExit: () => {
          game = null;
          menus.show();
        },
      });
      (window as unknown as { __game?: Game | null }).__game = game;
    },
  });
  menus.show();
}

// Portre üretimi birkaç kare sürebilir: önce yükleme yazısını göster.
requestAnimationFrame(() => setTimeout(start, 30));

window.addEventListener('beforeunload', () => game?.dispose());
