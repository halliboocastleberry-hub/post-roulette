export const templates = [
  {id:'main-character',name:'Main Character',category:'Bold',layout:'full',tag:'Big type. Main character energy.',title:'MAIN\nCHARACTER.',font:'sans',ink:'#f6f6ed',accent:'#c5ff63',effect:'chrome',motion:'push',transition:'zoom',slots:1,duration:6},
  {id:'after-hours',name:'After Hours',tag:'Electric light. A cinematic entrance.',title:'AFTER\nHOURS.',font:'sans',ink:'#f7f2df',accent:'#eeff7b',effect:'lightning',motion:'pan',transition:'wipe',slots:3,duration:9},
  {id:'soft-sunday',name:'Soft Sunday',tag:'Slow down. Let the little things shine.',title:'a little more\nof this.',font:'serif',ink:'#fff0dd',accent:'#edb58f',effect:'light-leak',motion:'drift',transition:'fade',slots:1,duration:6},
  {id:'life-in-frames',name:'Life in Frames',tag:'Six moments. One little story.',title:'LIFE\nLATELY.',font:'sans',ink:'#fffef4',accent:'#ff916c',effect:'film',motion:'push',transition:'shutter',slots:6,duration:12},
  {id:'the-cover',name:'The Cover',tag:'Your moment, on the cover.',title:'THE\nMOMENT.',font:'serif',ink:'#f7f4e9',accent:'#e64739',effect:'frame',motion:'pan',transition:'fade',slots:1,duration:6},
  {id:'golden-hour',name:'Golden Hour',tag:'Warm light. Moving memories.',title:'Life,\nbeautifully.',font:'serif',ink:'#ffe5a6',accent:'#f5bd67',effect:'light-leak',motion:'drift',transition:'fade',slots:3,duration:9},
  {id:'next-chapter',name:'Next Chapter',tag:'An entrance worth making.',title:'NEXT\nCHAPTER.',font:'sans',ink:'#c5ff63',accent:'#c5ff63',effect:'chrome',motion:'push',transition:'zoom',slots:3,duration:9},
  {id:'the-details',name:'The Details',tag:'A closer look at your next favorite.',title:'IT’S IN\nTHE DETAILS.',font:'mono',ink:'#f8f3e7',accent:'#79d6d7',effect:'sparkles',motion:'pan',transition:'wipe',slots:3,duration:9},
];

