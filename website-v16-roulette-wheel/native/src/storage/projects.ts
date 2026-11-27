import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import type { Moment, PostDraft } from '../models';

const key = 'postroulette_projects_v1';
export type Projects = { moments: Moment[]; drafts: PostDraft[] };
let writes = Promise.resolve();

export async function loadProjects(): Promise<Projects> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return { moments: [], drafts: [] };
  const value = JSON.parse(raw) as Projects;
  if (!Array.isArray(value.moments) || !Array.isArray(value.drafts)) throw new Error('Saved projects could not be read. Existing data has not been overwritten.');
  return value;
}

export async function saveProjects(projects: Projects): Promise<void> {
  const serialized = JSON.stringify(projects);
  const operation = writes.then(() => AsyncStorage.setItem(key, serialized));
  writes = operation.catch(() => undefined);
  return operation;
}

export async function keepImage(uri: string, width: number, height: number): Promise<Moment> {
  const directory = new Directory(Paths.document, 'moments');
  directory.create({ intermediates: true, idempotent: true });
  const id = `moment-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const source = new File(uri);
  const ext = source.extension || '.jpg';
  const dest = new File(directory, id + ext);
  await source.copy(dest);
  return { id, uri: dest.uri, width, height, importedAt: new Date().toISOString() };
}

export async function keepExport(uri: string): Promise<string> {
  const directory = new Directory(Paths.document, 'exports');
  directory.create({ intermediates: true, idempotent: true });
  const dest = new File(directory, `post-${Date.now()}.png`);
  await new File(uri).copy(dest);
  return dest.uri;
}
