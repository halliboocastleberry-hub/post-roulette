import type { OverlayLayer } from '../models';

export const theme = {
  bg: '#090b0c', panel: '#16191c', elevated: '#22272b', line: '#30373b',
  text: '#f6f7f3', muted: '#a7b0b1', lime: '#c5ff63', lilac: '#c3afff', coral: '#ff907c',
};

export function fontName(layer: Pick<OverlayLayer, 'font' | 'weight' | 'italic'>): string {
  if (layer.font === 'editorial') {
    if (layer.italic) return layer.weight === 'bold' ? 'PlayfairDisplay_700Bold_Italic' : 'PlayfairDisplay_400Regular_Italic';
    return layer.weight === 'bold' ? 'PlayfairDisplay_700Bold' : 'PlayfairDisplay_400Regular';
  }
  if (layer.font === 'script') return layer.weight === 'bold' ? 'DancingScript_700Bold' : 'DancingScript_400Regular';
  if (layer.font === 'mono') {
    if (layer.italic) return layer.weight === 'bold' ? 'SpaceMono_700Bold_Italic' : 'SpaceMono_400Regular_Italic';
    return layer.weight === 'bold' ? 'SpaceMono_700Bold' : 'SpaceMono_400Regular';
  }
  const prefix = layer.weight === 'light' ? 'Inter_300Light' : layer.weight === 'bold' ? 'Inter_700Bold' : 'Inter_400Regular';
  return layer.italic ? `${prefix}_Italic` : prefix;
}
