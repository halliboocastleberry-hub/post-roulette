import {handleTemplateApi} from './template-api.mjs';
export default {
  async fetch(request, env={}) {
    const path = new URL(request.url).pathname;
    const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
    const api=await handleTemplateApi(request,env);if(api)return api;
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', {status:405,headers:{...headers,Allow:'GET, HEAD'}});
    const asset = assets[path==='/'?'/index.html':path==='/classic'?'/classic.html':path];
    if (!asset) return new Response('Not found',{status:404,headers});
    const body=asset.binary?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body;
    return new Response(request.method==='HEAD'?null:body,{headers:{...headers,'content-type':asset.type}});
  }
};
