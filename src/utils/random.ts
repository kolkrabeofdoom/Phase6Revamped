export const random = (): number => Math.random();

export const randomInt = (max: number): number => Math.floor(Math.random() * max);

export const randomRange = (min: number, max: number): number => Math.floor(Math.random() * (max - min)) + min;

export const shuffle = <T>(array: T[]): T[] => {
  const next = [...array];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
};
