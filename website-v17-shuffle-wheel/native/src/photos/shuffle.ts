// A shuffled bag visits every allowed photo once before starting another cycle.
// The previous photo cannot be the first photo in the next cycle when alternatives exist.
export function shuffledIds(ids: string[], previous?: string, random = Math.random): string[] {
  const bag = [...new Set(ids)];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  if (bag.length > 1 && bag[bag.length - 1] === previous) {
    [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
  }
  return bag;
}

export class PhotoBag {
  private bag: string[] = [];
  private signature = '';
  private previous?: string;
  next(ids: string[], random = Math.random): string | undefined {
    const unique = [...new Set(ids)];
    const signature = JSON.stringify(unique.slice().sort());
    if (signature !== this.signature || !this.bag.length) {
      this.bag = shuffledIds(unique, this.previous, random);
      this.signature = signature;
    }
    this.previous = this.bag.pop();
    return this.previous;
  }
  reset() { this.bag = []; this.signature = ''; this.previous = undefined; }
}
