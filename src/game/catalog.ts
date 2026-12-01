import { CarBodyId, CarCatalogEntry, RimStyle, SpoilerStyle, VinylStyle } from './types';

export const CAR_CATALOG: CarCatalogEntry[] = [
  {
    id: 'relampago',
    name: 'Relámpago GT',
    category: 'Coupé Urbano',
    description: 'Equilibrio perfecto entre estabilidad y deslizamiento limpio para dominar cualquier esquina.',
    price: 0,
    defaultPaint: '#178C97',
    defaultVinylColor: '#F8FAFC',
    defaultNeon: '#22D3EE',
    width: 22,
    length: 40,
    mass: 1.25,
    baseStats: {
      maxSpeed: 285,
      accel: 2.3,
      yawRate: 3.15,
      slideGrip: 3.5,
      grip: 8.8,
      turboPower: 1.28,
      turboRate: 36,
      shields: 3,
    },
    rating: { speed: 7, drift: 7, accel: 7, control: 8 },
  },
  {
    id: 'sombra',
    name: 'Sombra Kei',
    category: 'Compacto Ágil',
    description: 'Chasis corto y nervioso que enlaza horquillas estrechas con cambios de peso instantáneos.',
    price: 180,
    defaultPaint: '#F59E0B',
    defaultVinylColor: '#0F172A',
    defaultNeon: '#F5B82E',
    width: 20,
    length: 35,
    mass: 1.0,
    baseStats: {
      maxSpeed: 272,
      accel: 2.75,
      yawRate: 3.55,
      slideGrip: 3.9,
      grip: 9.6,
      turboPower: 1.26,
      turboRate: 34,
      shields: 3,
    },
    rating: { speed: 6, drift: 8, accel: 9, control: 9 },
  },
  {
    id: 'vipera',
    name: 'Vipera V8',
    category: 'Muscle Nocturno',
    description: 'Motor V8 de par brutal y zaga pesada para derrapes largos cargados de humo.',
    price: 340,
    defaultPaint: '#E11D48',
    defaultVinylColor: '#F8FAFC',
    defaultNeon: '#FB7185',
    width: 24,
    length: 44,
    mass: 1.55,
    baseStats: {
      maxSpeed: 318,
      accel: 2.1,
      yawRate: 2.9,
      slideGrip: 2.9,
      grip: 8.1,
      turboPower: 1.33,
      turboRate: 38,
      shields: 4,
    },
    rating: { speed: 9, drift: 8, accel: 6, control: 6 },
  },
  {
    id: 'kitsune',
    name: 'Kitsune RS',
    category: 'Coupé JDM Drift',
    description: 'Preparado específicamente para ángulos extremos de deriva y multiplicadores épicos.',
    price: 520,
    defaultPaint: '#10B981',
    defaultVinylColor: '#0F172A',
    defaultNeon: '#34D399',
    width: 23,
    length: 41,
    mass: 1.22,
    baseStats: {
      maxSpeed: 304,
      accel: 2.55,
      yawRate: 3.45,
      slideGrip: 2.65,
      grip: 8.9,
      turboPower: 1.31,
      turboRate: 33,
      shields: 3,
    },
    rating: { speed: 8, drift: 10, accel: 8, control: 8 },
  },
  {
    id: 'titan',
    name: 'Titán Prototipo',
    category: 'Hiperdeportivo',
    description: 'Aerodinámica activa, aceleración eléctrica inmediata y turbo de competición nocturna.',
    price: 800,
    defaultPaint: '#E2E8F0',
    defaultVinylColor: '#06B6D4',
    defaultNeon: '#22D3EE',
    width: 24,
    length: 43,
    mass: 1.38,
    baseStats: {
      maxSpeed: 338,
      accel: 3.1,
      yawRate: 3.35,
      slideGrip: 3.15,
      grip: 9.4,
      turboPower: 1.36,
      turboRate: 30,
      shields: 4,
    },
    rating: { speed: 10, drift: 9, accel: 10, control: 9 },
  },
];

export const PAINT_SWATCHES: Array<{ name: string; color: string; price: number }> = [
  { name: 'Turquesa GT', color: '#178C97', price: 0 },
  { name: 'Azul Eléctrico', color: '#2563EB', price: 0 },
  { name: 'Ámbar Urbano', color: '#F59E0B', price: 0 },
  { name: 'Rojo Carmesí', color: '#E11D48', price: 60 },
  { name: 'Esmeralda', color: '#10B981', price: 60 },
  { name: 'Blanco Perla', color: '#E2E8F0', price: 75 },
  { name: 'Naranja Neón', color: '#F97316', price: 75 },
  { name: 'Grafito Oscuro', color: '#334155', price: 90 },
  { name: 'Turquesa Cian', color: '#06B6D4', price: 110 },
];

export const VINYL_OPTIONS: Array<{ id: VinylStyle; label: string; price: number }> = [
  { id: 'none', label: 'Limpio', price: 0 },
  { id: 'stripe', label: 'Franja Central', price: 50 },
  { id: 'twin', label: 'Doble Racing', price: 85 },
  { id: 'side', label: 'Lateral Urbano', price: 110 },
];

export const VINYL_COLORS: Array<{ name: string; color: string }> = [
  { name: 'Blanco', color: '#F8FAFC' },
  { name: 'Negro', color: '#0F172A' },
  { name: 'Dorado', color: '#F5B82E' },
  { name: 'Cian', color: '#22D3EE' },
  { name: 'Coral', color: '#FB7185' },
];

export const NEON_OPTIONS: Array<{ id: string; label: string; price: number }> = [
  { id: 'none', label: 'Apagado', price: 0 },
  { id: '#22D3EE', label: 'Cian', price: 70 },
  { id: '#F5B82E', label: 'Ámbar', price: 70 },
  { id: '#FB7185', label: 'Coral', price: 85 },
  { id: '#34D399', label: 'Menta', price: 85 },
  { id: '#FFFFFF', label: 'Xenón', price: 100 },
];

export const SPOILER_OPTIONS: Array<{ id: SpoilerStyle; label: string; price: number }> = [
  { id: 'stock', label: 'De Serie', price: 0 },
  { id: 'lip', label: 'Labio Sport', price: 75 },
  { id: 'gt', label: 'Alerón GT', price: 140 },
];

export const RIM_OPTIONS: Array<{ id: RimStyle; label: string; price: number }> = [
  { id: 'classic', label: 'Clásicas', price: 0 },
  { id: 'spokes', label: 'Multirradio', price: 65 },
  { id: 'turbo', label: 'Turbina Pro', price: 120 },
];

export const UPGRADE_TIERS: Array<{
  key: 'engine' | 'tires' | 'turbo' | 'chassis';
  label: string;
  effect: string;
  prices: [number, number, number];
}> = [
  {
    key: 'engine',
    label: 'Motor y Admisión',
    effect: '+Velocidad punta y aceleración',
    prices: [90, 170, 280],
  },
  {
    key: 'tires',
    label: 'Neumáticos Semi-Slick',
    effect: '+Ángulo y control de derrape',
    prices: [80, 160, 260],
  },
  {
    key: 'turbo',
    label: 'Kit Nitro Urbano',
    effect: '+Empuje y duración del turbo',
    prices: [85, 165, 270],
  },
  {
    key: 'chassis',
    label: 'Chasis Reforzado',
    effect: '+1 Escudo en Derrape y mejor recuperación',
    prices: [100, 190, 300],
  },
];

export function getCarEntry(id: CarBodyId): CarCatalogEntry {
  return CAR_CATALOG.find((c) => c.id === id) ?? CAR_CATALOG[0];
}
