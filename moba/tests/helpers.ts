import { World, type MatchConfig, type PlayerSlot } from '../src/sim/World';
import type { Position, SummonerId } from '../src/sim/types';

export const POSITIONS: Position[] = ['top', 'jungle', 'mid', 'bot', 'support'];

export function defaultSlots(blue: string[], red: string[]): PlayerSlot[] {
  const mk = (ids: string[], team: 0 | 1): PlayerSlot[] =>
    ids.map((id, i) => ({
      championId: id,
      team,
      position: POSITIONS[i],
      summoners: ['flash', POSITIONS[i] === 'jungle' ? 'smite' : POSITIONS[i] === 'support' ? 'heal' : 'ignite'] as [SummonerId, SummonerId],
    }));
  return [...mk(blue, 0), ...mk(red, 1)];
}

export function makeWorld(seed = 1, difficulty: MatchConfig['difficulty'] = 'normal'): World {
  return new World({
    seed,
    difficulty,
    slots: defaultSlots(['brakk', 'kael', 'taryn', 'lyra', 'selin'], ['oren', 'vera', 'nyx', 'doruk', 'korhan']),
  });
}
