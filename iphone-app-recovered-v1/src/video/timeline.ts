import type { PostDraft } from '../models';
export function frameAt(draft:PostDraft,time:number){
  const moments=draft.moments?.length?draft.moments:[draft.moment];
  const duration=Math.max(1,Math.min(30,draft.duration||6));
  const position=((time%duration)+duration)%duration/duration*moments.length;
  const index=Math.min(moments.length-1,Math.floor(position));
  return{moments,index,next:(index+1)%moments.length,progress:position-index,time:(position-index)*duration/moments.length,duration};
}
