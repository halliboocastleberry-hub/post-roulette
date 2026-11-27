import {templates,makePost,recipeFromPost,sanitizeRecipe} from './roulette-core.mjs';
import {drawPost} from './roulette-render.mjs';

export function createCommunity({$,all,safe,toast,media,activePool,openCreation,getPost,localRecipes,choose,openGallery,openStudio,show,closeSheets}){
  let user=null,enabled=false,collection='originals',category='All',mine=[],shared=[],linked=[],mineCursor=null,sharedCursor=null,loading=false,pendingRecipe=null;
  const unpack=record=>({...record.recipe,id:record.id,creator:record.creator,cloudId:record.id,shared:record.shared});
  const recipes=()=>[...mine,...shared,...linked].map(unpack);
  async function api(path,options={}){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try{const response=await fetch(path,{...options,signal:controller.signal,headers:{'content-type':'application/json',...options.headers}});if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('Sign in with ChatGPT, then try again.');const data=await response.json();if(!response.ok)throw new Error(data.error||'Your templates could not load.');return data;}
    catch(error){if(error.name==='AbortError')throw new Error('The account request took too long. Please try again.');throw error;}finally{clearTimeout(timer);}
  }
  function account(){
    $('accountName').textContent=user?user.displayName:'Your creative space, wherever you sign in.';
    $('signInLink').hidden=!!user;$('signOutLink').hidden=!user;
    $('creatorAccount').textContent=user?'My account ↗':'Sign in ↗';
    $('accountStatus').textContent=user?(enabled?'Your account templates sync across devices. Photos and drafts stay on this device.':'Signed in. Account template storage is temporarily unavailable.'):'Sign in to save templates to your account and share your looks.';
    $('saveCloudRecipe').hidden=!user;
    let signIn=$('recipeSignIn');
    if(!signIn){signIn=document.createElement('a');signIn.id='recipeSignIn';signIn.className='wide-primary';signIn.target='_top';signIn.textContent='Sign in to save & share ↗';signIn.href='/signin-with-chatgpt?return_to=%2F%3FresumeTemplate%3D1';$('saveCloudRecipe').before(signIn);signIn.addEventListener('click',()=>{try{const recipe=recipeFromPost(getPost(),$('recipeName').value.trim()||getPost().name);sessionStorage.setItem('post-roulette-pending-recipe',JSON.stringify({recipe,creator:$('creatorName').value,shared:$('shareRecipe').checked}));}catch{}});}
    signIn.hidden=!!user;
  }
  function items(){return collection==='originals'?templates:collection==='community'?shared.map(unpack):[...localRecipes(),...mine.map(unpack)];}
  function render(){
    all('[data-collection]').forEach(button=>{const active=button.dataset.collection===collection;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    $('categoryFilters').innerHTML=['All','Cinematic','Lifestyle','Bold','Collage','Editorial','Business','Creator'].map(name=>`<button data-category="${name}" class="${name===category?'active':''}" aria-pressed="${name===category}">${name}</button>`).join('');
    all('[data-category]').forEach(button=>button.onclick=()=>{category=button.dataset.category;render();});
    const query=$('templateSearch').value.trim().toLowerCase(),available=items();
    const filtered=available.filter(item=>(category==='All'||item.category===category)&&(item.name+' '+item.tag+' '+item.category+' '+(item.creator||'')).toLowerCase().includes(query));
    let status=loading?'Loading templates…':`${filtered.length} ${filtered.length===1?'look':'looks'} · tap one for a full-screen preview`;
    if(collection==='community'&&!shared.length&&!loading)status='Your community starts here. Share a template and give another creator a starting point.';
    if(collection==='mine'&&!user&&!localRecipes().length)status='Sign in to find your account templates, or save your first look on this device.';
    if(collection==='mine'&&user&&!available.length&&!loading)status='No saved templates yet. Edit a look, then tap the star to save your own.';
    $('libraryStatus').textContent=status;
    $('templateGrid').innerHTML=filtered.map((recipe,index)=>`<article class="template-card"><button class="template-preview" data-template="${safe(recipe.id)}" aria-label="Preview ${safe(recipe.name)}"><canvas width="270" height="480" data-cover="${index}" aria-hidden="true"></canvas><span class="preview-badge">${recipe.cloudId?(recipe.shared?'CREATOR TEMPLATE':'MY ACCOUNT'):recipe.id.startsWith('custom')?'ON THIS DEVICE':safe(recipe.category.toUpperCase())}</span><span class="preview-arrow">↗</span></button><h2>${safe(recipe.name)}</h2><p>${recipe.creator?'by '+safe(recipe.creator):safe(recipe.tag)}</p><p>${recipe.slots} ${recipe.slots===1?'moment':'moments'} · ${Math.round(recipe.duration)}s starting point</p>${recipe.cloudId?`<div class="template-card-actions">${collection==='mine'?`<button data-visibility="${safe(recipe.cloudId)}" data-shared="${recipe.shared}">${recipe.shared?'Make private':'Share template'}</button><button data-delete-template="${safe(recipe.cloudId)}">Delete</button>`:''}${recipe.shared?`<button data-copy-template="${safe(recipe.cloudId)}">Copy link ↗</button>`:''}</div>`:''}</article>`).join('');
    const pool=activePool().length?activePool():[...media.values()].filter(item=>item.sample);
    all('[data-cover]').forEach(canvas=>{try{const recipe=filtered[Number(canvas.dataset.cover)],sample=makePost(recipe,pool,pool[Number(canvas.dataset.cover)%pool.length]?.id);drawPost(canvas.getContext('2d'),sample,media,1.1);}catch{}});
    all('[data-template]').forEach(button=>button.onclick=()=>choose(filtered.find(recipe=>recipe.id===button.dataset.template)));
    all('[data-copy-template]').forEach(button=>button.onclick=()=>copyLink(button.dataset.copyTemplate));
    all('[data-visibility]').forEach(button=>button.onclick=()=>void visibility(button.dataset.visibility,button.dataset.shared!=='true'));
    all('[data-delete-template]').forEach(button=>button.onclick=()=>void remove(button.dataset.deleteTemplate));
    $('loadMoreTemplates').hidden=!(collection==='mine'?mineCursor:collection==='community'?sharedCursor:null);
  }
  async function load(append=false){
    if(collection==='originals'){render();return;}
    if(collection==='mine'&&!user){render();return;}
    if(!enabled){render();return;}
    loading=true;render();
    try{const scope=collection,cursor=append?(scope==='mine'?mineCursor:sharedCursor):null;
      const data=await api('/api/templates?scope='+scope+(cursor?'&cursor='+encodeURIComponent(cursor):''));
      if(scope==='mine'){mine=append?[...mine,...data.items]:data.items;mineCursor=data.cursor;}else{shared=append?[...shared,...data.items]:data.items;sharedCursor=data.cursor;}
    }catch(error){toast(error.message);}finally{loading=false;render();}
  }
  function open(scope='originals'){collection=scope;category='All';$('templateSearch').value='';render();void load();}
  async function copyLink(id){const url=location.origin+'/?template='+encodeURIComponent(id);try{await navigator.clipboard.writeText(url);toast('Template link copied. People with access to Post Roulette can use it.');}catch{prompt('Copy your template link:',url);}}
  async function visibility(id,value){
    try{const data=await api('/api/templates/'+id,{method:'PATCH',body:JSON.stringify({shared:value})});mine=mine.map(record=>record.id===id?data.template:record);shared=shared.filter(record=>record.id!==id);if(value)shared.unshift(data.template);linked=linked.filter(record=>record.id!==id);render();toast(value?'Your template is shared. Photos and clips stay private.':'Template is private. Its shared link is no longer available.');}catch(error){toast(error.message);}
  }
  async function remove(id){if(!confirm('Delete this account template and remove its shared link? Your photos and drafts stay on this device.'))return;try{await api('/api/templates/'+id,{method:'DELETE'});mine=mine.filter(item=>item.id!==id);shared=shared.filter(item=>item.id!==id);linked=linked.filter(item=>item.id!==id);render();toast('Template deleted.');}catch(error){toast(error.message);}}
  function openRecipe(){pendingRecipe=null;$('recipeName').value=getPost().name;$('creatorName').value=user?.displayName||'';$('shareRecipe').checked=false;$('recipeStatus').textContent='';$('saveCloudRecipe').textContent='Save to my account';show('recipeSheet');}
  $('creatorAccount').onclick=()=>show('menuSheet');
  const create=()=>{openCreation();closeSheets();openStudio();toast('Make the layout, words, and effects your own. Tap the star to save or share your template.');};
  $('createTemplate').onclick=create;$('startCreating').onclick=create;$('publishLook').onclick=openRecipe;
  $('templateSearch').oninput=render;
  all('[data-collection]').forEach(button=>button.onclick=()=>open(button.dataset.collection));
  $('loadMoreTemplates').onclick=()=>void load(true);
  $('shareRecipe').onchange=()=>{$('saveCloudRecipe').textContent=$('shareRecipe').checked?'Save & share template':'Save to my account';};
  $('saveCloudRecipe').onclick=async()=>{
    if(!user){toast('Sign in to save a template to your account.');return;}
    const name=$('recipeName').value.trim();if(!name){$('recipeName').focus();return;}
    const button=$('saveCloudRecipe');button.disabled=true;$('recipeStatus').textContent='Saving your template…';
    try{const recipe=sanitizeRecipe(pendingRecipe?{...pendingRecipe,name}:recipeFromPost(getPost(),name));const data=await api('/api/templates',{method:'POST',body:JSON.stringify({recipe,creator:$('creatorName').value,shared:$('shareRecipe').checked})});mine.unshift(data.template);if(data.template.shared)shared.unshift(data.template);pendingRecipe=null;try{sessionStorage.removeItem('post-roulette-pending-recipe');}catch{}closeSheets();openGallery();open('mine');toast(data.template.shared?'Template saved and shared. Your original photos and clips stay private.':'Template saved to your account.');}
    catch(error){$('recipeStatus').textContent=error.message;}finally{button.disabled=false;}
  };
  async function init(){
    try{const data=await api('/api/session');user=data.user;enabled=data.templatesEnabled;}catch{user=null;}
    account();const query=new URLSearchParams(location.search);
    if(query.get('collection')==='mine'){openGallery();open('mine');}
    if(query.get('resumeTemplate'))try{const saved=JSON.parse(sessionStorage.getItem('post-roulette-pending-recipe'));if(saved?.recipe){pendingRecipe=sanitizeRecipe(saved.recipe);$('recipeName').value=pendingRecipe.name;$('creatorName').value=saved.creator||user?.displayName||'';$('shareRecipe').checked=!!saved.shared;$('recipeStatus').textContent='Your template is ready to save. Confirm the name and sharing choice.';show('recipeSheet');}}catch{}
    const id=query.get('template');if(id)try{const data=await api('/api/templates/'+encodeURIComponent(id));linked=[data.template];choose(unpack(data.template));toast('Template opened. Add your own photos or clips to make it yours.');}catch(error){toast(error.message);}
    if(user&&enabled){try{const data=await api('/api/templates?scope=mine');mine=data.items;mineCursor=data.cursor;}catch{}}
    render();
  }
  return {recipes,render,open,openRecipe,init};
}
