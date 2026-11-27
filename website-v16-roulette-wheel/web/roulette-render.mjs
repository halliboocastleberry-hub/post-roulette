import {sceneAt} from './roulette-core.mjs';
// The four bundled faces plus display faces loaded from Google Fonts (each with a fallback).
export const families={sans:'Studio, Arial, sans-serif',serif:'Editorial, Georgia, serif',mono:'StudioMono, monospace',script:'Script, cursive',
  anton:'Anton, Impact, sans-serif',bebas:'"Bebas Neue", Impact, sans-serif',archivo:'"Archivo Black", "Arial Black", sans-serif',unbounded:'Unbounded, "Arial Black", sans-serif',syne:'Syne, Arial, sans-serif',
  playfair:'"Playfair Display", Georgia, serif',dmserif:'"DM Serif Display", Georgia, serif',abril:'"Abril Fatface", Georgia, serif',instrument:'"Instrument Serif", Georgia, serif',
  pacifico:'Pacifico, cursive',caveat:'Caveat, cursive',marker:'"Permanent Marker", cursive',lobster:'Lobster, cursive',monoton:'Monoton, Impact, sans-serif'};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const dimensions=ratio=>ratio==='square'?[1080,1080]:ratio==='feed'?[1080,1350]:ratio==='wide'?[1920,1080]:[1080,1920];

function cover(ctx,item,progress,motion,settings,w,h){
  if(!item?.element)return;
  const el=item.element,iw=el.videoWidth||el.naturalWidth||el.width,ih=el.videoHeight||el.naturalHeight||el.height;
  if(!iw||!ih)return;
  const beat=1-Math.pow(1-((progress*4)%1),3);
  const push=motion==='push'?1+progress*.13:motion==='drift'?1.09+Math.sin(progress*Math.PI)*.04:motion==='pan'?1.14:motion==='zoomout'?1.22-progress*.22:motion==='punch'?1.04+.09*(1-beat):motion==='tilt'?1.16:motion==='kenburns'?1.06+progress*.16:1;
  const scale=Math.max(w/iw,h/ih)*push*(settings?.zoom||1),dw=iw*scale,dh=ih*scale;
  const dx=(w-dw)/2+(settings?.panX||0)*(dw-w)/2+(motion==='pan'?(progress-.5)*(dw-w)*.8:0);
  const dy=(h-dh)/2+(settings?.panY||0)*(dh-h)/2+(motion==='kenburns'?(progress-.5)*(dh-h)*.6:0);
  ctx.save();
  // Per-clip colour filter from the editor (CSS filter functions only).
  if(typeof settings?.filter==='string'&&/^[a-z0-9().%\s-]+$/i.test(settings.filter)&&settings.filter.trim())ctx.filter=((ctx.filter&&ctx.filter!=='none')?ctx.filter+' ':'')+settings.filter;
  ctx.translate(w/2,h/2);if(settings?.flip)ctx.scale(-1,1);ctx.rotate(((settings?.rotation||0)+(motion==='tilt'?(progress-.5)*7:0))*Math.PI/180);ctx.drawImage(el,dx-w/2,dy-h/2,dw,dh);ctx.restore();
}

