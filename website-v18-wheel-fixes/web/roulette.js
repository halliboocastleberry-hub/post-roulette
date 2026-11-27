import {templates,PhotoBag,makePost,makePhotoPost,makeAutoCut,sceneAt,clipDurations,recipeFromPost,sanitizeRecipe,layouts} from './roulette-core.mjs';
import {createWheel,createIdleWheel,contentIdea} from './wheel.js';
import {createFeed} from './feed.js';
import {drawPost,dimensions} from './roulette-render.mjs';
import * as store from './roulette-store.mjs';
import {decodePhoto,selectionSnapshot} from './roulette-media.mjs';
import {createCommunity} from './roulette-community.mjs';

const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)];
const copy=v=>JSON.parse(JSON.stringify(v));
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=prefix=>prefix+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
const sampleFiles=['neon','arcade','city'];
const media=new Map(),bag=new PhotoBag(),templateBag=new PhotoBag(),canvas=$('postCanvas'),ctx=canvas.getContext('2d',{alpha:false});
let creationMode='photo',community,importToken='',persisting=Promise.resolve();
let pool=[],drafts=[],recipes=[],post,templateIndex=0,view='spin',tool='text',time=0,playing=true,importing=false,exporting=false,exportResult=null,undo=[],redo=[],selectedLayer='title',storageOK=true;
let lastFrame=0,toastTimer,saveTimer,renderFailed=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');

function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),5000);}
function show(id,modal=true){for(const d of all('dialog[open]'))d.close();const d=$(id);modal?d.showModal():d.show();if(id==='editorSheet')document.body.classList.add('editing');else document.body.classList.remove('editing');}
function closeSheets(){for(const d of all('dialog[open]'))d.close();document.body.classList.remove('editing');}
all('[data-close]').forEach(b=>b.addEventListener('click',closeSheets));
all('dialog').forEach(d=>{d.addEventListener('close',()=>{if(d.id==='editorSheet')document.body.classList.remove('editing');});d.addEventListener('click',e=>{if(e.target===d&&e.clientY<d.getBoundingClientRect().top)closeSheets();});});
const catalog=()=>[...new Map([...templates,...recipes,...(community?.recipes()||[])].map(t=>[t.id,t])).values()];
const ownPool=()=>pool.filter(m=>m.enabled!==false);
const activePool=()=>pool.length?ownPool():[...media.values()].filter(m=>m.sample);
const total=()=>clipDurations(post).reduce((a,b)=>a+b,0);

function loadImage(url){return new Promise((resolve,reject)=>{const el=new Image();const timer=setTimeout(()=>{el.onload=null;el.onerror=null;el.src='';reject(new Error('This photo took too long to open. Try a JPEG or PNG saved on your phone.'));},20000);el.onload=()=>{clearTimeout(timer);resolve(el);};el.onerror=()=>{clearTimeout(timer);reject(new Error('This photo format could not open. Try a JPEG or PNG copy.'));};el.src=url;});}
function loadVideo(url){return new Promise((resolve,reject)=>{const el=document.createElement('video');el.preload='auto';el.muted=true;el.playsInline=true;el.src=url;const timer=setTimeout(()=>{el.src='';reject(new Error('This clip took too long to open. Try a shorter MP4.'));},20000);el.onloadeddata=()=>{clearTimeout(timer);resolve(el);};el.onerror=()=>{clearTimeout(timer);reject(new Error('This video format could not open. Try an MP4.'));};el.load();});}
async function hydrate(item){const url=URL.createObjectURL(item.blob);try{const element=item.kind==='video'?await loadVideo(url):await loadImage(url);const value={...item,url,element};media.set(item.id,value);return value;}catch(e){URL.revokeObjectURL(url);throw e;}}
function checkpoint(){undo.push(copy(post));if(undo.length>60)undo.shift();redo=[];$('undo').disabled=false;}
function change(patch,history=true){if(!post)return;if(history)checkpoint();Object.assign(post,patch,{updatedAt:Date.now()});renderUI(false);}
function selected(){return selectedLayer==='title'?{text:post.title,font:post.font,ink:post.ink,size:post.textSize,weight:post.weight,textEffect:post.textEffect}:post.layers.find(l=>l.id===selectedLayer);}
function editSelected(patch,history=true){if(selectedLayer==='title'){const p={...patch};if('text'in p){p.title=p.text;delete p.text;}if('size'in p){p.textSize=p.size;delete p.size;}change(p,history);}else change({layers:post.layers.map(l=>l.id===selectedLayer?{...l,...patch}:l)},history);}
function chooseTemplate(index,first){const c=catalog();templateIndex=(index+c.length)%c.length;const t=c[templateIndex];let items=activePool();if(!items.length)return;try{post=creationMode==='photo'?makePhotoPost(t,items,first||bag.next(items.filter(m=>m.kind!=='video').map(m=>m.id))):makeAutoCut(t,items);}catch(e){toast(e.message);return;}time=0;undo=[];redo=[];selectedLayer='title';playing=true;resize();renderUI();}
function resize(){const [w,h]=dimensions(post?.ratio);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}canvas.style.aspectRatio=`${w}/${h}`;}
function syncVideos(scene){for(const [id,m]of media){if(m.kind!=='video')continue;const active=id===post.photoIds[scene.index]||id===post.photoIds[scene.next]&&scene.progress>.8;const setting=post.clipSettings?.[id]||{};if(active){const target=(setting.trim||0)+(id===post.photoIds[scene.index]?scene.time:0);if(Math.abs(m.element.currentTime-target)>.22)m.element.currentTime=Math.min(Math.max(0,target),Math.max(0,m.duration-.04));if(playing&&!reduced.matches)m.element.play().catch(()=>{});else m.element.pause();}else m.element.pause();}}
function renderFrame(timestamp){const dt=lastFrame?Math.min(.08,(timestamp-lastFrame)/1000):0;lastFrame=timestamp;if(post&&!exporting&&view!=='templates'){if(playing&&!reduced.matches&&!document.hidden)time=(time+dt)%total();try{const scene=sceneAt(post,time);syncVideos(scene);drawPost(ctx,post,media,time);all('#sceneSteps button span').forEach((s,i)=>s.style.transform=`scaleX(${i<scene.index?1:i===scene.index?scene.progress:0})`);if($('playhead'))$('playhead').value=String(time);if($('timeReadout'))$('timeReadout').textContent=`${time.toFixed(1)} / ${total().toFixed(1)}s`;}catch(e){if(!renderFailed){renderFailed=true;toast('The preview could not draw this file. Try another photo.');console.error(e);}}}requestAnimationFrame(renderFrame);}