// Every original has its own composition, typography and cut rhythm.
Object.assign(templates[1],{category:'Cinematic',layout:'spotlight',textSize:.95});
Object.assign(templates[2],{category:'Lifestyle',layout:'polaroid',textY:.79,textSize:.63,weight:'regular',ink:'#49382c',textEffect:'plain'});
Object.assign(templates[3],{category:'Collage',layout:'filmstrip',textY:.82,textSize:.7,font:'mono'});
Object.assign(templates[4],{category:'Editorial',layout:'magazine',textY:.2,textSize:1.08});
Object.assign(templates[5],{category:'Lifestyle',layout:'window',textY:.8,textSize:.7,textMotion:'float'});
Object.assign(templates[6],{category:'Bold',layout:'poster',textY:.22,textSize:1.05});
Object.assign(templates[7],{category:'Business',layout:'split',textY:.79,textSize:.72});
templates.push(
  {id:'photo-booth',name:'Photo Booth',category:'Collage',layout:'contact',tag:'A contact sheet of your favorite faces.',title:'THE GOOD\nPARTS.',font:'mono',ink:'#20251e',accent:'#c5ff63',effect:'none',motion:'still',transition:'cut',slots:4,duration:8,textY:.86,textSize:.7,textEffect:'plain'},
  {id:'weekend-receipt',name:'Weekend Receipt',category:'Lifestyle',layout:'ticket',tag:'One weekend. All the little highlights.',title:'WEEKEND\nWELL SPENT.',font:'mono',ink:'#252820',accent:'#e7e3cb',effect:'none',motion:'pan',transition:'slide',slots:4,duration:10,textY:.22,textSize:.57,textEffect:'plain'},
  {id:'soft-notes',name:'Soft Notes',category:'Editorial',layout:'letter',tag:'A quiet note to your future self.',title:'Dear life,\nmore of this.',font:'script',ink:'#6f4a49',accent:'#ecd3ce',effect:'warm',motion:'drift',transition:'fade',slots:2,duration:8,textY:.21,textSize:.82,weight:'regular',textEffect:'plain'},
  {id:'product-drop',name:'Product Drop',category:'Business',layout:'ribbon',tag:'A reveal made for your next launch.',title:'MEET YOUR\nNEW FAVORITE.',font:'sans',ink:'#f8f9f1',accent:'#c5ff63',effect:'sparkles',motion:'push',transition:'zoom',slots:3,duration:6,textY:.29,textSize:.8,layers:[{id:'drop-label',text:'THE NEW DROP',x:.5,y:.12,size:34,font:'mono',ink:'#c5ff63'}]},
  {id:'three-of-a-kind',name:'Three of a Kind',category:'Collage',layout:'triptych',tag:'Three moving panels. One point of view.',title:'GOOD\nCOMPANY.',font:'serif',ink:'#fff1de',accent:'#e9987d',effect:'none',motion:'pan',transition:'wipe',slots:3,duration:9,textY:.79,textSize:.85},
  {id:'night-drive',name:'Night Drive',category:'Cinematic',layout:'letterbox',tag:'Wide-screen drama in a vertical story.',title:'ON MY\nOWN TIME.',font:'sans',ink:'#ffffff',accent:'#82aaf5',effect:'cool',motion:'pan',transition:'fade',slots:4,duration:12,textY:.8,textSize:.85,weight:'light',textMotion:'rise'},
  {id:'scrapbook-club',name:'Scrapbook Club',category:'Collage',layout:'scrapbook',tag:'Taped photos and handwritten memories.',title:'little things,\nbig feelings.',font:'script',ink:'#473c31',accent:'#f4e4bf',effect:'none',motion:'drift',transition:'slide',slots:4,duration:12,textY:.82,textSize:.76,weight:'regular',textEffect:'plain'},
  {id:'breaking-my-news',name:'Breaking My News',category:'Editorial',layout:'newspaper',tag:'Make a headline out of your own story.',title:'SHE DID\nTHE THING.',font:'serif',ink:'#1f2523',accent:'#e7e5d9',effect:'mono',motion:'push',transition:'shutter',slots:2,duration:8,textY:.2,textSize:.9,textEffect:'plain',layers:[{id:'news-date',text:'THE EVERYDAY EDITION',x:.5,y:.07,size:28,font:'mono',ink:'#1f2523'}]},
  {id:'circle-of-life',name:'In My Orbit',category:'Lifestyle',layout:'circle',tag:'An unexpected shape for everyday moments.',title:'MY LITTLE\nWORLD.',font:'sans',ink:'#ebead9',accent:'#537663',effect:'none',motion:'drift',transition:'zoom',slots:3,duration:9,textY:.83,textSize:.72},
  {id:'double-take',name:'Double Take',category:'Bold',layout:'duotone',tag:'A sharp mirrored composition with attitude.',title:'LOOK\nAGAIN.',font:'sans',ink:'#f4ff80',accent:'#c5ff63',effect:'cool',motion:'push',transition:'cut',slots:2,duration:6,textSize:1.3,textEffect:'outline',textMotion:'pop'},
  {id:'the-gallery',name:'The Gallery',category:'Editorial',layout:'gallery',tag:'Your photos deserve a place on the wall.',title:'a moment,\ncollected.',font:'serif',ink:'#39362e',accent:'#e8dfcf',effect:'none',motion:'still',transition:'fade',slots:3,duration:12,textY:.85,textSize:.62,weight:'regular',textEffect:'plain'},
  {id:'quick-cut',name:'Quick Cut',category:'Bold',layout:'countdown',tag:'Fast cuts with a changing frame counter.',title:'KEEP\nGOING.',font:'sans',ink:'#ffffff',accent:'#f37c4e',effect:'none',motion:'push',transition:'cut',slots:6,duration:6,textY:.67,textSize:1.1,textMotion:'pop'},
  {id:'brand-story',name:'Brand Story',category:'Business',layout:'brand',tag:'Show the process behind what you make.',title:'BUILT\nWITH INTENT.',font:'sans',ink:'#e4e9d5',accent:'#899d73',effect:'none',motion:'pan',transition:'wipe',slots:4,duration:12,textY:.24,textSize:.86,layers:[{id:'brand-label',text:'BEHIND THE BRAND',x:.5,y:.085,size:28,font:'mono',ink:'#c5ff63'}]},
  {id:'memory-stack',name:'Memory Stack',category:'Collage',layout:'stack',tag:'Layered postcards, one memory at a time.',title:'KEEP\nTHIS FEELING.',font:'serif',ink:'#fbefcf',accent:'#c29266',effect:'film',motion:'drift',transition:'slide',slots:5,duration:10,textY:.82,textSize:.67},
  {id:'less-but-better',name:'Less, but Better',category:'Editorial',layout:'minimal',tag:'Breathing room. One photograph. A few words.',title:'Enough,\njust as it is.',font:'serif',ink:'#404b43',accent:'#e3e8dc',effect:'none',motion:'still',transition:'fade',slots:1,duration:6,textY:.8,textSize:.66,weight:'regular',textEffect:'plain'},
  {id:'neon-signal',name:'Neon Signal',category:'Cinematic',layout:'neon',tag:'A moving light frame after the sun goes down.',title:'STAY\nELECTRIC.',font:'sans',ink:'#d7fff2',accent:'#7dffd2',effect:'lightning',motion:'push',transition:'zoom',slots:3,duration:9,textY:.64,textSize:1,textEffect:'glow'}
);