function composition(ctx,post,media,scene,w,h){
  const ids=post.photoIds,layout=post.layout||'full',accent=post.accent||'#c5ff63';
  const photo=(offset,x,y,pw,ph,rotation=0,frame=0)=>{
    const id=ids[(scene.index+offset)%ids.length],item=media.get(id);
    ctx.save();ctx.translate(x+pw/2,y+ph/2);ctx.rotate(rotation*Math.PI/180);
    if(frame){ctx.fillStyle='#faf5e9';ctx.fillRect(-pw/2-frame,-ph/2-frame,pw+2*frame,ph+2*frame);}
    ctx.beginPath();ctx.rect(-pw/2,-ph/2,pw,ph);ctx.clip();ctx.translate(-pw/2,-ph/2);
    cover(ctx,item,scene.progress,post.motion,post.clipSettings?.[id],pw,ph);ctx.restore();
  };
  const paper=color=>{ctx.fillStyle=color;ctx.fillRect(0,0,w,h);};
  const S=Math.min(w,h)/1080;
  const tag=(text,x,y,align='left')=>{ctx.save();ctx.font=`700 ${34*S}px ${families.sans}`;ctx.textAlign=align;ctx.textBaseline='top';const tw=ctx.measureText(text).width;ctx.fillStyle='#000b';ctx.fillRect(align==='right'?x-tw-24*S:x-12*S,y-8*S,tw+36*S,52*S);ctx.fillStyle='#fff';ctx.fillText(text,align==='right'?x-6*S:x+6*S,y);ctx.restore();};
  const line=(x,y,pw,ph,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,pw,ph);};
  if(['full','spotlight','magazine','poster','ribbon','countdown','neon'].includes(layout))photo(0,0,0,w,h);
  if(layout==='polaroid'){paper('#f1e8d6');photo(0,w*.09,h*.12,w*.82,h*.51,-4,16*w/1080);}
  if(layout==='filmstrip'){paper('#101313');for(let i=0;i<3;i++){photo(i,w*.1,h*(.04+i*.23),w*.8,h*.21);for(const x of [.035,.925])for(let j=0;j<4;j++)line(w*x,h*(.065+i*.23+j*.049),w*.04,h*.025,'#eee9d0');}}
  if(layout==='window'){paper('#4e372c');ctx.save();ctx.beginPath();ctx.roundRect(w*.1,h*.08,w*.8,h*.59,[w*.4,w*.4,0,0]);ctx.clip();photo(0,w*.1,h*.08,w*.8,h*.59);ctx.restore();line(w*.494,h*.08,w*.012,h*.59,'#e2cfa6');line(w*.1,h*.4,w*.8,h*.007,'#e2cfa6');}
  if(layout==='split'){paper('#132623');photo(0,0,0,w,h*.63);line(w*.08,h*.69,w*.11,h*.005,accent);}
  if(layout==='contact'){paper('#e9e4d3');for(let i=0;i<4;i++)photo(i,w*(.065+(i%2)*.455),h*(.09+Math.floor(i/2)*.3),w*.415,h*.278);}
  if(layout==='ticket'){paper('#252b25');ctx.save();ctx.beginPath();ctx.roundRect(w*.09,h*.06,w*.82,h*.88,26*w/1080);ctx.clip();paper('#e7e3cb');photo(0,w*.14,h*.34,w*.72,h*.41);ctx.restore();ctx.setLineDash([12,10]);ctx.strokeStyle='#555b4f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w*.11,h*.81);ctx.lineTo(w*.89,h*.81);ctx.stroke();ctx.setLineDash([]);for(let i=0;i<44;i++)line(w*(.2+i*.014),h*.85,w*(i%3===0?.008:.003),h*.035,'#29322b');}
  if(layout==='letter'){paper('#edddd5');photo(0,w*.19,h*.39,w*.62,h*.43,6,14*w/1080);for(let i=0;i<5;i++)line(w*.1,h*(.1+i*.065),w*.8,1,'#a98b7c33');}
  if(layout==='triptych'){paper('#242e28');for(let i=0;i<3;i++)photo(i,w*(.025+i*.325),h*(i===1?.12:.19),w*.3,h*.45);}
  if(layout==='letterbox'){paper('#080b10');photo(0,0,h*.24,w,h*.43);line(w*.07,h*.14,w*.07,h*.003,accent);}
  if(layout==='scrapbook'){paper('#e9dfc7');photo(1,w*.13,h*.07,w*.58,h*.32,-10,14*w/1080);photo(0,w*.28,h*.35,w*.57,h*.32,8,15*w/1080);line(w*.31,h*.048,w*.21,h*.025,'#d0b07799');line(w*.49,h*.337,w*.24,h*.026,'#d0b07799');}
  if(layout==='newspaper'){paper('#e8e5d7');line(w*.06,h*.105,w*.88,h*.002,'#333b30');photo(0,w*.07,h*.36,w*.86,h*.3);for(let i=0;i<9;i++){line(w*.07,h*(.71+i*.013),w*(i%3===0?.35:.4),h*.003,'#62685f66');line(w*.54,h*(.71+i*.013),w*.39,h*.003,'#62685f66');}}
  if(layout==='circle'){paper('#294c3c');ctx.save();ctx.beginPath();ctx.ellipse(w*.5,h*.4,w*.43,w*.43,0,0,Math.PI*2);ctx.clip();photo(0,w*.07,h*.4-w*.43,w*.86,w*.86);ctx.restore();ctx.strokeStyle=accent;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(w*.5,h*.4,w*.46,w*.46,0,0,Math.PI*2);ctx.stroke();}
  if(layout==='duotone'){paper('#26362c');photo(0,0,0,w*.5,h);ctx.save();ctx.translate(w,0);ctx.scale(-1,1);photo(1,0,0,w*.5,h);ctx.restore();line(w*.495,0,w*.01,h,accent);}
  if(layout==='gallery'){paper('#e8dfcf');photo(0,w*.14,h*.15,w*.72,h*.44,0,24*w/1080);ctx.strokeStyle='#a68b64';ctx.lineWidth=5*w/1080;ctx.strokeRect(w*.11,h*.135,w*.78,h*.47);line(w*.46,h*.65,w*.08,h*.002,'#776644');}
  if(layout==='brand'){paper('#1d2a25');photo(0,w*.08,h*.4,w*.58,h*.41);photo(1,w*.68,h*.54,w*.25,h*.27);line(w*.08,h*.88,w*.85,h*.002,accent);}
  if(layout==='stack'){paper('#493b38');photo(2,w*.18,h*.14,w*.66,h*.42,-12,12*w/1080);photo(1,w*.17,h*.17,w*.66,h*.42,10,12*w/1080);photo(0,w*.17,h*.21,w*.66,h*.42,-2,15*w/1080);}
  if(layout==='minimal'){paper('#e5e9df');photo(0,w*.22,h*.2,w*.56,h*.37);line(w*.475,h*.64,w*.05,h*.002,'#74856a');}
  if(layout==='spotlight'){const g=ctx.createRadialGradient(w*.5,h*.4,w*.1,w*.5,h*.4,w*.7);g.addColorStop(0,'#0000');g.addColorStop(1,'#050b18cc');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);}
  if(layout==='magazine'){ctx.strokeStyle=accent;ctx.lineWidth=2;ctx.strokeRect(w*.05,h*.04,w*.9,h*.92);line(w*.08,h*.35,w*.22,h*.004,accent);}
  if(layout==='poster'){line(0,h*.06,w,h*.32,'#06120bdd');line(w*.06,h*.81,w*.88,h*.012,accent);}
  if(layout==='ribbon'){ctx.save();ctx.translate(w*.5,h*.77);ctx.rotate(-7*Math.PI/180);line(-w*.65,-h*.035,w*1.3,h*.07,accent);ctx.fillStyle='#17250d';ctx.font=`700 ${w*.04}px Studio`;ctx.textAlign='center';ctx.fillText('NEW • NOW • YOUR NEXT FAVORITE',0,w*.015);ctx.restore();}
  if(layout==='countdown'){ctx.fillStyle=accent;ctx.font=`700 ${w*.32}px Studio`;ctx.textAlign='left';ctx.globalAlpha=.7;ctx.fillText(String(scene.index+1).padStart(2,'0'),w*.07,h*.29);ctx.globalAlpha=1;}
  if(['vlog','pov','grwm','storytime','reel','lowerthird','review'].includes(layout))photo(0,0,0,w,h);
  if(layout==='beforeafter'){const split=w*clamp(.12+scene.progress*1.2,.12,.5);photo(0,0,0,w,h);ctx.save();ctx.beginPath();ctx.rect(split,0,w-split,h);ctx.clip();photo(1,0,0,w,h);ctx.restore();line(split-3*S,0,6*S,h,'#ffffff');tag('BEFORE',w*.05,h*.06);tag('AFTER',w*.95,h*.06,'right');}
  if(layout==='rank'){photo(0,0,0,w,h);const n=Math.max(1,ids.length)-scene.index;ctx.save();ctx.fillStyle=accent;ctx.font=`900 ${Math.min(w,h)*.42}px ${families.anton}`;ctx.textAlign='left';ctx.textBaseline='top';ctx.shadowColor='#000a';ctx.shadowBlur=30*S;ctx.fillText('#'+n,w*.06,h*.05);ctx.restore();}
  if(layout==='quote'){paper('#0b0a09');ctx.save();ctx.globalAlpha=.32;photo(0,0,0,w,h);ctx.restore();const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0b0a09cc');g.addColorStop(.5,'#0b0a0955');g.addColorStop(1,'#0b0a09ee');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.fillStyle=accent;ctx.font=`400 ${Math.min(w,h)*.5}px ${families.playfair}`;ctx.textAlign='center';ctx.textBaseline='top';ctx.globalAlpha=.85;ctx.fillText('\u201C',w*.5,h*.12);ctx.globalAlpha=1;line(w*.42,h*.8,w*.16,2*S,accent);}
  if(layout==='lowerthird'){const y=h*.74;ctx.fillStyle='#000a';ctx.fillRect(0,y-h*.02,w*.62*Math.min(1,scene.time*2.5+.001),h*.16);line(0,y-h*.02,w*.012,h*.16,accent);}
  if(layout==='review'){const g=ctx.createLinearGradient(0,h*.55,0,h);g.addColorStop(0,'#0000');g.addColorStop(1,'#000d');ctx.fillStyle=g;ctx.fillRect(0,h*.55,w,h*.45);}
  if(layout==='vlog'){ctx.save();ctx.strokeStyle='#ffffffcc';ctx.lineWidth=3*S;const m=36*S,c=60*S;for(const [x,y,sx,sy] of [[m,m,1,1],[w-m,m,-1,1],[m,h-m,1,-1],[w-m,h-m,-1,-1]]){ctx.beginPath();ctx.moveTo(x,y+sy*c);ctx.lineTo(x,y);ctx.lineTo(x+sx*c,y);ctx.stroke();}ctx.fillStyle='#ff3b30';ctx.beginPath();ctx.arc(m+30*S,m+80*S,10*S,0,Math.PI*2);ctx.globalAlpha=.5+.5*Math.round((scene.time*2)%1);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle='#fff';ctx.font=`700 ${26*S}px ${families.mono}`;ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText('REC',m+50*S,m+80*S);ctx.restore();}
  if(layout==='neon'){ctx.save();ctx.strokeStyle=accent;ctx.lineWidth=5;ctx.shadowColor=accent;ctx.shadowBlur=25;ctx.strokeRect(w*.09+Math.sin(scene.time)*8,h*.09,w*.82,h*.79);ctx.restore();}
}