function renderUI(renderTools=true){if(!post)return;queueMicrotask(syncWheelHome);{const c=$('captionLine');if(c){c.textContent=post.caption?'“'+post.caption+'”':'';c.hidden=!post.caption;}}const template=catalog().find(t=>t.id===post.templateId);$('templateName').textContent=post.name;$('templateTag').textContent=template?.tag||'Your original look, ready for another story.';$('templatePosition').textContent=`${String(templateIndex+1).padStart(2,'0')} / ${String(catalog().length).padStart(2,'0')}`;$('postTiming').textContent=`${total().toFixed(0)} SEC · ${post.photoIds.length} ${post.photoIds.some(id=>media.get(id)?.kind==='video')?(post.photoIds.length===1?'CLIP':'CLIPS'):(post.photoIds.length===1?'PHOTO':'PHOTOS')}`;
  const sample=post.photoIds.some(id=>media.get(id)?.sample);$('sourceBadge').textContent=sample?'SAMPLE TEMPLATE':creationMode==='photo'?'ROULETTE':'YOUR MOMENTS · AUTO CUT';$('spinLabel').textContent=creationMode==='photo'?(ownPool().length?'Spin the wheel':'Spin the sample wheel'):(ownPool().length?'Auto Cut · shuffle template':'Auto Cut a sample');$('poolLabel').textContent=pool.length?`${ownPool().length} selected moments`:'Add your photos to make it yours';$('viewLabel').textContent='YOUR LIFE. REMIXED.';$('draftCount').textContent=drafts.length||'';$('pauseGlyph').textContent=playing?'Ⅱ':'▶';$('pause').setAttribute('aria-label',playing?'Pause motion':'Play motion');$('undo').disabled=!undo.length;$('sceneSteps').innerHTML=post.photoIds.map((id,i)=>`<button data-scene="${i}" aria-label="Preview clip ${i+1}"><span></span></button>`).join('');all('[data-scene]').forEach(b=>b.onclick=()=>{time=clipDurations(post).slice(0,Number(b.dataset.scene)).reduce((a,b)=>a+b,0);});if(renderTools&&$('editorSheet').open)renderTool();}

