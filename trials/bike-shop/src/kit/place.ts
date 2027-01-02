/** What a place can say about itself. What it leaves out, the kit makes: a plain room, and a desk for everybody */
import type { Scene } from 'three';
import type { Actor } from './actors';
import type { Data } from './model';
import type { Look, Spot } from './person';
import type { Point } from './shapes';

export interface ActorOptions {
  look?: Partial<Look>;
  /** Without a person: a server, a machine. Otherwise the kit guesses it from the role and the name */
  isSystem?: boolean;
  /** Where they are when they have nothing to do. They look towards `facing`, 0 is to the front */
  home?: Spot; facing?: number;
  /** The middle of their screen, where it looks to, and where they stand or sit to use it. Width in metres */
  screen?: { at: Point; facing?: number; from: Spot; width?: number };
  /** They come in from there when it is their turn for the first time */
  comesFrom?: Spot[];
  /** They sit at `screen.from` while they use their screen, and get up towards this spot */
  sitsNextTo?: Spot;
  /** What their hands do before they press the button for this command. `me` is the actor */
  work?: Record<string, (me: Actor, data: Data) => Promise<void>>;
  /** What they wait for, in a few words: "Waits for patties" */
  waits?: (see: Data) => string;
}

export interface PlaceOptions {
  /** In metres. The back wall is at z = -3.4, the front is open */
  width?: number; depth?: number;
  colors?: { ground?: string; floor?: string; wall?: string; trim?: string; desk?: string };
  /** Furniture, signs, plants. Called once, before anybody is there */
  furnish?: (scene: Scene) => void;
  /** By the names of the model */
  actors?: Record<string, ActorOptions>;
  /** What can be seen when something has happened: things that appear, or go on to the next one. By the names of the events.
   *  Let somebody do it with `actors.Grill.do(async me => { … })`. The story goes on meanwhile */
  happens?: Record<string, (data: Data, actors: Record<string, Actor>) => void>;
}
export const definePlace = (options: PlaceOptions) => options;
