import type { BuffSpec } from './types';

/** Bir birime uygulanmış etkin buff/debuff örneği. */
export class Buff {
  readonly spec: BuffSpec;
  remaining: number;
  stacks = 1;
  shield: number;
  tickTimer: number;
  sourceId: number;
  data: Record<string, number>;

  constructor(spec: BuffSpec, sourceId: number, duration: number) {
    this.spec = spec;
    this.remaining = duration;
    this.shield = spec.shield ?? 0;
    this.tickTimer = spec.tickInterval ?? 0;
    this.sourceId = sourceId;
    this.data = { ...(spec.data ?? {}) };
  }

  get id(): string {
    return this.spec.id;
  }

  get isCC(): boolean {
    const f = this.spec.flags;
    return !!(f && (f.stun || f.root || f.silence || f.knockup || f.disarm || (f.slow ?? 0) > 0));
  }
}
