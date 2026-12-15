import type { VectorizeOptions } from './vectorizer.js';

export interface PresetDefinition {
  id: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  featured?: boolean;
  options: Partial<VectorizeOptions>;
}

export const CONVERSION_PRESETS: PresetDefinition[] = [
  {
    id: 'photo-99',
    name: 'Foto 99% (Persis Asli)',
    nameEn: 'Photo 99% (True Match)',
    description:
      '96 warna + Ward-RAG anti-bolong + True-Color per bentuk, trace 640px, maks 2000 layer — nyaris 99% identik foto asli.',
    descriptionEn:
      '96 colors + water-tight Ward-RAG + per-shape True-Color, 640px trace, max 2000 layers — 99% photorealistic match.',
    featured: true,
    options: {
      colors: 96,
      traceResolution: 640,
      maxLayers: 2000,
      minArea: 2,
      simplification: 0.35,
      curveMode: 'bezier',
      denoisePasses: 0,
      exactRegionColor: true,
      baseBackdrop: true,
    },
  },
  {
    id: 'anime-cel',
    name: 'Anime Detail (Default)',
    nameEn: 'Detailed Anime (Default)',
    description:
      '48 warna + Ward-RAG tanpa bolong, trace 520px, maks 900 layer — mata, rambut & shading utuh.',
    descriptionEn:
      '48 colors + hole-free Ward-RAG, 520px trace, max 900 layers — crisp eyes, hair & shading.',
    options: {
      colors: 48,
      traceResolution: 520,
      maxLayers: 900,
      minArea: 3,
      simplification: 0.45,
      curveMode: 'bezier',
      denoisePasses: 0,
      exactRegionColor: true,
      baseBackdrop: true,
    },
  },
  {
    id: 'high-accuracy',
    name: 'Ringan AM (320 Layer)',
    nameEn: 'Light AM (320 Layers)',
    description:
      '32 warna, 320 layer padat tanpa bolong — tetap utuh & sangat ringan di Alight Motion HP.',
    descriptionEn:
      '32 colors, 320 water-tight layers — complete artwork and super smooth on mobile Alight Motion.',
    options: {
      colors: 32,
      traceResolution: 440,
      maxLayers: 320,
      minArea: 6,
      simplification: 0.65,
      curveMode: 'bezier',
      denoisePasses: 0,
      exactRegionColor: true,
      baseBackdrop: true,
    },
  },
  {
    id: 'logo-crisp',
    name: 'Logo & Garis Lurus',
    nameEn: 'Sharp Logo & Lines',
    description: '8 warna, poligon lurus murni (M/L/Z) seperti bentuk native AM.',
    descriptionEn: '8 colors, razor-straight polygons (M/L/Z) matching native AM shapes.',
    options: {
      colors: 8,
      traceResolution: 460,
      maxLayers: 160,
      minArea: 8,
      simplification: 1.0,
      curveMode: 'polygon',
      denoisePasses: 1,
      exactRegionColor: false,
      baseBackdrop: false,
    },
  },
];