// Creator templates (October 28): hooks, vlogs, reviews and quotes that mix photos and video clips.
templates.push(
  {id:'grwm',name:'Get Ready With Me',category:'Creator',layout:'grwm',tag:'Every step of the glow-up, beat by beat.',title:'GET READY\nWITH ME',font:'pacifico',ink:'#ffffff',accent:'#ff4fb4',effect:'sparkles',motion:'punch',transition:'zoom',slots:4,duration:8,textY:.18,textSize:.78,weight:'regular',textEffect:'glow',textMotion:'pop',layers:[{id:'grwm-step',text:'step {n}',x:.5,y:.88,size:46,font:'syne',ink:'#ffffff',textEffect:'highlight'}]},
  {id:'day-in-my-life',name:'Day in My Life',category:'Creator',layout:'vlog',tag:'A vlog look with a live REC frame and clip counter.',title:'A DAY IN\nMY LIFE',font:'bebas',ink:'#ffffff',accent:'#ffd23f',effect:'none',motion:'kenburns',transition:'slide',slots:5,duration:10,textY:.15,textSize:.78,textEffect:'shadow',textMotion:'rise',layers:[{id:'dil-count',text:'{n} / {total}',x:.84,y:.065,size:34,font:'mono',ink:'#ffffff'}]},
  {id:'before-after',name:'Before & After',category:'Creator',layout:'beforeafter',tag:'A sliding reveal from before to after.',title:'THE GLOW UP',font:'archivo',ink:'#ffffff',accent:'#c5ff63',effect:'none',motion:'still',transition:'cut',slots:2,duration:6,textY:.87,textSize:.5,textEffect:'shadow',textMotion:'pop'},
  {id:'pov',name:'POV',category:'Creator',layout:'pov',tag:'The scroll-stopping text hook.',title:"POV: you finally post\nwhat's in your camera roll",font:'sans',ink:'#ffffff',accent:'#ffffff',effect:'none',motion:'push',transition:'fade',slots:1,duration:6,textY:.17,textSize:.42,weight:'bold',textEffect:'highlight',textMotion:'typewriter'},
  {id:'top-three',name:'Top 3',category:'Creator',layout:'rank',tag:'A countdown list, #3 to #1.',title:'TOP 3 THINGS\nI LOVE RIGHT NOW',font:'anton',ink:'#ffffff',accent:'#ffd23f',effect:'none',motion:'punch',transition:'zoom',slots:3,duration:9,textY:.86,textSize:.5,textEffect:'shadow',textMotion:'rise'},
  {id:'quote-card',name:'Quote Card',category:'Creator',layout:'quote',tag:'Luxury words over a quiet photo.',title:'Protect your peace\nlike it pays rent.',font:'playfair',ink:'#f6e7c8',accent:'#e4c999',effect:'none',motion:'drift',transition:'fade',slots:1,duration:6,textY:.55,textSize:.62,weight:'regular',textEffect:'plain',textMotion:'rise',layers:[{id:'quote-handle',text:'@yourhandle',x:.5,y:.86,size:30,font:'mono',ink:'#e4c999'}]},
  {id:'product-review',name:'Honest Review',category:'Creator',layout:'review',tag:'Star ratings for the things you tried.',title:'HONEST\nREVIEW',font:'unbounded',ink:'#ffffff',accent:'#ffd23f',effect:'sparkles',motion:'push',transition:'wipe',slots:3,duration:9,textY:.7,textSize:.6,textEffect:'shadow',textMotion:'pop',layers:[{id:'review-stars',text:'★★★★★',x:.5,y:.86,size:80,font:'sans',ink:'#ffd23f',textEffect:'glow'}]},
  {id:'storytime',name:'Storytime',category:'Creator',layout:'storytime',tag:'Caption-style storytelling over your clips.',title:'storytime: the day\neverything changed…',font:'caveat',ink:'#ffffff',accent:'#b9a3ff',effect:'none',motion:'drift',transition:'fade',slots:3,duration:12,textY:.82,textSize:.6,weight:'regular',textEffect:'highlight',textMotion:'typewriter'},
  {id:'youtube-intro',name:'Channel Intro',category:'Creator',layout:'lowerthird',ratio:'wide',tag:'A 16:9 YouTube opener with a lower third.',title:'WELCOME BACK\nTO MY CHANNEL',font:'archivo',ink:'#ffffff',accent:'#ff3b30',effect:'none',motion:'zoomout',transition:'zoom',slots:1,duration:6,textY:.38,textSize:.8,textEffect:'shadow',textMotion:'pop',layers:[{id:'yt-lower',text:'NEW VIDEO EVERY WEEK',x:.3,y:.82,size:46,font:'bebas',ink:'#ffffff'}]},
  {id:'monetize',name:'Monetize Your Life',category:'Creator',layout:'reel',tag:'One-second cuts with punch zooms.',title:'MONETIZE\nYOUR LIFE.',font:'anton',ink:'#c5ff63',accent:'#c5ff63',effect:'lightning',motion:'punch',transition:'cut',slots:6,duration:6,textY:.5,textSize:1.05,textEffect:'outline',textMotion:'pop'}
);
// Each look gets its own typeface and its own sample framing so the library never looks alike.
const lookFonts={'main-character':'anton','after-hours':'bebas','soft-sunday':'instrument','the-cover':'abril','golden-hour':'playfair','next-chapter':'archivo','the-details':'syne','soft-notes':'caveat','product-drop':'unbounded','three-of-a-kind':'dmserif','night-drive':'bebas','scrapbook-club':'marker','breaking-my-news':'playfair','circle-of-life':'syne','double-take':'anton','the-gallery':'instrument','quick-cut':'archivo','brand-story':'unbounded','memory-stack':'dmserif','less-but-better':'instrument','neon-signal':'monoton'};
const previewSamples=['neon','city','arcade'];
templates.forEach((t,i)=>{if(lookFonts[t.id])t.font=lookFonts[t.id];t.preview??={sample:previewSamples[i%3],zoom:1+((i*7)%5)*.12,panX:((i*37)%21-10)/10,panY:((i*53)%21-10)/10};});