function picker(input=$('photos')){if(importing||exporting)return;const dialog=document.querySelector('dialog[open]');(dialog||document.body).append(input);input.value='';input.click();}
all('label[for="photos"]').forEach(label=>label.addEventListener('click',event=>{event.preventDefault();picker();}));
function persistMedia(item){const {element,url,...saved}=item;persisting=persisting.then(()=>store.put('media',saved)).catch(()=>{if(storageOK)toast('Your moments are ready, but device storage is unavailable. Export before closing.');storageOK=false;$('photoNote').textContent='Device storage is unavailable. Your selections work in this session; export your finished post before closing.';});return persisting;}
async function importFiles(files){
  const list=selectionSnapshot(files);if(!list.length||exporting)return;
  const token=list.map(f=>f.name+':'+f.size+':'+f.lastModified).join('|');
  if(importing||token===importToken)return;importToken=token;
  if(list.length>60){toast('Choose up to 60 photos or clips at a time.');importToken='';return;}
  importing=true;closeSheets();$('importProgress').hidden=false;
  const success=[],failed=[];
  $('importText').textContent=`Opening ${list.length} selected moments…`;
  await new Promise(resolve=>requestAnimationFrame(resolve));
  try{
    for(let i=0;i<list.length;i++){
      const file=list[i];$('importText').textContent=`Opening ${i+1} of ${list.length} · ${success.length} ready`;
      try{
        const video=file.type.startsWith('video/')||/\.(mov|mp4|webm|m4v)$/i.test(file.name);
        if(!file.size)throw new Error('The file is empty.');
        if(file.size>(video?120:40)*1024*1024)throw new Error('Choose a photo under 40 MB or a clip under 120 MB.');
        let decoded,url;
        if(video){
          url=URL.createObjectURL(file);let element;
          try{element=await loadVideo(url);if(!Number.isFinite(element.duration)||element.duration<.5)throw new Error('Use a clip at least half a second long.');
            const thumbnail=document.createElement('canvas');thumbnail.width=200;thumbnail.height=Math.max(1,Math.round(200*element.videoHeight/element.videoWidth));thumbnail.getContext('2d').drawImage(element,0,0,thumbnail.width,thumbnail.height);
            decoded={kind:'video',blob:file,element,width:element.videoWidth,height:element.videoHeight,duration:element.duration,thumb:thumbnail.toDataURL('image/jpeg',.75)};
          }catch(error){URL.revokeObjectURL(url);throw error;}
        }else{decoded=await decodePhoto(file);url=URL.createObjectURL(decoded.blob);}
        const item={...decoded,id:uid('moment'),url,name:file.name,enabled:true,createdAt:Date.now()};
        media.set(item.id,item);pool.push(item);success.push(item);
        // Show the selection before starting any device-storage operation.
        if(success.length===1){if(creationMode==='photo'&&video)creationMode='autocut';updateModeButtons();chooseTemplate(templateIndex,item.id);}
        renderPhotos();renderUI(false);void persistMedia(item);
      }catch(error){failed.push({name:file.name,message:error.message||'This format could not open. Try a JPEG, PNG, or MP4 copy.'});}
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    if(success.length){chooseTemplate(templateIndex,success[0].id);setView('spin');toast(`${success.length} ${success.length===1?'moment':'moments'} added. ${creationMode==='autocut'?'Your first cut is ready.':'Your photo post is ready.'}${failed.length?' '+failed.length+' could not open.':''}`);}
    else{toast('No files could open. See the file details and try a JPEG, PNG, or MP4 copy.');show('photosSheet');}
    $('importErrors').hidden=!failed.length;$('importErrorList').innerHTML=failed.map(f=>`<li>${safe(f.name)}: ${safe(f.message)}</li>`).join('');
    $('importSummary').textContent=`${success.length} added${failed.length?' · '+failed.length+' could not open':''}. ${ownPool().length} selected moments in your mix.`;
  }finally{importing=false;importToken='';$('importProgress').hidden=true;for(const input of [$('photos'),$('photosFallback')])input.value='';renderUI();}
  return success;
}
for(const input of [$('photos'),$('photosFallback')]){
  const capture=()=>{const files=selectionSnapshot(input.files);if(files.length)void importFiles(files);};
  input.addEventListener('input',capture);input.addEventListener('change',capture);
  input.addEventListener('cancel',()=>toast('No new files selected. Your mix is still here.'));
}
function updateModeButtons(){all('[data-creation]').forEach(b=>{const active=b.dataset.creation===creationMode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});}
all('[data-creation]').forEach(button=>button.onclick=()=>{if(importing||exporting)return;const next=button.dataset.creation;if(next==='photo'&&!activePool().some(m=>m.kind!=='video')){toast('Add a photo to use Photo spin. Auto Cut can use your video clips.');return;}creationMode=next;if(next==='photo')wheelHome=true;updateModeButtons();chooseTemplate(templateIndex);syncWheelHome();});
// The wheel: photos and videos load into the pockets, it spins, and the ball picks your next post.
const wheel=createWheel($('wheelStage'));
let spinning=false,askedWhatToSpin=false,wheelHome=true;
const homeWheel=$('homeWheel')?createIdleWheel($('homeWheel').querySelector('canvas'),{onTap:()=>spin()}):null;
function syncWheelHome(){if(!homeWheel)return;const on=view==='spin'&&creationMode==='photo'&&wheelHome;$('app').classList.toggle('wheel-home',on);$('homeWheel').hidden=!on;if(on){void homeWheel.show(activePool());if(!spinning)$('spinLabel').textContent=ownPool().length?'Spin my camera roll':'Spin the sample wheel';}else homeWheel.hide();}
function spinPost(t,item){
  if(item.kind!=='video')return makePhotoPost(t,activePool(),item.id);
  const duration=Math.min(6,Math.max(.5,item.duration||6)),p=makePost({...t,slots:1,duration},[item],item.id);
  p.photoIds=[item.id];p.clipSettings={[item.id]:{duration,trim:0}};p.creationMode='photo';return p;
}
function showIdea(item){const idea=contentIdea(item);$('ideaText').textContent=idea.hint+' Caption: “'+idea.caption+'”';$('ideaCard').hidden=false;$('useIdea').onclick=()=>{change({caption:idea.caption});$('ideaCard').hidden=true;toast('Caption added. Edit it any time in the studio.');};}
$('closeIdea').onclick=()=>{$('ideaCard').hidden=true;};
async function wheelSpin(){
  if(spinning||importing||exporting)return;
  const items=activePool();if(!items.length){show('spinChoice');return;}
  if(!pool.length&&!askedWhatToSpin){askedWhatToSpin=true;show('spinChoice');return;}
  spinning=true;$('ideaCard').hidden=true;$('spin').disabled=true;wheelHome=false;syncWheelHome();document.querySelectorAll('.toast.visible').forEach(t=>t.classList.remove('visible'));
  try{
    const id=bag.next(items.map(m=>m.id)),winner=await wheel.spin({items,winnerId:id,reduced:reduced.matches,onTick:()=>navigator.vibrate?.(2)});
    const t=catalog()[templateIndex];post=spinPost(t,winner);time=0;undo=[];redo=[];selectedLayer='title';playing=true;resize();renderUI();
    showIdea(winner);
  }catch(e){console.error(e);toast('The wheel needs another spin. Your photos are safe.');}
  finally{spinning=false;$('spin').disabled=false;}
}
$('choiceSelect').onclick=()=>{closeSheets();picker();};
$('choiceRoll').onclick=()=>{$('rollNote').hidden=false;$('choiceRoll').textContent='Select as many as you like';$('choiceRoll').onclick=()=>{closeSheets();picker();};};
$('choiceSamples').onclick=()=>{closeSheets();void wheelSpin();};
async function spin(shuffleOnly=false){
  if(importing||exporting)return;
  if(!shuffleOnly&&creationMode==='photo')return wheelSpin();
  const items=activePool();if(!items.length){picker();return;}
  $('spinReveal').hidden=false;$('spin').disabled=true;$('shuffleLook').disabled=true;
  const choosingLook=shuffleOnly||creationMode==='autocut';
  $('spinMessage').innerHTML=choosingLook?'A new look.<br>Your moments.':'Your next post<br>is in here.';
  document.querySelector('#spinReveal .eyebrow').textContent=choosingLook?'SHUFFLING YOUR CREATIVE STARTING POINT':'DRAWING FROM YOUR SELECTED PHOTOS';
  $('revealCards').innerHTML=items.slice(0,6).map((m,i)=>`<img class="reel-photo" src="${safe(m.thumb||m.url)}" alt="" style="--delay:${i*-.19}s">`).join('');
  await new Promise(resolve=>setTimeout(resolve,reduced.matches?80:850));
  try{
    let index=templateIndex;if(choosingLook){const looks=catalog();for(let attempt=0;attempt<looks.length;attempt++){index=looks.findIndex(t=>t.id===templateBag.next(looks.map(t=>t.id)));if(index!==templateIndex)break;}}
    const photos=items.filter(m=>m.kind!=='video'),id=shuffleOnly?post.photoIds[0]:bag.next(photos.map(m=>m.id));
    chooseTemplate(index,id);navigator.vibrate?.(15);
  }finally{$('spinReveal').hidden=true;$('spin').disabled=false;$('shuffleLook').disabled=false;}
}
$('spin').onclick=()=>void spin();$('shuffleLook').onclick=()=>void spin(true);
$('useSelectedMedia').onclick=()=>{if(!ownPool().length){toast('Choose at least one moment first.');return;}creationMode='autocut';updateModeButtons();closeSheets();setView('spin');chooseTemplate(templateIndex);};
$('pause').onclick=()=>{playing=!playing;renderUI(false);};
function browse(direction){if(exporting)return;chooseTemplate(templateIndex+direction,post.photoIds[0]);canvas.classList.remove('frame-shift');void canvas.offsetWidth;canvas.classList.add('frame-shift');}
$('nextTemplate').onclick=()=>browse(1);$('previousTemplate').onclick=()=>browse(-1);
let swipe=null;
$('stage').addEventListener('pointerdown',e=>{if($('editorSheet').open){const pos=canvasPoint(e);selectedLayer=nearestLayer(pos);checkpoint();swipe={drag:true,x:pos.x,y:pos.y};canvas.setPointerCapture(e.pointerId);renderTool();}else swipe={x:e.clientX,y:e.clientY};});
$('stage').addEventListener('pointermove',e=>{if(!swipe?.drag)return;const p=canvasPoint(e);if(selectedLayer==='title')change({textX:p.x,textY:p.y},false);else editSelected({x:p.x,y:p.y},false);});
$('stage').addEventListener('pointerup',e=>{if(!swipe)return;if(swipe.drag){swipe=null;return;}const dy=e.clientY-swipe.y;if(Math.abs(dy)>65)browse(dy<0?1:-1);swipe=null;});
function canvasPoint(e){const r=canvas.getBoundingClientRect(),contain=innerWidth>=760,s=contain?Math.min(r.width/canvas.width,r.height/canvas.height):Math.max(r.width/canvas.width,r.height/canvas.height);const ox=(r.width-canvas.width*s)/2,oy=(r.height-canvas.height*s)/2;return{x:Math.max(.04,Math.min(.96,(e.clientX-r.left-ox)/s/canvas.width)),y:Math.max(.04,Math.min(.96,(e.clientY-r.top-oy)/s/canvas.height))};}
function nearestLayer(p){let best='title',d=Math.hypot(p.x-post.textX,p.y-post.textY);for(const l of post.layers){const n=Math.hypot(p.x-l.x,p.y-l.y);if(n<d){d=n;best=l.id;}}return best;}
canvas.addEventListener('keydown',e=>{if(!$('editorSheet').open||!e.key.startsWith('Arrow'))return;e.preventDefault();const dx=e.key==='ArrowRight'?.01:e.key==='ArrowLeft'?-.01:0,dy=e.key==='ArrowDown'?.01:e.key==='ArrowUp'?-.01:0;if(selectedLayer==='title')change({textX:Math.min(.96,Math.max(.04,post.textX+dx)),textY:Math.min(.96,Math.max(.04,post.textY+dy))});else{const l=selected();editSelected({x:Math.min(.96,Math.max(.04,l.x+dx)),y:Math.min(.96,Math.max(.04,l.y+dy))});}});
let gridMode=false;
function setView(next){view=next;if(view==='templates')for(const item of media.values())if(item.kind==='video')item.element.pause();closeSheets();$('app').dataset.mode=view;$('templateLibrary').hidden=view!=='templates'||!gridMode;$('reelFeed').hidden=view!=='templates'||gridMode;if(view==='templates'&&!gridMode)feed.show();else feed.hide();$('ideaCard').hidden=true;all('[data-view]').forEach(button=>{const active=button.dataset.view===view;button.classList.toggle('active',active);if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});renderUI();if(view==='templates')community?.render();}
all('[data-view]').forEach(b=>b.onclick=()=>{if(b.dataset.view==='templates')gridMode=false;setView(b.dataset.view);});
// "Use template": pick any number of photos and videos; the look is applied to all of them, in order.
let pendingTemplate=null;
const feed=createFeed($('reelFeed'),{catalog,media,drawPost,makePost,sceneDuration:t=>t.duration||6,
  onUse:t=>{pendingTemplate=t;const f=$('templatePick');f.value='';f.click();},
  onEdit:()=>{location.href='/editor/editor.html';}});
$('templatePick').addEventListener('change',async e=>{const files=selectionSnapshot(e.target.files);if(!files.length||!pendingTemplate)return;const t=pendingTemplate;pendingTemplate=null;const added=await importFiles(files);if(!added?.length)return;
  creationMode='autocut';updateModeButtons();templateIndex=Math.max(0,catalog().findIndex(x=>x.id===t.id));
  try{post=makeAutoCut(t,added);}catch(err){toast(err.message);return;}time=0;undo=[];redo=[];selectedLayer='title';playing=true;resize();setView('spin');renderUI();toast(`${t.name} is ready with your ${added.length} ${added.length===1?'moment':'moments'}.`);});
$('gridTemplates').onclick=()=>{gridMode=true;setView('templates');};
function openStudio(){show('editorSheet',false);renderTool();}
$('openStudio').onclick=openStudio;$('editPost').onclick=openStudio;
$('openPhotos').onclick=()=>{renderPhotos();show('photosSheet');};
function renderPhotos(){$('photoGrid').innerHTML=pool.length?pool.map(m=>`<div class="photo-tile ${m.enabled===false?'excluded':''}"><img src="${safe(m.thumb)}" alt="${safe(m.name)}">${m.kind==='video'?'<span class="clip-badge">CLIP · '+m.duration.toFixed(1)+'s</span>':''}<button data-toggle-photo="${safe(m.id)}" aria-label="${m.enabled===false?'Include':'Exclude'} ${safe(m.name)}" aria-pressed="${m.enabled!==false}">${m.enabled===false?'+':'✓'}</button><button class="remove-photo" data-remove-photo="${safe(m.id)}" aria-label="Remove ${safe(m.name)}">×</button></div>`).join(''):'<p class="empty-message">Your next post is already in your camera roll. Add a few photos to start.</p>';all('[data-toggle-photo]').forEach(b=>b.onclick=async()=>{const m=pool.find(m=>m.id===b.dataset.togglePhoto);m.enabled=m.enabled===false;try{const{element,url,...saved}=m;await store.put('media',saved);}catch{toast('This selection is temporary; device storage is unavailable.');}renderPhotos();renderUI(false);});all('[data-remove-photo]').forEach(b=>b.onclick=async()=>{const id=b.dataset.removePhoto;if(drafts.some(d=>d.photoIds.includes(id))){toast('This photo is used in a saved draft. Delete that draft first.');return;}try{await store.remove('media',id);}catch{toast('The photo could not be removed from device storage.');return;}const m=media.get(id);if(m?.url.startsWith('blob:'))URL.revokeObjectURL(m.url);media.delete(id);pool=pool.filter(m=>m.id!==id);if(post.photoIds.includes(id))chooseTemplate(templateIndex);renderPhotos();renderUI(false);});}

function label(text,control){return `<label class="control-label">${text}</label>${control}`;}
function chips(options,key,value){return `<div class="chip-row">${options.map(([id,name])=>`<button data-key="${key}" data-value="${safe(id)}" class="${value===id?'active':''}" aria-pressed="${value===id}">${safe(name)}</button>`).join('')}</div>`;}
function range(id,text,value,min,max,step=1){return `<label class="control-label" for="${id}">${text}<output id="${id}Value">${Number(value).toFixed(step<1?1:0)}</output></label><input class="slider" id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}">`;}
function renderTool(){const l=selected()||selectedLayer==='title'&&selected();if(!l){selectedLayer='title';return renderTool();}const body=$('toolBody');
  if(tool==='text')body.innerHTML=label('WORDS ON YOUR POST',`<textarea class="text-input" id="headline" maxlength="500" aria-label="Text on your post">${safe(l.text)}</textarea>`)+chips([['sans','Modern'],['serif','Editorial'],['script','Script'],['mono','Typewriter']],'font',l.font)+chips([['light','Slim'],['regular','Regular'],['bold','Bold']],'weight',l.weight||'bold')+range('textSize','TEXT SIZE',l.size||1,selectedLayer==='title'?.3:25,selectedLayer==='title'?1.5:180,selectedLayer==='title'?.05:1)+`<div class="color-row">${['#ffffff','#f0e5cc','#c5ff63','#ee553e','#77dbdf','#f29b9b'].map(c=>`<button data-color="${c}" style="background:${c}" aria-label="Text color ${c}" class="${l.ink===c?'active':''}"></button>`).join('')}<input type="color" id="customColor" aria-label="Custom text color" value="${/^#[0-9a-f]{6}$/i.test(l.ink)?l.ink:'#ffffff'}"></div>`+`<div class="chip-row"><button id="addText">＋ Add text</button><button id="addSticker">✦ Add sparkle</button>${selectedLayer!=='title'?'<button id="deleteText">Remove layer</button>':''}</div>`+label('LAYERS',chips([['title','Headline'],...post.layers.map(l=>[l.id,l.text.slice(0,16)||'Text'])],'layer',selectedLayer));
  if(tool==='effects')body.innerHTML=label('COMPOSITION',chips(layouts.map(id=>[id,id.replaceAll('-',' ')]),'layout',post.layout||'full'))+range('brightness','LIGHTEN / DARKEN',post.brightness??1,.5,1.5,.05)+range('effectStrength','EFFECT STRENGTH',post.effectStrength??1,0,1,.05)+`<label class="control-label" for="accentColor">ACCENT COLOR<input type="color" id="accentColor" value="${post.accent}"></label>`+label('TEXT FINISH',chips([['plain','Clean'],['shadow','Shadow'],['outline','Outline'],['glow','Glow'],['highlight','Highlight'],['chrome','Chrome']],'textEffect',l.textEffect||'shadow'))+label('VISUAL EFFECT',chips([['none','Original'],['lightning','Lightning'],['sparkles','Sparkles'],['light-leak','Light leak'],['film','Film'],['frame','Frame'],['warm','Warm'],['cool','Cool'],['mono','B&W']],'effect',post.effect))+range('effectStart','EFFECT START · SEC',post.effectStart||0,0,total(),.1)+range('effectEnd','EFFECT END · SEC',post.effectEnd??total(),.1,total(),.1);
  if(tool==='motion')body.innerHTML=label('PHOTO MOVEMENT',chips([['still','Still'],['push','Push in'],['pan','Pan'],['drift','Float']],'motion',post.motion))+label('WORDS IN MOTION',chips([['still','Still'],['rise','Rise'],['pop','Pop'],['typewriter','Type on'],['float','Float']],'textMotion',post.textMotion))+label('BETWEEN CLIPS',chips([['fade','Dissolve'],['zoom','Zoom'],['wipe','Wipe'],['shutter','Shutter'],['slide','Slide'],['cut','Cut']],'transition',post.transition));
  if(tool==='timeline'){
    body.innerHTML=`<div class="timeline">${post.photoIds.map((id,i)=>{const m=media.get(id);return `<div class="timeline-clip"><button data-seek="${i}" aria-label="Preview clip ${i+1}"><img src="${safe(m?.thumb||m?.url)}" alt="Clip ${i+1}"><b>${i+1} · ${clipDurations(post)[i].toFixed(1)}s</b></button><div class="clip-tools"><button data-left="${i}" aria-label="Move clip ${i+1} left">←</button><button data-delete-clip="${i}" aria-label="Remove clip ${i+1}" ${post.photoIds.length===1?'disabled':''}>×</button><button data-right="${i}" aria-label="Move clip ${i+1} right">→</button></div></div>`;}).join('')}</div>`+range('playhead',`PREVIEW <span id="timeReadout">${time.toFixed(1)} / ${total().toFixed(1)}s</span>`,time,0,total()-.01,.01)+label('FRAME',chips([['story','9:16 Story'],['feed','4:5 Feed'],['square','1:1 Square']],'ratio',post.ratio))+range('duration','TOTAL DURATION · SEC',total(),3,90,1)+`<div class="chip-row"><button id="appendClip">＋ Add a clip</button><button id="cropPhoto">Crop this clip</button></div><div id="clipSettings"></div>`;
  }
  if(tool==='caption')body.innerHTML=label('CAPTION',`<textarea class="text-input" id="caption" maxlength="2200" aria-label="Post caption">${safe(post.caption)}</textarea>`)+`<div class="chip-row"><button id="suggestCaption">New caption idea</button><button id="copyCaption">Copy caption</button></div><p class="quiet">Caption ideas are built-in prompts. You choose the final words before sharing.</p>`;
  all('[data-key]').forEach(b=>b.onclick=()=>{const{key,value}=b.dataset;if(key==='layer'){selectedLayer=value;renderTool();return;}if(['font','weight','textEffect'].includes(key))editSelected({[key]:value});else {change({[key]:value});if(key==='ratio')resize();}if(key==='textMotion'||key==='motion'){time=0;playing=true;}renderTool();});
  if($('headline'))$('headline').oninput=e=>editSelected({text:e.target.value});
  if($('textSize'))$('textSize').oninput=e=>{editSelected({size:Number(e.target.value)});$('textSizeValue').textContent=Number(e.target.value).toFixed(1);};
  all('[data-color]').forEach(b=>b.onclick=()=>{editSelected({ink:b.dataset.color});renderTool();});if($('customColor'))$('customColor').oninput=e=>editSelected({ink:e.target.value});
  if($('addText'))$('addText').onclick=()=>{const layer={id:uid('layer'),text:'Your words here',x:.5,y:.63,size:60,font:'sans',ink:'#ffffff',weight:'regular'};change({layers:[...post.layers,layer]});selectedLayer=layer.id;renderTool();};
  if($('addSticker'))$('addSticker').onclick=()=>{const l={id:uid('layer'),text:'✦',x:.8,y:.3,size:140,font:'sans',ink:post.accent};change({layers:[...post.layers,l]});selectedLayer=l.id;renderTool();};
  if($('deleteText'))$('deleteText').onclick=()=>{change({layers:post.layers.filter(l=>l.id!==selectedLayer)});selectedLayer='title';renderTool();};
  for(const id of ['brightness','effectStrength'])if($(id))$(id).oninput=e=>{change({[id]:Number(e.target.value)});$(id+'Value').textContent=Number(e.target.value).toFixed(2);};if($('accentColor'))$('accentColor').oninput=e=>change({accent:e.target.value});
  for(const id of ['effectStart','effectEnd'])if($(id))$(id).oninput=e=>{let value=Number(e.target.value);if(id==='effectStart')value=Math.min(value,(post.effectEnd??total())-.1);else value=Math.max(value,(post.effectStart||0)+.1);change({[id]:value});$(id+'Value').textContent=value.toFixed(1);};
  if($('duration'))$('duration').oninput=e=>{change({duration:Number(e.target.value),clipSettings:Object.fromEntries(Object.entries(post.clipSettings||{}).map(([id,s])=>[id,{...s,duration:undefined}])),effectEnd:undefined});$('durationValue').textContent=e.target.value;};
  if($('playhead'))$('playhead').oninput=e=>{time=Number(e.target.value);playing=false;};
  all('[data-seek]').forEach(b=>b.onclick=()=>{time=clipDurations(post).slice(0,Number(b.dataset.seek)).reduce((a,b)=>a+b,0);playing=false;renderClipSettings(Number(b.dataset.seek));});
  const move=(i,j)=>{if(j<0||j>=post.photoIds.length)return;const a=[...post.photoIds];[a[i],a[j]]=[a[j],a[i]];change({photoIds:a});renderTool();};all('[data-left]').forEach(b=>b.onclick=()=>move(Number(b.dataset.left),Number(b.dataset.left)-1));all('[data-right]').forEach(b=>b.onclick=()=>move(Number(b.dataset.right),Number(b.dataset.right)+1));all('[data-delete-clip]').forEach(b=>b.onclick=()=>{if(post.photoIds.length>1){change({photoIds:post.photoIds.filter((_,i)=>i!==Number(b.dataset.deleteClip))});renderTool();}});
  if($('appendClip'))$('appendClip').onclick=()=>{const m=ownPool().find(m=>!post.photoIds.includes(m.id));if(m){change({photoIds:[...post.photoIds,m.id]});renderTool();}else{toast('Add another photo or clip to your mix first.');picker();}};
  if($('cropPhoto'))$('cropPhoto').onclick=()=>renderClipSettings(sceneAt(post,time).index);
  if($('caption'))$('caption').oninput=e=>change({caption:e.target.value});
  if($('copyCaption'))$('copyCaption').onclick=()=>navigator.clipboard.writeText(post.caption).then(()=>toast('Caption copied.')).catch(()=>toast('Select your caption above and choose Copy.'));
  if($('suggestCaption'))$('suggestCaption').onclick=()=>{const ideas=['Some moments deserve to leave the camera roll. ✨','A little more of what makes life feel good.','Life lately. Keeping the good parts.','Consider this your sign to make the memory.','The everyday deserves a little spotlight.'];change({caption:ideas[Math.floor(Math.random()*ideas.length)]});renderTool();};
}
function renderClipSettings(index){const id=post.photoIds[index],m=media.get(id),s=post.clipSettings?.[id]||{};$('clipSettings').innerHTML=range('clipLength',`CLIP ${index+1} LENGTH · SEC`,clipDurations(post)[index],.5,m?.kind==='video'?Math.min(30,m.duration-(s.trim||0)):15,.1)+range('photoZoom','ZOOM',s.zoom||1,1,2.5,.05)+range('panX','LEFT / RIGHT',s.panX||0,-1,1,.05)+range('panY','UP / DOWN',s.panY||0,-1,1,.05)+(m?.kind==='video'?range('trim','VIDEO START · SEC',s.trim||0,0,Math.max(0,m.duration-.5),.1):'')+`<div class="chip-row"><button id="flipClip">Flip</button></div>`;
  const set=(key,value)=>change({clipSettings:{...post.clipSettings,[id]:{...post.clipSettings?.[id],[key]:value}}});for(const[k,key]of [['clipLength','duration'],['photoZoom','zoom'],['panX','panX'],['panY','panY'],['trim','trim']])if($(k))$(k).oninput=e=>{const v=Number(e.target.value);set(key,v);$(k+'Value').textContent=v.toFixed(1);if(key==='trim'&&m.kind==='video'){const current=post.clipSettings[id]?.duration||post.duration/post.photoIds.length;set('duration',Math.min(current,m.duration-v));}};$('flipClip').onclick=()=>set('flip',!post.clipSettings?.[id]?.flip);
}
all('[data-tool]').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;all('[data-tool]').forEach(a=>a.classList.toggle('active',a===b));renderTool();});
$('undo').onclick=()=>{if(!undo.length)return;redo.push(copy(post));post=undo.pop();resize();renderUI();};

