import {sanitizeRecipe} from '../web/roulette-core.mjs';

const apiHeaders={'cache-control':'no-store','x-content-type-options':'nosniff'};
const json=(data,status=200)=>Response.json(data,{status,headers:apiHeaders});
export function sessionUser(request){
  const userId=request.headers.get('oai-authenticated-user-id'),email=request.headers.get('oai-authenticated-user-email');
  if(!userId)return null;
  let fullName=request.headers.get('oai-authenticated-user-full-name')||'';
  if(request.headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8')try{fullName=decodeURIComponent(fullName);}catch{fullName='';}
  return {userId,email,displayName:fullName||'Creator'};
}
const ownerPrefix=user=>'creators/'+encodeURIComponent(user.userId)+'/';
const validId=id=>/^tpl-[a-f0-9-]{36}$/.test(id);
function outward(record){const {ownerId,...safe}=record;return safe;}
async function boundedJSON(request){
  if(!request.headers.get('content-type')?.startsWith('application/json'))throw new Error('Send a JSON template.');
  if(Number(request.headers.get('content-length'))>100000)throw new Error('This template is too large.');
  const reader=request.body?.getReader();if(!reader)throw new Error('A template is required.');
  let size=0,text='',decoder=new TextDecoder();
  try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>100000){await reader.cancel();throw new Error('This template is too large.');}text+=decoder.decode(value,{stream:true});}return JSON.parse(text+decoder.decode());}finally{reader.releaseLock();}
}
export async function handleTemplateApi(request,env={}){
  const url=new URL(request.url),user=sessionUser(request),path=url.pathname;
  if(path==='/api/session')return request.method==='GET'?json({user,templatesEnabled:!!env.BUCKET,canClaimLegacy:!!(user?.email?.toLowerCase()==='halliboo.castleberry@gmail.com')}):json({error:'Method not allowed.'},405);
  if(!path.startsWith('/api/templates'))return null;
  if(path!=='/api/templates'&&!/^\/api\/templates\/tpl-[a-f0-9-]{36}$/.test(path))return json({error:'Not found.'},404);
  if(!env.BUCKET)return json({error:'Account templates are temporarily unavailable. You can save a template on this device.'},503);
  try{
    if(request.method==='GET'&&path==='/api/templates'){
      const mine=url.searchParams.get('scope')==='mine';if(mine&&!user)return json({error:'Sign in to see your account templates.'},401);
      const prefix=mine?ownerPrefix(user):'community/';
      const page=await env.BUCKET.list({prefix,limit:100,...(url.searchParams.get('cursor')?{cursor:url.searchParams.get('cursor')}:{})});
      const objects=await Promise.all(page.objects.map(item=>env.BUCKET.get(item.key)));
      const items=(await Promise.all(objects.filter(Boolean).map(item=>item.json()))).filter(record=>mine||record.shared).map(outward).sort((a,b)=>b.updatedAt-a.updatedAt);
      return json({items,cursor:page.truncated?page.cursor:null});
    }
    if(request.method==='GET'){
      const id=path.split('/').at(-1);let obj=await env.BUCKET.get('community/'+id+'.json');
      if(!obj&&user)obj=await env.BUCKET.get(ownerPrefix(user)+id+'.json');
      if(!obj)return json({error:'This template is private or no longer shared.'},404);
      return json({template:outward(await obj.json())});
    }
    if(!user)return json({error:'Sign in with ChatGPT to save or share a template.'},401);
    const origin=request.headers.get('origin');
    if((origin&&origin!==url.origin)||request.headers.get('sec-fetch-site')==='cross-site')return json({error:'Open Post Roulette to make this change.'},403);
    if(request.method==='POST'&&path==='/api/templates'){
      const data=await boundedJSON(request),recipe=sanitizeRecipe(data.recipe),id='tpl-'+crypto.randomUUID();
      const record={id,ownerId:user.userId,recipe:{...recipe,id},creator:String(data.creator||user.displayName).trim().slice(0,45)||'Creator',shared:data.shared===true,createdAt:Date.now(),updatedAt:Date.now()};
      await env.BUCKET.put(ownerPrefix(user)+id+'.json',JSON.stringify(record),{httpMetadata:{contentType:'application/json'}});
      if(record.shared)await env.BUCKET.put('community/'+id+'.json',JSON.stringify(record),{httpMetadata:{contentType:'application/json'}});
      return json({template:outward(record)},201);
    }
    const id=path.split('/').at(-1);if(!validId(id))return json({error:'Method not allowed.'},405);
    const key=ownerPrefix(user)+id+'.json',object=await env.BUCKET.get(key);
    if(!object)return json({error:'This template is not in your account.'},404);
    const record=await object.json();if(record.ownerId!==user.userId)return json({error:'This template is not in your account.'},404);
    if(request.method==='DELETE'){await env.BUCKET.delete('community/'+id+'.json');await env.BUCKET.delete(key);return json({deleted:true});}
    if(request.method==='PATCH'){
      const data=await boundedJSON(request);record.shared=data.shared===true;record.updatedAt=Date.now();
      if(record.shared)await env.BUCKET.put('community/'+id+'.json',JSON.stringify(record),{httpMetadata:{contentType:'application/json'}});
      else await env.BUCKET.delete('community/'+id+'.json');
      await env.BUCKET.put(key,JSON.stringify(record),{httpMetadata:{contentType:'application/json'}});return json({template:outward(record)});
    }
    return json({error:'Method not allowed.'},405);
  }catch(error){return json({error:error instanceof SyntaxError?'This template could not be read.':error.message||'Your template could not be saved.'},error instanceof SyntaxError||/template|name|headline|JSON/.test(error.message)?400:503);}
}