export const layouts = ['full','spotlight','polaroid','filmstrip','magazine','window','poster','split','contact','ticket','letter','ribbon','triptych','letterbox','scrapbook','newspaper','circle','duotone','gallery','countdown','brand','stack','minimal','neon','vlog','pov','grwm','storytime','reel','lowerthird','review','beforeafter','rank','quote'];

export class PhotoBag {
  constructor(random=Math.random){this.random=random;this.bag=[];this.signature='';this.last=null;}
  next(ids){
    const unique=[...new Set(ids)],signature=JSON.stringify([...unique].sort());
    if(!this.bag.length||signature!==this.signature){
      this.signature=signature;this.bag=[...unique];
      for(let i=this.bag.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]];}
      if(this.bag.length>1&&this.bag.at(-1)===this.last)[this.bag[0],this.bag[this.bag.length-1]]=[this.bag.at(-1),this.bag[0]];
    }
    this.last=this.bag.pop();return this.last;
  }
}
export function makePost(template,pool,firstId,random=Math.random){
  if(!pool.length)throw new Error('Add photos to create a post.');
  const first=pool.find(p=>p.id===firstId)||pool[0];
  const remaining=pool.filter(p=>p.id!==first.id);
  for(let i=remaining.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[remaining[i],remaining[j]]=[remaining[j],remaining[i]];}
  const photoIds=[first,...remaining].slice(0,Math.max(1,template.slots)).map(p=>p.id);
  const clipSettings=Object.fromEntries(photoIds.map((id,index)=>[id,{...(template.slotSettings?.[index]||{})}]));
  return {id:'post-'+Date.now()+'-'+Math.floor(random()*1e8),templateId:template.id,name:template.name,layout:template.layout||'full',category:template.category||'Creator',brightness:template.brightness??1,effectStrength:template.effectStrength??1,title:template.title,font:template.font,ink:template.ink,accent:template.accent,effect:template.effect,motion:template.motion,transition:template.transition,duration:template.duration,photoIds,textX:template.textX??.5,textY:template.textY??.43,textSize:template.textSize??1,weight:template.weight||'bold',textEffect:template.textEffect||(template.effect==='chrome'?'chrome':'shadow'),textMotion:template.textMotion||'rise',ratio:template.ratio||'story',layers:JSON.parse(JSON.stringify(template.layers||[])),clipSettings,effectStart:template.effectStart,effectEnd:template.effectEnd,caption:'A little piece of life, worth sharing. ✨',createdAt:Date.now()};
}
export function makePhotoPost(template,pool,firstId){
  const photos=pool.filter(item=>item.kind!=='video');
  if(!photos.length)throw new Error('Add a photo for Photo spin, or choose Auto Cut for video clips.');
  return {...makePost({...template,slots:1},photos,firstId),creationMode:'photo'};
}
// Roulette picks one allowed photo or video; a photo always starts at six seconds.
export function makeRoulettePost(template,pool,firstId){
  if(!pool.length)throw new Error('Add a photo or video to spin.');
  const item=pool.find(item=>item.id===firstId)||pool[0];
  const duration=item.kind==='video'?Math.min(6,Math.max(.5,item.duration)):6;
  const post=makePost({...template,slots:1,duration,slotSettings:[]},[item],item.id);
  post.creationMode='roulette';post.clipSettings={[item.id]:{duration,trim:0}};
  return post;
}
export function makeAutoCut(template,pool){
  if(!pool.length)throw new Error('Choose photos or clips for Auto Cut.');
  const selected=[...new Map(pool.map(item=>[item.id,item])).values()].slice(0,60);
  const post=makePost({...template,slots:1},selected,selected[0].id);
  post.photoIds=selected.map(item=>item.id);post.creationMode='autocut';
  const beat=Math.min(template.duration/Math.max(1,template.slots),90/selected.length,4);
  post.clipSettings=Object.fromEntries(selected.map((item,index)=>{
    const saved=template.slotSettings?.[index]||{};
    const duration=Math.min(Math.max(.5,Number(saved.duration)||beat),item.kind==='video'?Math.max(.5,item.duration):30,90/selected.length);
    const trim=item.kind==='video'?Math.max(0,(item.duration-duration)/2):0;
    return [item.id,{...saved,duration,trim}];
  }));
  post.duration=clipDurations(post).reduce((a,b)=>a+b,0);return post;
}
export function sceneAt(post,time){
  const durations=clipDurations(post),duration=durations.reduce((a,b)=>a+b,0),count=durations.length;
  let remaining=((time%duration)+duration)%duration;
  for(let index=0;index<count;index++){
    if(remaining<durations[index]||index===count-1)return {index,next:(index+1)%count,progress:remaining/durations[index],duration:durations[index],time:remaining,total:duration};
    remaining-=durations[index];
  }
}
export function clipDurations(post){return (post.photoIds.length?post.photoIds:['']).map(id=>Math.max(.5,Math.min(3600,Number(post.clipSettings?.[id]?.duration)||Math.max(1,Number(post.duration)||6)/Math.max(1,post.photoIds.length))));}
export function recipeFromPost(post,name){
  // A reusable template contains no original photos or personal caption.
  const slotSettings=post.photoIds.map((id,index)=>{const s=post.clipSettings?.[id]||{};return{duration:clipDurations(post)[index],zoom:s.zoom||1,panX:s.panX||0,panY:s.panY||0,rotation:s.rotation||0,flip:!!s.flip};});
  return {id:'custom-'+Date.now(),name,tag:'Your saved template',layout:post.layout||'full',category:post.category||'Creator',brightness:post.brightness??1,effectStrength:post.effectStrength??1,title:post.title,font:post.font,ink:post.ink,accent:post.accent,effect:post.effect,motion:post.motion,transition:post.transition,slots:post.photoIds.length,duration:clipDurations(post).reduce((a,b)=>a+b,0),slotSettings,effectStart:post.effectStart,effectEnd:post.effectEnd,textX:post.textX,textY:post.textY,textSize:post.textSize,weight:post.weight,textEffect:post.textEffect,textMotion:post.textMotion,ratio:post.ratio,layers:JSON.parse(JSON.stringify(post.layers||[]))};
}

