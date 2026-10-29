// Messages between the app and the timeline editor running in the web view.
// Pure functions only, so they can be tested without a phone.

export type EditorMessage =
  | { type: 'ready' }
  | { type: 'close' }
  | { type: 'file-start'; id: string; name: string; mime: string; parts: number }
  | { type: 'file-chunk'; id: string; index: number; data: string }
  | { type: 'file-end'; id: string; action: 'save' | 'share' };

export type ReceivedFile = { name: string; mime: string; base64: string; action: 'save' | 'share' };

const MAX_PARTS = 2000; // 1 GB of base64 in 512 KB parts

export function parseMessage(raw: string): EditorMessage | null {
  let value: any;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!value || typeof value.type !== 'string') return null;
  switch (value.type) {
    case 'ready': case 'close': return { type: value.type };
    case 'file-start':
      if (typeof value.id !== 'string' || !Number.isInteger(value.parts) || value.parts < 1 || value.parts > MAX_PARTS) return null;
      return { type: 'file-start', id: value.id, name: safeName(value.name), mime: typeof value.mime === 'string' ? value.mime : 'application/octet-stream', parts: value.parts };
    case 'file-chunk':
      if (typeof value.id !== 'string' || !Number.isInteger(value.index) || typeof value.data !== 'string') return null;
      return { type: 'file-chunk', id: value.id, index: value.index, data: value.data };
    case 'file-end':
      if (typeof value.id !== 'string' || (value.action !== 'save' && value.action !== 'share')) return null;
      return { type: 'file-end', id: value.id, action: value.action };
    default: return null;
  }
}

// Keeps a file name the phone can safely write, with an extension that matches what the editor sent.
export function safeName(name: unknown): string {
  const cleaned = String(name ?? '').replace(/[^\w.\- ]+/g, '').replace(/^[.\s]+/, '').trim().slice(0, 80);
  return cleaned && /\.[a-z0-9]{2,4}$/i.test(cleaned) ? cleaned : `Post-Roulette-${Date.now()}.mp4`;
}

// Collects the chunks of one exported file; returns the whole file when its last part arrives.
export class FileAssembler {
  private files = new Map<string, { name: string; mime: string; parts: string[]; expected: number }>();
  receive(message: EditorMessage): ReceivedFile | null {
    if (message.type === 'file-start') { this.files.set(message.id, { name: message.name, mime: message.mime, parts: [], expected: message.parts }); return null; }
    if (message.type === 'file-chunk') { const file = this.files.get(message.id); if (file && message.index >= 0 && message.index < file.expected) file.parts[message.index] = message.data; return null; }
    if (message.type === 'file-end') {
      const file = this.files.get(message.id); this.files.delete(message.id);
      if (!file) return null;
      for (let i = 0; i < file.expected; i++) if (typeof file.parts[i] !== 'string') throw new Error('Part of the file did not arrive. Please export again.');
      return { name: file.name, mime: file.mime, base64: file.parts.join(''), action: message.action };
    }
    return null;
  }
}

// JavaScript the app runs inside the editor to hand over photos from a spin or a draft.
export function importScript(items: { name: string; mime: string; base64: string }[]): string {
  return `window.postRouletteImport && window.postRouletteImport(${JSON.stringify(items)}); true;`;
}
export const noticeScript = (text: string) => `window.postRouletteNotice && window.postRouletteNotice(${JSON.stringify(text)}); true;`;
