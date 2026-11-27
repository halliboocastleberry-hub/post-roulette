const DB='post-roulette-creative-studio-v1';
let opening;
export function database(){
  if(!opening)opening=new Promise((resolve,reject)=>{
    let settled=false;
    const fail=error=>{if(!settled){settled=true;clearTimeout(timer);reject(error);}};
    const timer=setTimeout(()=>fail(new Error('Device storage did not respond. You can still create and export.')),3500);
    let request;
    try{request=indexedDB.open(DB,1);}catch(error){fail(error);return;}
    request.onupgradeneeded=()=>{for(const name of ['media','drafts','recipes'])if(!request.result.objectStoreNames.contains(name))request.result.createObjectStore(name,{keyPath:'id'});};
    request.onsuccess=()=>{if(settled){request.result.close();return;}settled=true;clearTimeout(timer);resolve(request.result);};
    request.onerror=()=>fail(request.error||new Error('Device storage could not open.'));
    request.onblocked=()=>fail(new Error('Close older Post Roulette tabs and try again.'));
  });
  return opening;
}
async function transaction(name,mode,action){
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(name,mode);let result,settled=false;
    const timer=setTimeout(()=>{if(!settled){settled=true;try{tx.abort();}catch{}reject(new Error('Device storage did not finish.'));}},4000);
    const fail=()=>{if(!settled){settled=true;clearTimeout(timer);reject(tx.error||new Error('Device storage is unavailable or full.'));}};
    tx.oncomplete=()=>{if(!settled){settled=true;clearTimeout(timer);resolve(result);}};tx.onerror=fail;tx.onabort=fail;
    try{const r=action(tx.objectStore(name));r.onsuccess=()=>{result=r.result;};}catch(error){clearTimeout(timer);settled=true;reject(error);}
  });
}
export const list=name=>transaction(name,'readonly',s=>s.getAll());
export const put=(name,value)=>transaction(name,'readwrite',s=>s.put(value));
export const remove=(name,id)=>transaction(name,'readwrite',s=>s.delete(id));
