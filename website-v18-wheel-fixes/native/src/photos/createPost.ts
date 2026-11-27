import { looks, newDraft, newLayer, type Look, type Moment, type PostDraft } from '../models';

const words: Record<Look, string> = {
  'main-character': 'MAIN\nCHARACTER.', 'soft-sunday': 'a little more\nof this.',
  'the-cover': 'THE\nMOMENT.', 'golden-hour': 'Life,\nbeautifully.',
  'something-coming': 'NEXT\nCHAPTER.',
  'after-hours': 'AFTER\nHOURS.', 'life-in-frames': 'LIFE\nLATELY.', 'the-details': 'IT’S IN\nTHE DETAILS.',
};
const captions = ['Some moments deserve to leave the camera roll. ✨', 'A little piece of life, worth keeping.', 'The everyday deserves its own spotlight.'];

export function createPost(moment: Moment, look: Look = looks[Math.floor(Math.random() * looks.length)].id, extra: Moment[] = []): PostDraft {
  const draft = newDraft(moment);
  const title = { ...newLayer(words[look], 'title'), y: .43, size: look === 'main-character' ? 51 : 46,
    font: look === 'soft-sunday' || look === 'the-cover' || look === 'golden-hour' ? 'editorial' as const : 'modern' as const,
    color: look === 'something-coming' ? '#c5ff63' : '#ffffff' };
  const count=look==='life-in-frames'?6:look==='after-hours'||look==='golden-hour'||look==='the-details'?3:1;
  const moments=[moment,...extra.filter(m=>m.id!==moment.id)].slice(0,count);
  return { ...draft, look, moments, duration: count===6?12:count===3?9:6, transition:look==='after-hours'?'wipe':'fade', ratio: 'story', photoMotion:look==='after-hours'?'pan':'slow-zoom', textMotion: 'reveal',
    photoEffect: look==='after-hours'?'lightning':look==='life-in-frames'?'film':look==='the-details'?'sparkles':look === 'golden-hour' ? 'warm' : look === 'soft-sunday' ? 'light-leak' : 'vignette',
    caption: captions[Math.floor(Math.random() * captions.length)],
    layers: [title, { ...newLayer('A MOMENT WORTH SHARING', 'subtitle'), y: .62, size: 10, spacing: 3, weight: 'regular' }],
  };
}
