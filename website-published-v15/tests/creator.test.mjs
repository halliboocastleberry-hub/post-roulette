import {test} from 'node:test';
import assert from 'node:assert/strict';
import {templates,makePhotoPost,makeAutoCut,clipDurations,recipeFromPost,sanitizeRecipe} from '../web/roulette-core.mjs';
import {handleTemplateApi} from '../worker/template-api.mjs';

test('the originals include at least twenty distinct compositions and names',()=>{
  assert.ok(templates.length>=20);assert.equal(new Set(templates.map(t=>t.id)).size,templates.length);
  assert.equal(new Set(templates.map(t=>t.layout)).size,templates.length);
});
test('Auto Cut keeps every chosen moment in order when templates change',()=>{
  const pool=Array.from({length:15},(_,i)=>({id:'chosen-'+i,kind:i%2?'video':'image',duration:12}));
  for(const template of templates){const post=makeAutoCut(template,pool);assert.deepEqual(post.photoIds,pool.map(p=>p.id));assert.ok(clipDurations(post).reduce((a,b)=>a+b,0)<=90);}
});
test('Auto Cut trims clips inside the source and supports a sixty-moment selection',()=>{
  const pool=Array.from({length:60},(_,i)=>({id:'clip-'+i,kind:'video',duration:.5+i/10}));
  const post=makeAutoCut(templates[4],pool);
  assert.equal(post.photoIds.length,60);assert.ok(post.duration<=90.00001);
  for(const item of pool){const timing=post.clipSettings[item.id];assert.ok(timing.trim>=0);assert.ok(timing.duration+timing.trim<=item.duration+.000001);}
});
test('Photo spin produces a single photograph and does not choose a video',()=>{
  const post=makePhotoPost(templates[3],[{id:'clip',kind:'video'},{id:'photo',kind:'image'}],'clip');
  assert.deepEqual(post.photoIds,['photo']);assert.equal(post.creationMode,'photo');
});
test('a shareable recipe carries appearance without media, captions, identity or source trims',()=>{
  const post=makeAutoCut(templates[3],[{id:'private-photo',kind:'image'},{id:'private-video',kind:'video',duration:12}]);
  post.caption='PRIVATE CAPTION';post.brightness=1.2;post.effectStrength=.4;
  const recipe=sanitizeRecipe({...recipeFromPost(post,'My recipe'),ownerId:'PRIVATE ID',photoIds:['PRIVATE MEDIA'],script:'BAD'});
  const encoded=JSON.stringify(recipe);for(const text of ['PRIVATE','private-','BAD','trim'])assert.ok(!encoded.includes(text));
  assert.equal(recipe.brightness,1.2);assert.equal(recipe.effectStrength,.4);assert.equal(recipe.layout,'filmstrip');
});

function bucket(){const values=new Map();return {values,async put(key,value){values.set(key,value);},async get(key){if(!values.has(key))return null;return{json:async()=>JSON.parse(values.get(key))};},async delete(key){values.delete(key);},async list({prefix,limit}){return{objects:[...values.keys()].filter(key=>key.startsWith(prefix)).slice(0,limit).map(key=>({key})),truncated:false};}};}
const request=(path,method='GET',body,user='owner',extra={})=>new Request('https://example.test'+path,{method,headers:{...(user?{'oai-authenticated-user-id':user,'oai-authenticated-user-full-name':'Test Creator'}:{}),'content-type':'application/json',...extra},...(body?{body:JSON.stringify(body)}:{})});
test('account templates require sign-in, reject cross-origin writes and isolate ownership',async()=>{
  const env={BUCKET:bucket()};
  assert.equal((await handleTemplateApi(request('/api/templates','POST',{recipe:templates[0]},null),env)).status,401);
  assert.equal((await handleTemplateApi(request('/api/templates','POST',{recipe:templates[0]},'owner',{origin:'https://elsewhere.test'}),env)).status,403);
  const response=await handleTemplateApi(request('/api/templates','POST',{recipe:templates[0],shared:false}),env);assert.equal(response.status,201);
  const {template}=await response.json();assert.equal(template.ownerId,undefined);
  assert.equal((await handleTemplateApi(request('/api/templates/'+template.id,'GET',null,'someone-else'),env)).status,404);
  assert.equal((await handleTemplateApi(request('/api/templates/'+template.id,'DELETE',null,'someone-else'),env)).status,404);
  assert.equal((await (await handleTemplateApi(request('/api/templates?scope=mine','GET',null,'someone-else'),env)).json()).items.length,0);
});
test('sharing creates a reusable link; making private and deleting remove the link',async()=>{
  const env={BUCKET:bucket()};const response=await handleTemplateApi(request('/api/templates','POST',{recipe:{...templates[0],photoIds:['secret']},shared:true}),env);
  const {template}=await response.json(),path='/api/templates/'+template.id;
  const shared=await handleTemplateApi(request(path,'GET',null,null),env);assert.equal(shared.status,200);assert.ok(!JSON.stringify(await shared.json()).includes('secret'));
  assert.equal((await (await handleTemplateApi(request('/api/templates?scope=community','GET',null,null),env)).json()).items.length,1);
  assert.equal((await handleTemplateApi(request(path,'PATCH',{shared:false}),env)).status,200);
  assert.equal((await handleTemplateApi(request(path,'GET',null,null),env)).status,404);
  assert.equal((await handleTemplateApi(request(path,'GET'),env)).status,200);
  assert.equal((await handleTemplateApi(request(path,'DELETE'),env)).status,200);
  assert.equal((await handleTemplateApi(request(path,'GET'),env)).status,404);
});
