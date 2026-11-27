import { readFile, writeFile, readdir } from 'node:fs/promises';
import {extname} from 'node:path';
const assets={},types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.ttf':'font/ttf','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
async function visit(directory,prefix=''){for(const entry of await readdir(directory,{withFileTypes:true})){const path=directory+'/'+entry.name,key=prefix+'/'+entry.name;if(entry.isDirectory())await visit(path,key);else{const binary=['.jpg','.png','.ttf'].includes(extname(entry.name));assets[key]={body:await readFile(path,binary?'base64':'utf8'),type:types[extname(entry.name)]||'application/octet-stream',binary};}}}
await visit('web');
const handler=await readFile('worker/handler.js','utf8');
const core=(await readFile('web/roulette-core.mjs','utf8')).replace(/^export /gm,'');
const api=(await readFile('worker/template-api.mjs','utf8')).replace(/^import .*;\n/gm,'').replace(/^export /gm,'');
await writeFile('worker/index.js','const assets='+JSON.stringify(assets)+';\n'+core+'\n'+api+'\n'+handler.replace(/^import .*;\n/gm,''));