function type(ctx,text,x,y,size,font,ink,options,w,h,time){
  if(!text)return;
  const weight=options.weight==='light'?300:options.weight==='regular'?400:700;
  const reveal=options.textMotion==='still'?1:clamp(time/0.7,0,1);
  ctx.save();ctx.translate(x*w,y*h+(options.textMotion==='rise'?(1-reveal)*70:options.textMotion==='float'?Math.sin(time*1.8)*14:0));
  if(options.textMotion==='pop'){const s=.75+.25*(1-Math.pow(1-reveal,3));ctx.scale(s,s);}
  ctx.globalAlpha*=options.opacity??1;ctx.globalAlpha*=options.textMotion==='typewriter'?1:reveal;
  ctx.rotate((options.rotation||0)*Math.PI/180);
  ctx.font=`${options.italic?'italic ':''}${weight} ${size}px ${families[font]||families.sans}`;
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink;
  if('letterSpacing'in ctx)ctx.letterSpacing=`${options.spacing||0}px`;
  const lines=[];
  const content=options.textMotion==='typewriter'?text.slice(0,Math.ceil(text.length*clamp(time/1.3,0,1))):text;
  for(const paragraph of content.split('\n')){
    let line='';for(const word of paragraph.split(' ')){
      const candidate=line?line+' '+word:word;
      if(ctx.measureText(candidate).width>w*.84&&line){lines.push(line);line=word;}else line=candidate;
    }lines.push(line);
  }
  const lineHeight=size*(options.lineHeight||1.04),effect=options.textEffect||'shadow';
  if(effect==='glow'){ctx.shadowColor=ink;ctx.shadowBlur=32;}
  if(effect==='shadow'){ctx.shadowColor='#000b';ctx.shadowBlur=18;ctx.shadowOffsetY=5;}
  for(let i=0;i<lines.length;i++){
    const text=lines[i],top=(i-(lines.length-1)/2)*lineHeight;
    if(effect==='highlight'){ctx.save();ctx.fillStyle='#111d';const rw=Math.min(w*.9,ctx.measureText(text).width+40);ctx.fillRect(-rw/2,top-size*.55,rw,size*1.12);ctx.restore();}
    if(effect==='outline'){ctx.lineWidth=Math.max(2,size*.025);ctx.strokeStyle=ink;ctx.strokeText(text,0,top,w*.86);}
    else if(effect==='chrome'){
      const gradient=ctx.createLinearGradient(0,top-size/2,0,top+size/2);gradient.addColorStop(0,'#fff');gradient.addColorStop(.42,'#f5f8ef');gradient.addColorStop(.48,'#6d7a73');gradient.addColorStop(.57,'#d0d8d1');gradient.addColorStop(1,'#fff');ctx.fillStyle=gradient;ctx.fillText(text,0,top,w*.86);
    }else ctx.fillText(text,0,top,w*.86);
  }
  ctx.restore();
}

