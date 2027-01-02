/** A device in the scene with the real page on it. The page is HTML behind the picture, and the glass is a hole through which one sees it */
import { Group, Mesh, MeshBasicMaterial, NoBlending, Object3D, PlaneGeometry } from 'three';
import { CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import type { Screen } from './app';
import { box } from './shapes';

const hole = new MeshBasicMaterial({ color: 0, opacity: 0, blending: NoBlending });
/** Width and height of the page in pixels, and how many of them make a metre. Much larger than in reality, so that one can read them */
const sizes = { phone: [200, 312, 350], monitor: [240, 322, 205] };

/** Its middle is the middle of the glass, which looks to +z */
export class Device extends Group {
  /** Where the hand goes to */
  readonly finger = new Object3D();
  readonly width: number;
  readonly height: number;
  private pixels: number;
  constructor(screen: Screen) {
    super();
    const [w, h, pixels] = sizes[screen.kind], page = new CSS3DObject(screen.inScene), glass = new Mesh(new PlaneGeometry(w / pixels, h / pixels), hole);
    [this.width, this.height, this.pixels] = [w / pixels, h / pixels, pixels];
    Object.assign(screen.inScene.style, { width: `${w}px`, height: `${h}px` });
    page.scale.setScalar(1 / pixels); page.position.z = glass.position.z = 0.022;
    this.add(box(this.width + 0.05, this.height + 0.05, 0.04, '#20242c', [0, -this.height / 2 - 0.025, 0]), glass, page, this.finger);
  }
  /** Puts the finger on a field or a button, at its left end: there they stand, and so nobody hides the page */
  point(at: HTMLElement) {
    const y = Math.min(at.offsetTop + at.offsetHeight * 0.6, this.height * this.pixels - 12);
    this.finger.position.set((at.offsetLeft + 16) / this.pixels - this.width / 2, this.height / 2 - y / this.pixels, 0.07);
  }
}
