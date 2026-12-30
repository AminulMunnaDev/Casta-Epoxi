import {
  EdgeStyle,
  LegStyle,
  RiverStyle,
  RoomPreset,
  SurfaceFinish,
  TableShape,
  WoodSpecies,
} from '../types/table';

export type StepId = 'shape' | 'wood' | 'epoxy' | 'legs' | 'room' | 'summary';

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export interface StepDefinition {
  id: StepId;
  label: string;
  camera: CameraPreset;
}

export const STEPS: StepDefinition[] = [
  {
    id: 'shape',
    label: 'Size & shape',
    camera: {
      position: [0.02, 2.95, 0.52],
      target: [0, 0.68, 0],
    },
  },
  {
    id: 'wood',
    label: 'Wood',
    camera: {
      position: [1.02, 1.08, 0.96],
      target: [0.22, 0.72, 0.16],
    },
  },
  {
    id: 'epoxy',
    label: 'Epoxy',
    camera: {
      position: [0.16, 1.24, 0.76],
      target: [0, 0.72, 0],
    },
  },
  {
    id: 'legs',
    label: 'Legs',
    camera: {
      position: [1.56, 0.34, 1.52],
      target: [0, 0.34, 0],
    },
  },
  {
    id: 'room',
    label: 'Room',
    camera: {
      position: [2.05, 1.32, 2.35],
      target: [0, 0.42, 0],
    },
  },
  {
    id: 'summary',
    label: 'Summary',
    camera: {
      position: [1.85, 1.48, 2.15],
      target: [0, 0.44, 0],
    },
  },
];

export const SHAPE_OPTIONS: { id: TableShape; sub: string }[] = [
  { id: 'Rectangle', sub: 'Architectural straight ends' },
  { id: 'Rounded', sub: 'Softened radius corners' },
  { id: 'Oval', sub: 'Continuous elliptical slab' },
  { id: 'Round', sub: 'Circular centerpiece' },
];

export interface WoodOption {
  id: WoodSpecies;
  origin: string;
  swatchPrimary: string;
  swatchSecondary: string;
  thumb?: string;
}

export const WOOD_OPTIONS: WoodOption[] = [
  {
    id: 'Walnut',
    origin: 'American Black Walnut',
    swatchPrimary: '#6b4427',
    swatchSecondary: '#2e1b0e',
    thumb: '/textures/wood/walnut/diff.jpg',
  },
  {
    id: 'Oak',
    origin: 'European White Oak',
    swatchPrimary: '#b98f58',
    swatchSecondary: '#7c5a30',
    thumb: '/textures/wood/oak/diff.jpg',
  },
  {
    id: 'Olive',
    origin: 'Mediterranean Olive',
    swatchPrimary: '#a8834c',
    swatchSecondary: '#4a3018',
    thumb: '/textures/wood/olive/diff.jpg',
  },
  {
    id: 'Teak',
    origin: 'Burmese Golden Teak',
    swatchPrimary: '#9a6533',
    swatchSecondary: '#5a3414',
    thumb: '/textures/wood/teak/diff.jpg',
  },
  {
    id: 'Maple',
    origin: 'Hard Sugar Maple',
    swatchPrimary: '#dcc093',
    swatchSecondary: '#b08e5c',
    thumb: '/textures/wood/maple/diff.jpg',
  },
  {
    id: 'Mahogany',
    origin: 'Sapele Ribbon Mahogany',
    swatchPrimary: '#83362a',
    swatchSecondary: '#421710',
    thumb: '/textures/wood/mahogany/diff.jpg',
  },
  {
    id: 'Ebony',
    origin: 'Flamed Charcoal Ebony',
    swatchPrimary: '#35281f',
    swatchSecondary: '#100b08',
    thumb: '/textures/wood/ebony/diff.jpg',
  },
];

export const FINISH_OPTIONS: SurfaceFinish[] = ['Matte', 'Satin', 'Gloss'];
export const EDGE_OPTIONS: EdgeStyle[] = ['Live edge', 'Straight', 'Bevelled'];

export const RIVER_OPTIONS: { id: RiverStyle; sub: string }[] = [
  { id: 'Wavy river', sub: 'Organic live-edge pour' },
  { id: 'Straight river', sub: 'Clean architectural channel' },
  { id: 'Two rivers', sub: 'Dual parallel channels' },
  { id: 'Epoxy edges', sub: 'Outer resin borders' },
  { id: 'Full epoxy', sub: 'Full cast resin top' },
  { id: 'No epoxy', sub: 'Solid hardwood slab' },
];

export const RESIN_SWATCHES: { hex: string; name: string }[] = [
  { hex: '#007f8c', name: 'Deep Teal' },
  { hex: '#0b3d91', name: 'Cobalt' },
  { hex: '#111316', name: 'Obsidian' },
  { hex: '#e9edf0', name: 'Glacier' },
  { hex: '#0f6b45', name: 'Emerald' },
  { hex: '#8d1b2d', name: 'Bordeaux' },
  { hex: '#c99a2e', name: 'Amber' },
  { hex: '#6a3d9a', name: 'Amethyst' },
];

export const LEG_OPTIONS: { id: LegStyle; sub: string }[] = [
  { id: 'U frame', sub: 'Welded box steel' },
  { id: 'X frame', sub: 'Crossed architectural' },
  { id: 'A frame', sub: 'Tapered trestle' },
  { id: 'Four posts', sub: 'Minimal vertical columns' },
  { id: 'Angled pins', sub: 'Splayed round steel' },
  { id: 'Pedestal', sub: 'Sculpted center column' },
];

export const LEG_SWATCHES: { hex: string; name: string }[] = [
  { hex: '#1b1b1d', name: 'Matte Black' },
  { hex: '#f2f2f0', name: 'Chalk White' },
  { hex: '#b08d57', name: 'Brushed Brass' },
  { hex: '#8a8f94', name: 'Raw Steel' },
  { hex: '#5a3a22', name: 'Bronze' },
];

export const ROOM_OPTIONS: { id: RoomPreset; sub: string; bg: string; accent: string }[] = [
  { id: 'Studio', sub: 'Dark cyclorama', bg: '#141518', accent: '#0b0c0e' },
  { id: 'White', sub: 'Bright gallery', bg: '#f4f4f2', accent: '#dfdfd9' },
  { id: 'Dark', sub: 'Midnight loft', bg: '#101618', accent: '#070a0b' },
  { id: 'Warm', sub: 'Sandstone plaster', bg: '#d9c7ae', accent: '#b79f7d' },
];
