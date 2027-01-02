/** A device in the place with the real page on it. The page is HTML behind the picture, and the glass is a hole through which one sees it */
import { Group, Mesh, MeshBasicMaterial, NoBlending, Object3D, PlaneGeometry } from 'three';
import { CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import type { Kind, Screen } from './screen';
import { box } from './shapes';

const hole = new MeshBasicMaterial({ color: 0, opacity: 0, blending: NoBlending });
/** How wide the glass is, in metres. Larger than in reality, so that one can read it. A phone stays small */
export const widths: Record<Kind, number> = { phone: 0.26, tablet: 1.17, desktop: 1.7 };

/** Its middle is the middle of the glass, which looks to +z */
export class Device extends Group {
  /** Where the hand goes to */
  readonly finger = new Object3D();
  readonly width: number; readonly height: number;
  constructor(private screen: Screen, width = widths[screen.kind]) {
    super();
    const scale = width / screen.width, page = new CSS3DObject(screen.inScene), edge = screen.kind === 'phone' ? 0.015 : 0.025;
    this.width = width; this.height = screen.height * scale;
    const glass = new Mesh(new PlaneGeometry(this.width, this.height), hole);
    page.scale.setScalar(scale); page.position.z = glass.position.z = edge - 0.003;
    this.add(box(this.width + edge * 2, this.height + edge * 2, edge * 2 - 0.01, '#20242c', [0, -this.height / 2 - edge, 0]), glass, page, this.finger);
  }
  /** Puts the finger on a field or a button, at its left end: so nobody hides the page */
  point(at: HTMLElement) {
    let left = 0, top = 0;
    for (let element: HTMLElement | null = at; element; element = element.offsetParent as HTMLElement | null) { left += element.offsetLeft; top += element.offsetTop; }
    const metres = this.width / this.screen.width, { width, height } = this.screen;
    this.finger.position.set(Math.min(left + at.offsetWidth * 0.2 + 12, width) * metres - this.width / 2, this.height / 2 - Math.min(top + at.offsetHeight * 0.6, height - 12) * metres, 0.05);
  }
}