export function drawPost(ctx,post,media,time=0,{clean=true}={}){
  const {width:w,height:h}=ctx.canvas;
  ctx.save();ctx.clearRect(0,0,w,h);ctx.fillStyle='#101517';ctx.fillRect(0,0,w,h);
  const scene=sceneAt(post,time),id=post.photoIds[scene.index],item=media.get(id),settings=post.clipSettings?.[id];
  ctx.filter=`brightness(${post.brightness??1})`;
  composition(ctx,post,media,scene,w,h);ctx.filter='none';
  const transition=clamp((scene.progress-.82)/.18,0,1);
  if(post.photoIds.length>1&&transition>0){
    const nextId=post.photoIds[scene.next],next=media.get(nextId);ctx.save();
    if(post.transition==='fade'||post.transition==='zoom')ctx.globalAlpha=transition;
    if(post.transition==='wipe'){ctx.beginPath();ctx.rect(0,0,w*transition,h);ctx.clip();}
    if(post.transition==='shutter'){ctx.beginPath();for(let y=0;y<12;y++)ctx.rect(0,y*h/12,w,h/12*transition);ctx.clip();}
    if(post.transition==='slide')ctx.translate(w*(1-transition),0);
    if(post.transition!=='cut'){
      ctx.filter=`brightness(${post.brightness??1})`;
      composition(ctx,post,media,{...scene,index:scene.next,progress:0,time:0},w,h);ctx.filter='none';
    }ctx.restore();
  }
  // Effects are drawn into the same canvas that is exported.
  const active=time>=(post.effectStart||0)&&time<=(post.effectEnd??scene.total);
  if(active){
    ctx.save();ctx.globalAlpha=post.effectStrength??1;
    if(post.effect==='light-leak'){
      ctx.save();ctx.globalCompositeOperation='screen';let g=ctx.createLinearGradient(0,0,w,h*.6);g.addColorStop(0,'#ff843477');g.addColorStop(.5,'#ffb58622');g.addColorStop(1,'#0000');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.restore();
    }
    if(post.effect==='warm'||post.effect==='cool'){ctx.fillStyle=post.effect==='warm'?'#ffa9412a':'#376ac62e';ctx.fillRect(0,0,w,h);}
    if(post.effect==='mono'){ctx.save();ctx.globalCompositeOperation='saturation';ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.restore();}
    if(post.effect==='lightning'){
      ctx.save();ctx.globalAlpha*=.6+.25*Math.sin(time*4);ctx.strokeStyle='#d4f7ff';ctx.lineWidth=4;ctx.shadowColor='#78dbff';ctx.shadowBlur=30;
      for(const side of [.13,.86]){ctx.beginPath();for(let i=0;i<15;i++){const x=w*(side+Math.sin(i*4.2+Math.floor(time*4))*.045),y=h*(.1+i*.052);i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}ctx.restore();
    }
    if(post.effect==='sparkles'){ctx.save();ctx.fillStyle='#fff5d2';for(let i=0;i<18;i++){const x=((i*137.3+time*7)%1080)/1080*w,y=((i*283.7-time*12+19200)%1920)/1920*h,r=2+Math.sin(i+time*2)*1.4;ctx.globalAlpha=(post.effectStrength??1)*(.5+Math.sin(time*2+i)*.4);ctx.beginPath();ctx.ellipse(x,y,r,r*3,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(x,y,r*3,r,0,0,Math.PI*2);ctx.fill();}ctx.restore();}
    if(post.effect==='film'){ctx.save();ctx.fillStyle='#ffefcc0d';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#fff2';ctx.lineWidth=1;for(let i=0;i<8;i++){const x=(i*151+Math.floor(time*2)*7)%w;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}ctx.restore();}
    if(post.effect==='frame'){ctx.strokeStyle=post.accent||'#eee';ctx.lineWidth=3;ctx.strokeRect(40,50,w-80,h-100);}
    ctx.restore();
  }
  if(!['polaroid','contact','ticket','letter','scrapbook','newspaper','gallery','minimal'].includes(post.layout)){const shade=ctx.createLinearGradient(0,0,0,h);shade.addColorStop(0,'#0004');shade.addColorStop(.4,'#0000');shade.addColorStop(1,'#0005');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);}
  const textTime=post.textMotion==='still'?100:scene.time;
  type(ctx,post.title,post.textX??.5,post.textY??.43,148*(post.textSize||1)*(Math.min(w,h)/1080),post.font,post.ink,{...post,textEffect:post.textEffect||(post.effect==='chrome'?'chrome':'shadow')},w,h,textTime);
  for(const layer of post.layers||[]){if(time<(layer.start||0)||time>(layer.end??scene.total))continue;type(ctx,String(layer.text||'').replace(/\{n\}/g,String(scene.index+1)).replace(/\{total\}/g,String(post.photoIds.length)),layer.x??.5,layer.y??.65,(layer.size||60)*Math.min(w,h)/1080,layer.font||post.font,layer.ink||post.ink,{...post,...layer,textEffect:layer.textEffect||'shadow',textMotion:layer.motion||'still'},w,h,time-(layer.start||0));}
  if(!clean){ctx.fillStyle='#ffffffa0';ctx.font=`18px ${families.mono}`;ctx.textAlign='center';ctx.fillText('POST ROULETTE',w/2,h-65);}
  ctx.restore();return scene;
}
