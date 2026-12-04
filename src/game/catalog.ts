import {
  CarBodyId,
  CarCatalogEntry,
  DecalStyle,
  FrontAeroStyle,
  IntakeStyle,
  RimStyle,
  SpoilerStyle,
  VinylStyle,
  WidebodyStyle,
} from './types';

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
    id: 'neko',
    name: 'Neko Spider',
    category: 'Roadster Kei',
    description: 'Descapotable diminuto y ligerísimo: gira en una baldosa y perdona cualquier error.',
    price: 120,
    defaultPaint: '#F472B6',
    defaultVinylColor: '#F8FAFC',
    defaultNeon: '#F9A8D4',
    width: 20,
    length: 34,
    mass: 0.9,
    baseStats: {
      maxSpeed: 262,
      accel: 2.6,
      yawRate: 3.7,
      slideGrip: 3.8,
      grip: 9.8,
      turboPower: 1.24,
      turboRate: 32,
      shields: 2,
    },
    rating: { speed: 5, drift: 7, accel: 8, control: 10 },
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
    id: 'oni',
    name: 'Oni Sedán 86',
    category: 'Berlina Retro Drift',
    description: 'Berlina cuadrada de los 80 con propulsión trasera: derrapes largos, suaves y muy controlables.',
    price: 260,
    defaultPaint: '#334155',
    defaultVinylColor: '#F59E0B',
    defaultNeon: '#F5B82E',
    width: 21,
    length: 44,
    mass: 1.3,
    baseStats: {
      maxSpeed: 290,
      accel: 2.25,
      yawRate: 3.2,
      slideGrip: 2.8,
      grip: 8.5,
      turboPower: 1.29,
      turboRate: 35,
      shields: 3,
    },
    rating: { speed: 7, drift: 9, accel: 6, control: 7 },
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
    id: 'raijin',
    name: 'Raijin Rally',
    category: 'Hatchback de Rally',
    description: 'Tracción total y suspensión de rally: tracciona en cualquier curva y sale disparado de las horquillas.',
    price: 440,
    defaultPaint: '#2563EB',
    defaultVinylColor: '#F8FAFC',
    defaultNeon: '#60A5FA',
    width: 22,
    length: 37,
    mass: 1.2,
    baseStats: {
      maxSpeed: 300,
      accel: 2.85,
      yawRate: 3.4,
      slideGrip: 3.6,
      grip: 9.7,
      turboPower: 1.3,
      turboRate: 34,
      shields: 3,
    },
    rating: { speed: 8, drift: 7, accel: 9, control: 9 },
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
    id: 'kaiju',
    name: 'Kaiju Pickup',
    category: 'Pickup Widebody',
    description: 'Una bestia ancha y pesada: aguanta golpes de la policía y aparta el tráfico a empujones.',
    price: 640,
    defaultPaint: '#F97316',
    defaultVinylColor: '#0F172A',
    defaultNeon: '#FB923C',
    width: 25,
    length: 47,
    mass: 1.85,
    baseStats: {
      maxSpeed: 312,
      accel: 2.2,
      yawRate: 2.8,
      slideGrip: 3.0,
      grip: 8.3,
      turboPower: 1.34,
      turboRate: 38,
      shields: 5,
    },
    rating: { speed: 9, drift: 7, accel: 7, control: 6 },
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

export const WIDEBODY_OPTIONS: Array<{ id: WidebodyStyle; label: string; price: number }> = [
  { id: 'stock', label: 'De Serie', price: 0 },
  { id: 'street', label: 'Kit Street', price: 120 },
  { id: 'overfender', label: 'Over-Fender', price: 220 },
];

export const FRONT_AERO_OPTIONS: Array<{ id: FrontAeroStyle; label: string; price: number }> = [
  { id: 'stock', label: 'De Serie', price: 0 },
  { id: 'lip', label: 'Labio Carbono', price: 70 },
  { id: 'canards', label: 'Canards', price: 110 },
  { id: 'splitter', label: 'Splitter GT', price: 160 },
];

export const INTAKE_OPTIONS: Array<{ id: IntakeStyle; label: string; price: number }> = [
  { id: 'stock', label: 'De Serie', price: 0 },
  { id: 'scoop', label: 'Toma en Capó', price: 90 },
  { id: 'naca', label: 'Conductos NACA', price: 110 },
  { id: 'louvers', label: 'Rejillas Aleta', price: 130 },
];

export const DECAL_OPTIONS: Array<{ id: DecalStyle; label: string; jp: string; price: number }> = [
  { id: 'none', label: 'Sin pegatinas', jp: 'なし', price: 0 },
  { id: 'hinomaru', label: 'Hinomaru', jp: '日の丸', price: 60 },
  { id: 'wakaba', label: 'Wakaba', jp: '若葉', price: 60 },
  { id: 'banner', label: 'Parasol Drift', jp: 'ドリフト魂', price: 90 },
  { id: 'touge', label: 'Rey del Puerto', jp: '峠', price: 110 },
  { id: 'sakura', label: 'Sakura', jp: '桜', price: 130 },
  { id: 'katana', label: 'Katana', jp: '刀', price: 150 },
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
