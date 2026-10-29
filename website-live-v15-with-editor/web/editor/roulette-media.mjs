// Picker results are captured before either input/change can fire again.
export function selectionSnapshot(files){return Array.from(files||[]);}
export function loadPhoto(url,timeout=18000){return new Promise((resolve,reject)=>{
  const image=new Image();let settled=false;
  const done=(error)=>{if(settled)return;settled=true;clearTimeout(timer);image.onload=null;image.onerror=null;error?reject(error):resolve(image);};
  const timer=setTimeout(()=>done(new Error('This photo did not finish opening. Try a JPEG or PNG copy.')),timeout);
  image.onload=()=>image.naturalWidth?done():done(new Error('The photo is empty.'));
  image.onerror=()=>done(new Error('This photo format could not open.'));
  image.src=url;
});}
function dataURL(file){return new Promise((resolve,reject)=>{
  const reader=new FileReader(),timer=setTimeout(()=>{reader.abort();reject(new Error('The photo could not be read.'));},18000);
  reader.onload=()=>{clearTimeout(timer);resolve(reader.result);};reader.onerror=()=>{clearTimeout(timer);reject(new Error('The photo could not be read.'));};reader.readAsDataURL(file);
});}
export async function decodePhoto(file){
  const source=URL.createObjectURL(file);
  try{
    let image;
    try{image=await loadPhoto(source,10000);}catch{
      // FileReader works around object-URL decoding failures in some iOS web views.
      image=await loadPhoto(await dataURL(file),10000);
    }
    const ratio=Math.min(1,1920/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    const blob=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('The photo could not be prepared.')),10000);canvas.toBlob(value=>{clearTimeout(timer);value?resolve(value):reject(new Error('The photo could not be prepared.'));},'image/jpeg',.92);});
    const thumb=document.createElement('canvas');thumb.width=200;thumb.height=Math.max(1,Math.round(200*canvas.height/canvas.width));thumb.getContext('2d').drawImage(canvas,0,0,thumb.width,thumb.height);
    // Reuse the decoded canvas immediately; importing never waits on IndexedDB.
    return {blob,element:canvas,width:canvas.width,height:canvas.height,thumb:thumb.toDataURL('image/jpeg',.72),kind:'image',duration:0};
  }finally{URL.revokeObjectURL(source);}
}
