/** Something that lives for a while. Ages below zero have not started yet. */
export interface Mortal {
  age: number;
  life: number;
}

/** A capped bag of reused objects, so a busy turn leaves nothing for the collector. When full, the oldest slots are taken over. */
export class Pool<T extends Mortal> {
  private readonly slots: T[] = [];
  private live = 0;
  private stolen = 0;

  constructor(
    private readonly cap: number,
    private readonly blank: () => T,
  ) {}

  get size(): number {
    return this.live;
  }

  /** A slot to fill in. It still holds whatever was there before, apart from its age. */
  take(life: number, delay = 0): T {
    let slot: T;
    if (this.live < this.cap) {
      slot = this.slots[this.live] ??= this.blank();
      this.live++;
    } else {
      slot = this.slots[this.stolen];
      this.stolen = (this.stolen + 1) % this.cap;
    }
    slot.age = -delay;
    slot.life = life;
    return slot;
  }

  each(visit: (item: T) => void): void {
    for (let i = 0; i < this.live; i++) visit(this.slots[i]);
  }

  /** Ages everything, moves what has started, and lets go of what is over. */
  update(dt: number, move?: (item: T) => void): void {
    for (let i = 0; i < this.live; ) {
      const item = this.slots[i];
      item.age += dt;
      if (item.age >= 0) move?.(item);
      if (item.age < item.life) {
        i++;
        continue;
      }
      this.live--;
      this.slots[i] = this.slots[this.live];
      this.slots[this.live] = item;
    }
  }

  clear(): void {
    this.live = 0;
  }
}