async function saveDraft(){if(post.photoIds.some(id=>media.get(id)?.sample)){toast('Add your own photos before saving a post.');picker();return false;}try{for(const id of post.photoIds){const m=media.get(id);const{element,url,...saved}=m;await store.put('media',saved);}const small=document.createElement('canvas');small.width=240;small.height=Math.round(240*canvas.height/canvas.width);drawPost(ctx,post,media,time);small.getContext('2d').drawImage(canvas,0,0,small.width,small.height);const saved={...copy(post),thumb:small.toDataURL('image/jpeg',.78),updatedAt:Date.now()};await store.put('drafts',saved);drafts=[saved,...drafts.filter(d=>d.id!==saved.id)];storageOK=true;renderUI(false);toast('Draft saved on this device.');return true;}catch(e){toast('Draft could not save. Export your post before closing.');return false;}}
$('keep').onclick=()=>void saveDraft();$('saveEdited').onclick=()=>void saveDraft();
function renderDrafts(){$('draftList').innerHTML=drafts.length?drafts.map(d=>`<div class="draft-card"><button class="draft-item" data-draft="${safe(d.id)}"><img src="${safe(d.thumb)}" alt=""><span>${safe(d.name)}</span></button><button class="delete-draft" data-delete-draft="${safe(d.id)}" aria-label="Delete ${safe(d.name)} draft">Delete draft</button></div>`).join(''):'<p class="empty-message">Keep a post you love. It will be waiting here.</p>';all('[data-draft]').forEach(b=>b.onclick=()=>{wheelHome=false;const d=drafts.find(d=>d.id===b.dataset.draft);if(d.photoIds.some(id=>!media.has(id))){toast('A photo in this draft could not open. Restore its backup or add it again.');return;}post=copy(d);creationMode=post.creationMode||'autocut';updateModeButtons();setView('spin');time=0;undo=[];templateIndex=Math.max(0,catalog().findIndex(t=>t.id===post.templateId));closeSheets();resize();renderUI();});all('[data-delete-draft]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this saved draft? Your photos stay in the mix.'))return;try{await store.remove('drafts',b.dataset.deleteDraft);drafts=drafts.filter(d=>d.id!==b.dataset.deleteDraft);renderDrafts();renderUI(false);}catch{toast('The draft could not be deleted.');}});}
$('openDrafts').onclick=()=>{renderDrafts();show('draftsSheet');};
$('openMenu').onclick=()=>show('menuSheet');
$('saveRecipe').onclick=()=>community.openRecipe();$('saveTemplateEdited').onclick=()=>community.openRecipe();
$('confirmRecipe').onclick=async()=>{const name=$('recipeName').value.trim();if(!name){$('recipeName').focus();return;}const recipe=sanitizeRecipe(recipeFromPost(post,name.slice(0,45)));recipe.id=uid('custom');try{await store.put('recipes',recipe);recipes.push(recipe);closeSheets();renderUI();community.render();toast('Template saved. Reuse it with a new mix of photos.');}catch{toast('Your template could not save. Please export a template file.');}};
$('browseSavedTemplates').onclick=()=>{setView('templates');community.open('mine');};

