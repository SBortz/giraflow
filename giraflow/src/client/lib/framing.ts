import { Box3, MathUtils, PerspectiveCamera, Vector3 } from 'three';

/** How much of the picture is used, across and up. Some space stays free around */
const USED = { x: 0.94, y: 0.86 };

/**
 * Where to stand to see a box, as near as possible, with the same space left and right, and above and below.
 * @param angle From the box to the camera
 */
export function frameBox(box: Box3, angle: Vector3, fov: number, aspect: number) {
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
  const fit = (axis: 'x' | 'y', tangent: number) => {
    // A corner is inside if |position - middle| <= tangent * (distance - near), which are two straight lines
    const high = Math.max(...seen.map(s => s[axis] + tangent * s.near));
    const low = Math.min(...seen.map(s => s[axis] - tangent * s.near));
    return { middle: (high + low) / 2, distance: (high - low) / 2 / tangent };
  };
  const across = fit('x', slope * aspect * USED.x);
  const upwards = fit('y', slope * USED.y);
  target.addScaledVector(right, across.middle).addScaledVector(up, upwards.middle);
  const distance = Math.max(across.distance, upwards.distance);
  return { target, distance, position: target.clone().addScaledVector(direction, distance) };
}
