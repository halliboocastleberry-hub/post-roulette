export type Moment = {
  id: string;
  uri: string;
  width: number;
  height: number;
  importedAt: string;
};

export type Look = 'main-character' | 'soft-sunday' | 'the-cover' | 'golden-hour' | 'something-coming' | 'after-hours' | 'life-in-frames' | 'the-details';
export type OverlayLayer = {
  id: string; text: string; x: number; y: number; size: number;
  color: string; font: 'modern' | 'editorial' | 'mono' | 'script';
  weight: 'light' | 'regular' | 'bold'; italic: boolean;
  spacing: number; lineHeight: number; rotation: number; opacity: number;
  effect: 'plain' | 'shadow' | 'outline' | 'glow' | 'highlight';
};
export type PostDraft = {
  id: string;
  moment: Moment;
  caption: string;
  look: Look;
  ratio: 'portrait' | 'square' | 'story';
  layers: OverlayLayer[];
  zoom: number;
  panX: number;
  panY: number;
  photoMotion: 'still' | 'slow-zoom' | 'pan';
  textMotion: 'still' | 'float' | 'reveal' | 'pop';
  photoEffect: 'none' | 'warm' | 'cool' | 'light-leak' | 'vignette' | 'lightning' | 'film' | 'sparkles';
  moments?: Moment[];
  duration?: number;
  transition?: 'fade' | 'wipe' | 'slide' | 'cut';
  effectStart?: number;
  effectEnd?: number;
  createdAt: string;
  updatedAt: string;
};

export const looks: { id: Look; name: string; accent: string; text: string }[] = [
  { id: 'main-character', name: 'Main Character', accent: '#c5ff63', text: 'Main character energy.' },
  { id: 'soft-sunday', name: 'Soft Sunday', accent: '#f1d9cb', text: 'A little more of this.' },
  { id: 'the-cover', name: 'The Cover', accent: '#ddd2fc', text: 'This is your moment.' },
  { id: 'golden-hour', name: 'Golden Hour', accent: '#f0b66c', text: 'Good things take their time.' },
  { id: 'something-coming', name: 'Something Coming', accent: '#ff907c', text: 'Watch this space.' },
  { id: 'after-hours', name: 'After Hours', accent: '#77dbdf', text: 'AFTER\nHOURS.' },
  { id: 'life-in-frames', name: 'Life in Frames', accent: '#ff916c', text: 'LIFE\nLATELY.' },
  { id: 'the-details', name: 'The Details', accent: '#f0e4cb', text: 'IT’S IN\nTHE DETAILS.' },
];

export function newDraft(moment: Moment): PostDraft {
  const now = new Date().toISOString();
  return { id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, moment,
    caption: '', look: 'main-character', ratio: 'portrait', zoom: 1, panX: 0, panY: 0, photoMotion: 'still', textMotion: 'still', photoEffect: 'none',
    layers: [newLayer('Main character energy.', 'title')],
    createdAt: now, updatedAt: now };
}

export function newLayer(text: string, id = `layer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`): OverlayLayer {
  return { id, text, x: 0.5, y: 0.73, size: 36, color: '#ffffff', font: 'modern',
    weight: 'bold', italic: false, spacing: 0, lineHeight: 1.1, rotation: 0, opacity: 1, effect: 'shadow' };
}