function videoMime(){if(!('MediaRecorder'in window)||!canvas.captureStream)return null;return ['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function prepareResult(blob,name){const preview=$('exportPreview');preview.pause();preview.removeAttribute('src');preview.hidden=true;if(exportResult)URL.revokeObjectURL(exportResult.url);exportResult={blob,name,url:URL.createObjectURL(blob)};if(blob.type.startsWith('video/')){preview.src=exportResult.url;preview.hidden=false;preview.load();}$('downloadResult').href=exportResult.url;$('downloadResult').download=name;$('downloadResult').hidden=false;$('shareResult').hidden=!(navigator.canShare&&navigator.canShare({files:[new File([blob],name,{type:blob.type})]}));$('exportStatus').textContent='Your post is ready. Save it or open your sharing options.';}
$('openExport').onclick=()=>{show('exportSheet');const mime=videoMime();$('exportVideo').disabled=!mime;$('videoFormat').textContent=mime?`${total().toFixed(0)} seconds · ${mime.includes('mp4')?'MP4':'WebM'} · no music`:'Video recording is unavailable in this browser. Photo export is available.';$('exportStatus').textContent='';};
$('exportPhoto').onclick=async()=>{if(exporting)return;try{drawPost(ctx,post,media,time);const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Photo could not export.')),'image/jpeg',.96));prepareResult(blob,'Post-Roulette-'+Date.now()+'.jpg');}catch(e){$('exportStatus').textContent=e.message;}};
$('exportVideo').onclick=async()=>{const mime=videoMime();if(!mime||exporting)return;exporting=true;$('exportVideo').disabled=true;$('exportPhoto').disabled=true;$('downloadResult').hidden=true;$('shareResult').hidden=true;const previousTime=time,previousPlaying=playing;playing=false;let stream,recorder,wake,timer,frame,aborted=false;
  try{wake=await navigator.wakeLock?.request('screen').catch(()=>null);stream=canvas.captureStream(30);const chunks=[];recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8_000_000});
    const completed=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=e=>reject(e.error||new Error('Video recording failed.'));recorder.onstop=()=>aborted?reject(new Error('Export paused because the app was closed or hidden. Keep it open and try again.')):resolve(new Blob(chunks,{type:recorder.mimeType||mime}));});
    const visibility=()=>{if(document.hidden&&recorder.state!=='inactive'){aborted=true;recorder.stop();}};document.addEventListener('visibilitychange',visibility);
    const length=Math.min(90,total()),started=performance.now();time=0;drawPost(ctx,post,media,0);recorder.start(250);
    const tick=()=>{if(recorder.state==='inactive')return;const elapsed=(performance.now()-started)/1000;time=Math.min(elapsed,length-.001);const scene=sceneAt(post,time);for(const id of post.photoIds){const m=media.get(id);if(m?.kind==='video'){const isCurrent=id===post.photoIds[scene.index],next=id===post.photoIds[scene.next]&&scene.progress>.8;if(isCurrent||next){const target=(post.clipSettings?.[id]?.trim||0)+(isCurrent?scene.time:0);if(Math.abs(m.element.currentTime-target)>.22)m.element.currentTime=Math.min(target,m.duration-.04);m.element.play().catch(()=>{});}else m.element.pause();}}drawPost(ctx,post,media,time);$('exportStatus').textContent=`Creating your video… ${Math.min(100,Math.round(elapsed/length*100))}% · keep this screen open`;if(elapsed>=length)recorder.stop();else frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);timer=setTimeout(()=>{if(recorder.state!=='inactive'){aborted=true;recorder.stop();}},(length+15)*1000);
    let blob;try{blob=await completed;}finally{document.removeEventListener('visibilitychange',visibility);}prepareResult(blob,'Post-Roulette-'+Date.now()+(blob.type.includes('mp4')?'.mp4':'.webm'));
  }catch(e){$('exportStatus').textContent=e.message||'Video could not export. Try again or save a photo.';}
  finally{clearTimeout(timer);cancelAnimationFrame(frame);stream?.getTracks().forEach(t=>t.stop());for(const m of media.values())if(m.kind==='video')m.element.pause();await wake?.release().catch(()=>{});time=previousTime;playing=previousPlaying;exporting=false;$('exportVideo').disabled=false;$('exportPhoto').disabled=false;}
};
$('shareResult').onclick=async()=>{if(!exportResult)return;try{const file=new File([exportResult.blob],exportResult.name,{type:exportResult.blob.type});await navigator.share({files:[file],title:'Post Roulette'});}catch(e){if(e.name!=='AbortError')$('exportStatus').textContent='Sharing could not open. Use Download your post instead.';}};
// Portable templates contain styling only; no original photos or personal caption.
$('shareTemplate').onclick=()=>{const recipe=recipeFromPost(post,post.name);downloadBlob(new Blob([JSON.stringify({format:'post-roulette-template',version:1,recipe},null,2)],{type:'application/json'}),'Post-Roulette-Template.json');toast('Template exported. Someone can import it and add their own photos.');};
$('templateFile').onchange=async e=>{try{const file=e.target.files[0];e.target.value='';if(!file||file.size>100000)throw new Error('Choose a Post Roulette template file.');const data=JSON.parse(await file.text());if(data.format!=='post-roulette-template')throw new Error('This template file is not supported.');const recipe=sanitizeRecipe(data.recipe);recipe.id=uid('custom');recipe.tag='Imported template';await store.put('recipes',recipe);recipes.push(recipe);chooseTemplate(catalog().length-1);closeSheets();toast('Template imported. Add your photos to make it yours.');}catch(e){toast(e.message||'This template could not open.');}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const m of media.values())if(m.kind==='video')m.element.pause();});

