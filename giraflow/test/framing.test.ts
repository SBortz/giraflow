import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { frameBox } from '../src/client/lib/framing.js';

const angles = [[-0.24, 0.34, 1], [0, 0.12, 1], [-1, 0.42, 0.62], [1, 0.3, -0.2], [0.1, 3, 1], [0, -0.2, -1]];
const boxes = [[3, 10], [60, 12], [280, 14]];

it('everything is in the picture, and as large as possible, from every side', () => {
  for (const [x, y, z] of angles) {
    for (const [width, height] of boxes) {
      for (const aspect of [0.5, 1.7, 3]) {
        const box = new Box3(new Vector3(0, -height, -1), new Vector3(width, 4, 1));
        const { target, position } = frameBox(box, new Vector3(x, y, z), 32, aspect);
        const camera = new PerspectiveCamera(32, aspect, 0.1, 5000);
        camera.position.copy(position);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        const seen = new Box3().setFromPoints(
          [0, width].flatMap(a => [-height, 4].flatMap(b => [-1, 1].map(c => new Vector3(a, b, c).project(camera))))
        );
        const name = `${width} from ${[x, y, z]} at ${aspect}`;
        expect(Math.max(-seen.min.x, seen.max.x), name).toBeLessThan(0.95);
        expect(Math.max(-seen.min.y, seen.max.y), name).toBeLessThan(0.87);
        expect(Math.max(seen.max.x / 0.94, seen.max.y / 0.86), name).toBeGreaterThan(0.98);
      }
    }
  }
});
