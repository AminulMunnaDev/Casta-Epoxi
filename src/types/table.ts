export type TableShape = 'Rectangle' | 'Rounded' | 'Oval' | 'Round';
export type WoodSpecies = 'Walnut' | 'Oak' | 'Olive' | 'Teak' | 'Maple' | 'Mahogany' | 'Ebony';
export type SurfaceFinish = 'Matte' | 'Satin' | 'Gloss';
export type EdgeStyle = 'Live edge' | 'Straight' | 'Bevelled';
export type RiverStyle =
  | 'Wavy river'
  | 'Straight river'
  | 'Two rivers'
  | 'Epoxy edges'
  | 'Full epoxy'
  | 'No epoxy';
export type LegStyle =
  | 'U frame'
  | 'X frame'
  | 'A frame'
  | 'Four posts'
  | 'Angled pins'
  | 'Pedestal';
export type RoomPreset = 'Studio' | 'White' | 'Dark' | 'Warm';

export interface TableConfig {
  shape: TableShape;
  length: number; // cm
  width: number; // cm
  thick: number; // cm
  height: number; // cm
  wood: WoodSpecies;
  finish: SurfaceFinish;
  edge: EdgeStyle;
  river: RiverStyle;
  rw: number; // %
  color: string;
  clear: number; // 25..100 %
  swirl: number; // 0..100 %
  legs: LegStyle;
  legColor: string;
  legSize: number; // cm
  inset: number; // cm
  room: RoomPreset;
}

export const DEFAULT_CONFIG: TableConfig = {
  shape: 'Rectangle',
  length: 200,
  width: 95,
  thick: 5,
  height: 75,
  wood: 'Walnut',
  finish: 'Satin',
  edge: 'Live edge',
  river: 'Wavy river',
  rw: 22,
  color: '#007f8c',
  clear: 80,
  swirl: 45,
  legs: 'U frame',
  legColor: '#1b1b1d',
  legSize: 7,
  inset: 25,
  room: 'Studio',
};