async function start(){for(const [i,file]of sampleFiles.entries()){try{const url='media/'+file+'.jpg',element=await loadImage(url);media.set('sample-'+i,{id:'sample-'+i,sample:true,url,thumb:url,element,width:element.naturalWidth,height:element.naturalHeight,kind:'image'});}catch{}}
  try{const [items,saved,styles]=await Promise.all([store.list('media'),store.list('drafts'),store.list('recipes')]);let failed=0;for(const item of items){try{if(!media.has(item.id))pool.push(await hydrate(item));}catch{failed++;}}drafts=saved.sort((a,b)=>b.updatedAt-a.updatedAt);recipes=styles;if(failed)toast(`${failed} saved file could not open. Your drafts have been kept.`);}catch{storageOK=false;toast('Device storage is unavailable. You can still create and export in this session.');}
  if(!activePool().length){$('templateTag').textContent='Add photos to begin.';return;}
  chooseTemplate(0);await document.fonts.ready;requestAnimationFrame(renderFrame);renderPhotos();
  if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
}
community=createCommunity({$,all,safe,toast,media,activePool,openCreation:()=>setView('spin'),getPost:()=>post,localRecipes:()=>recipes,choose:recipe=>{setView('spin');chooseTemplate(catalog().findIndex(t=>t.id===recipe.id));},openGallery:()=>setView('templates'),openStudio,show,closeSheets});
void start().then(()=>community.init()).catch(e=>{console.error(e);toast('Post Roulette could not finish opening. Reload this page to try again.');});
