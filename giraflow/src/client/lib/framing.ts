import { Box3, MathUtils, PerspectiveCamera, Vector3 } from 'three';

/** A part of the picture, from -1 (left, bottom) to 1 (right, top) */
export interface Area {
  x: [number, number];
  y: [number, number];
}

const ALMOST_ALL: Area = { x: [-0.94, 0.94], y: [-0.86, 0.86] };

/**
 * Where to stand to see a box, as near as possible, with the same space left and right, and above and below.
 * @param angle From the box to the camera
 */
export function frameBox(box: Box3, angle: Vector3, fov: number, aspect: number, area = ALMOST_ALL) {
  const { min, max } = box;
  const corners = [min.x, max.x].flatMap(x => [min.y, max.y].flatMap(y => [min.z, max.z].map(z => new Vector3(x, y, z))));
  const direction = angle.clone().normalize();
  const slope = Math.tan(MathUtils.degToRad(fov / 2));
  const target = box.getCenter(new Vector3());
  const camera = new PerspectiveCamera();
  camera.position.copy(direction);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);

  // Seen from the target: to the right, up, and towards the camera
  const seen = corners.map(corner => {
    const offset = corner.sub(target);
    return { x: offset.dot(right), y: offset.dot(up), near: offset.dot(direction) };
  });
  const measure = (axis: 'x' | 'y', tangent: number) => {
    const [low, high] = area[axis].map(edge => edge * tangent);
    // A corner is inside if low * (distance - near) <= position - middle <= high * (distance - near). So the middle is
    // between two lines, which meet at the shortest distance
    const above = Math.max(...seen.map(s => s[axis] + high * s.near));
    const below = Math.min(...seen.map(s => s[axis] + low * s.near));
    return {
      distance: (above - below) / (high - low),
      middleAt: (distance: number) => (above - high * distance + below - low * distance) / 2,
    };
  };
  const across = measure('x', slope * aspect);
  const upwards = measure('y', slope);
  const distance = Math.max(across.distance, upwards.distance);
  target.addScaledVector(right, across.middleAt(distance)).addScaledVector(up, upwards.middleAt(distance));
  return { target, distance, position: target.clone().addScaledVector(direction, distance) };
}
