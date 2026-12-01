import type { MazeCell } from '../types/game';
import { random } from '../utils/random';

export class MazeGenerator {
  public static generate(width: number, height: number): MazeCell[][] {
    const w = width % 2 === 0 ? width + 1 : width;
    const h = height % 2 === 0 ? height + 1 : height;
    const maze: MazeCell[][] = Array.from({ length: h }, () =>
      Array.from({ length: w }, () => ({ isWall: true, visited: false }))
    );

    const stack: { x: number; y: number }[] = [];
    const startX = 1;
    const startY = 1;

    maze[startY][startX] = { isWall: false, visited: true };
    stack.push({ x: startX, y: startY });

    while (stack.length > 0) {
      const current = stack.pop()!;
      const neighbors: { x: number; y: number; wallX: number; wallY: number }[] = [];
      const directions = [
        [0, -2],
        [2, 0],
        [0, 2],
        [-2, 0],
      ];

      for (const [dx, dy] of directions) {
        const nx = current.x + dx;
        const ny = current.y + dy;
        if (nx > 0 && nx < w - 1 && ny > 0 && ny < h - 1 && !maze[ny][nx].visited) {
          neighbors.push({
            x: nx,
            y: ny,
            wallX: current.x + dx / 2,
            wallY: current.y + dy / 2,
          });
        }
      }

      if (neighbors.length > 0) {
        stack.push(current);
        const chosen = neighbors[Math.floor(random() * neighbors.length)];
        maze[chosen.wallY][chosen.wallX].isWall = false;
        maze[chosen.y][chosen.x] = { isWall: false, visited: true };
        stack.push({ x: chosen.x, y: chosen.y });
      }
    }

    return maze;
  }
}
