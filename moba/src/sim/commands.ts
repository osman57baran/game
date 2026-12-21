import type { World } from './World';
import type { Champion } from './Champion';
import type { Vec2 } from '../core/math';
import type { CastInput } from './types';
import { castAbility, startRecall, useSummoner, placeWard, buyItem, sellItem } from './championSystem';
import { BotBrain } from './ai/BotBrain';

/**
 * Oyuncu komutları: düz veri (JSON ile ağdan gönderilebilir). Tek oyunculu modda anında,
 * çevrimiçi modda tüm cihazlarda aynı tikte uygulanır.
 */
export type Command =
  | { t: 'move'; p: Vec2 }
  | { t: 'attack'; id: number }
  | { t: 'amove'; p: Vec2 }
  | { t: 'stop' }
  | { t: 'cast'; slot: number; input: CastInput }
  | { t: 'sum'; idx: 0 | 1; p?: Vec2; id?: number }
  | { t: 'ward'; p: Vec2 }
  | { t: 'recall' }
  | { t: 'lvl'; slot: number }
  | { t: 'buy'; item: string }
  | { t: 'sell'; slot: number }
  /** Oyuncu bağlantısını kaybetti: şampiyonu bot devralır. */
  | { t: 'bot' };

/** Komutu uygula; sonuç kodu geri bildirim (hata mesajı) için döner. */
export function applyCommand(w: World, c: Champion, cmd: Command): string {
  if (cmd.t === 'bot') {
    if (!c.isBot) {
      c.isPlayer = false;
      c.isBot = true;
      w.brains.push(new BotBrain(w, c));
    }
    return 'ok';
  }
  if (cmd.t === 'lvl') return c.rankUp(cmd.slot) ? 'ok' : 'no';
  if (cmd.t === 'buy') return buyItem(w, c, cmd.item);
  if (cmd.t === 'sell') return sellItem(w, c, cmd.slot) ? 'ok' : 'range';
  if (!c.alive || w.winner !== null) return 'dead';
  switch (cmd.t) {
    case 'move':
      c.recallTimer = 0;
      c.order = { type: 'move', dest: { ...cmd.p } };
      c.pathTarget = null;
      return 'ok';
    case 'attack':
      c.recallTimer = 0;
      c.order = { type: 'attack', targetId: cmd.id };
      return 'ok';
    case 'amove':
      c.recallTimer = 0;
      c.order = { type: 'attackMove', dest: { ...cmd.p } };
      return 'ok';
    case 'stop':
      c.order = { type: 'idle' };
      c.stopMoving();
      return 'ok';
    case 'cast':
      return castAbility(w, c, cmd.slot, cmd.input);
    case 'sum':
      return useSummoner(w, c, cmd.idx, cmd.p, cmd.id) ? 'ok' : c.summonerCd[cmd.idx] > 0 ? 'cooldown' : 'target';
    case 'ward':
      return placeWard(w, c, cmd.p) ? 'ok' : 'charges';
    case 'recall':
      startRecall(w, c);
      return 'ok';
  }
}