export function sanitizeRecipe(value){
  if(!value||typeof value!=='object'||typeof value.name!=='string'||!value.name.trim()||typeof value.title!=='string')throw new Error('Choose a name and headline for your template.');
  const number=(n,a,b,f)=>Number.isFinite(Number(n))?Math.max(a,Math.min(b,Number(n))):f;
  const choice=(v,list,f)=>list.includes(v)?v:f;
  const color=(v,f)=>/^#[0-9a-f]{6}$/i.test(v)?v:f;
  const fonts=['sans','serif','script','mono','anton','bebas','archivo','unbounded','syne','playfair','dmserif','abril','instrument','pacifico','caveat','marker','lobster','monoton'],weights=['light','regular','bold'],finishes=['plain','shadow','outline','glow','highlight','chrome'];
  const result={id:'custom-import',name:value.name.trim().slice(0,45),tag:String(value.tag||'Creator template').slice(0,150),category:choice(value.category,['Bold','Lifestyle','Cinematic','Editorial','Collage','Business','Creator'],'Creator'),layout:choice(value.layout,layouts,'full'),title:value.title.slice(0,500),font:choice(value.font,fonts,'sans'),ink:color(value.ink,'#ffffff'),accent:color(value.accent,'#c5ff63'),effect:choice(value.effect,['none','warm','cool','mono','lightning','sparkles','film','frame','chrome','light-leak'],'none'),motion:choice(value.motion,['still','push','drift','pan','zoomout','punch','tilt','kenburns'],'push'),transition:choice(value.transition,['cut','fade','slide','zoom','wipe','shutter'],'fade'),slots:Math.round(number(value.slots,1,60,1)),duration:number(value.duration,3,90,6),textX:number(value.textX,.04,.96,.5),textY:number(value.textY,.04,.96,.43),textSize:number(value.textSize,.3,1.5,1),weight:choice(value.weight,weights,'bold'),textEffect:choice(value.textEffect,finishes,'shadow'),textMotion:choice(value.textMotion,['still','rise','pop','typewriter','float'],'rise'),ratio:choice(value.ratio,['story','square','feed','wide'],'story'),brightness:number(value.brightness,.5,1.5,1),effectStrength:number(value.effectStrength,0,1,1)};
  if(value.effectStart!=null)result.effectStart=number(value.effectStart,0,90,0);
  if(value.effectEnd!=null)result.effectEnd=number(value.effectEnd,.1,90,90);
  result.layers=(Array.isArray(value.layers)?value.layers:[]).slice(0,30).map((l,i)=>({id:'layer-'+i,text:String(l.text||'').slice(0,500),x:number(l.x,.04,.96,.5),y:number(l.y,.04,.96,.65),size:number(l.size,25,180,60),font:choice(l.font,fonts,'sans'),ink:color(l.ink,'#ffffff'),weight:choice(l.weight,weights,'regular'),rotation:number(l.rotation,-180,180,0),opacity:number(l.opacity,0,1,1),textEffect:choice(l.textEffect,finishes,'plain'),motion:choice(l.motion,['still','rise','pop','typewriter','float'],'still'),start:number(l.start,0,90,0),end:number(l.end,.1,90,90)}));
  result.slotSettings=(Array.isArray(value.slotSettings)?value.slotSettings:[]).slice(0,60).map(s=>({duration:number(s.duration,.5,30,3),zoom:number(s.zoom,1,2.5,1),panX:number(s.panX,-1,1,0),panY:number(s.panY,-1,1,0),rotation:number(s.rotation,-180,180,0),flip:!!s.flip}));
  return result;
}
