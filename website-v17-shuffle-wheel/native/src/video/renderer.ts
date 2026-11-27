import { requireOptionalNativeModule } from 'expo';
type Renderer={encode(frames:string[],fps:number,width:number,height:number):Promise<string>};
export const renderer=requireOptionalNativeModule<Renderer>('PostRouletteRenderer');
export async function encodeFrames(frames:string[],fps:number,width:number,height:number){
  if(!renderer)throw new Error('Video export needs the installed Post Roulette iPhone build. It is unavailable in Expo Go.');
  return renderer.encode(frames,fps,width,height);
}
