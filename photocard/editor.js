'use strict';
const el = id => document.getElementById(id);
const ctx = el('card').getContext('2d');
const fields = ['headline','category','source','crop','template'];
const palettes = [
  ['#104835','#f4f1da','#d8ee73'], ['#621934','#fff2e2','#ffc881'],
  ['#25090c','#fff4ea','#ff625a'], ['#0c3158','#edf6ff','#70d5fc']
];
let media = {photo:null,logo:null};
let selected = new Set();
function words(){return el('headline').value.trim().split(/\s+/u).filter(Boolean)}
function showWords(){
  el('words').replaceChildren(...words().map((word,i)=>{
    const b=document.createElement('button'); b.textContent=word;
    b.setAttribute('aria-pressed',selected.has(i));
    b.onclick=()=>{if(selected.has(i)) selected.delete(i); else selected.add(i); showWords();draw()};
    return b;
  }));
}
function draw(){
  const mode=el('template').selectedIndex;
  const [base,ink,accent]=palettes[mode];
  ctx.save();ctx.scale(2,2);
  ctx.fillStyle=base;ctx.fillRect(0,0,1000,1000);
  const height=[522,475,590,515][mode];
  const img=media.photo;
  if(img){
    const scale=Math.max(1000/img.width,height/img.height);
    ctx.save();ctx.beginPath();ctx.rect(0,0,1000,height);ctx.clip();
    ctx.drawImage(img,(1000-img.width*scale)/2,(height-img.height*scale)*Number(el('crop').value)/100,img.width*scale,img.height*scale);ctx.restore();
  }else{
    const g=ctx.createLinearGradient(0,0,1000,height);g.addColorStop(0,base);g.addColorStop(1,accent);ctx.fillStyle=g;ctx.fillRect(0,0,1000,height);
    ctx.save();ctx.globalAlpha=.3;ctx.fillStyle=ink;
    for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(1000,0,150+i*115,0,Math.PI);ctx.lineWidth=12;ctx.strokeStyle=ink;ctx.stroke()}ctx.restore();
  }
  ctx.fillStyle=accent;ctx.fillRect(0,height-9,1000,9);
  ctx.font='bold 28px sans-serif';const badge=el('category').value;
  ctx.fillStyle=base;ctx.fillRect(36,32,Math.min(720,ctx.measureText(badge).width+40),55);
  ctx.fillStyle=ink;ctx.fillText(badge,55,70,680);
  if(media.logo){const l=media.logo,k=Math.min(110/l.width,110/l.height);ctx.drawImage(l,960-l.width*k,30,l.width*k,l.height*k)}
  let size=70,lines;
  const tokens=words();
  function layout(){
    ctx.font='bold '+size+'px sans-serif';const result=[[]];let width=0;
    tokens.forEach((word,i)=>{const w=ctx.measureText(word+' ').width;if(width+w>908 && width){result.push([]);width=0}result.at(-1).push({word,i,w});width+=w});
    return result;
  }
  do{lines=layout();if(lines.length*size*1.4<=875-height || size<=20)break;size-=2}while(true);
  const y=height+(894-height-lines.length*size*1.4)/2+size;
  lines.forEach((line,n)=>{let x=46;line.forEach(({word,i,w})=>{ctx.fillStyle=selected.has(i)?accent:ink;ctx.fillText(word,x,y+n*size*1.4,908);x+=w})});
  ctx.fillStyle=ink;ctx.fillRect(0,904,1000,96);ctx.fillStyle=base;ctx.font='bold 32px sans-serif';ctx.fillText(el('source').value,45,965,900);ctx.restore();
}
function loadImage(src){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src})}
async function fromBlob(blob){
  const url=URL.createObjectURL(blob);
  try{const img=await loadImage(url);const c=document.createElement('canvas');const k=Math.min(1,2000/Math.max(img.width,img.height));c.width=Math.max(1,img.width*k);c.height=Math.max(1,img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return await loadImage(c.toDataURL('image/webp',.88))}finally{URL.revokeObjectURL(url)}
}
const notify=message=>el('status').textContent=message;
for(const key of ['photo','logo'])el(key).onchange=async e=>{if(!e.target.files.length)return;try{media[key]=await fromBlob(e.target.files[0]);draw()}catch{notify('ছবিটি খোলা যায়নি। JPG বা PNG দিয়ে চেষ্টা করুন।')}};
for(const key of fields)el(key).oninput=()=>{if(key==='headline'){selected.clear();showWords()}draw()};
el('theme').onclick=()=>document.body.classList.toggle('dark');
el('save').onclick=()=>{try{localStorage.setItem('reduan-photocard-v1',JSON.stringify({values:Object.fromEntries(fields.map(k=>[k,el(k).value])),selected:[...selected],photo:media.photo?.src,logo:media.logo?.src}));notify('এই ব্রাউজারে খসড়া রাখা হয়েছে।')}catch{notify('খসড়া রাখার জায়গা কম। ছোট ছবি ব্যবহার করুন।')}};
el('restore').onclick=async()=>{try{const d=JSON.parse(localStorage.getItem('reduan-photocard-v1'));if(!d)return notify('এখনও কোনো খসড়া নেই।');const [photo,logo]=await Promise.all([d.photo,d.logo].map(s=>s?loadImage(s):null));media={photo,logo};fields.forEach(k=>el(k).value=d.values[k]);selected=new Set(d.selected);showWords();draw();notify('খসড়া খোলা হয়েছে।')}catch{notify('খসড়া খোলা যায়নি।')}};
el('importer').onsubmit=async e=>{
  e.preventDefault();const btn=e.target.querySelector('button');btn.disabled=true;
  try{const link=new URL(el('url').value);if(!['https:','http:'].includes(link.protocol))throw Error();
    notify('সংবাদ থেকে তথ্য আনা হচ্ছে…');
    const response=await fetch('https://api.microlink.io/?url='+encodeURIComponent(link.href),{signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error();const {data}=await response.json();if(!data?.title)throw Error();
    el('headline').value=data.title.slice(0,220);el('source').value=data.publisher||link.hostname;selected.clear();media.photo=null;showWords();draw();
    try{const image=await fetch(data.image.url,{signal:AbortSignal.timeout(12000)});if(!image.ok)throw Error();media.photo=await fromBlob(await image.blob());draw();notify('শিরোনাম ও ছবি আনা হয়েছে।')}catch{notify('শিরোনাম এসেছে। সংবাদের ছবি নিজে আপলোড করুন।')}
  }catch{notify('এই লিংকের তথ্য পাওয়া যায়নি। নিচে শিরোনাম লিখে ছবি আপলোড করুন।')}finally{btn.disabled=false}
};
document.querySelectorAll('[data-format]').forEach(b=>b.onclick=()=>{const format=b.dataset.format;el('card').toBlob(blob=>{if(!blob)return notify('ডাউনলোড তৈরি হয়নি।');const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='news-card.'+(format==='jpeg'?'jpg':'png');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)},'image/'+format,.95)});
showWords();draw();
