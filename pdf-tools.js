"use strict";
(() => {
const MB=1024*1024, limitPDF=30*MB, wordMime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const enc=new TextEncoder(), te=s=>enc.encode(s);
const baseName=(name,n='เอกสาร')=>(name.replace(/\.[^.]+$/,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim().slice(0,100)||n);
const problem=msg=>Object.assign(new Error(msg),{friendly:true});
const safeError=(e,otherwise)=>e?.friendly?e.message:e?.name==='PasswordException'?'ไฟล์ PDF ตั้งรหัสผ่านไว้ กรุณาใช้สำเนาที่ปลดล็อกแล้ว':e?.name==='InvalidPDFException'?'ไฟล์ PDF นี้เปิดไม่ได้ กรุณาตรวจสอบไฟล์แล้วลองใหม่':otherwise;
const resource=p=>new URL(p,location.href).href;
function lazyScript(path,ready){
 return new Promise((resolve,reject)=>{
  if(ready()){resolve();return;}
  const s=document.createElement('script');s.src=resource(path);s.onload=()=>ready()?resolve():reject(new Error('module'));s.onerror=reject;document.head.append(s);
 });
}
let reader,writer;
async function pdfReader(){
 if(!reader)reader=import(resource('./vendor/pdf.min.mjs')).then(m=>{
   m.GlobalWorkerOptions.workerSrc=resource('./vendor/pdf.worker.min.mjs');return m;
 }).catch(e=>{reader=null;throw e;});return reader;
}
async function pdfWriter(){
 if(!writer)writer=lazyScript('./vendor/pdf-lib.min.js',()=>!!window.PDFLib)
   .then(()=>window.PDFLib).catch(e=>{writer=null;throw e;});return writer;
}
async function readPdf(file){
 if(!file||(!file.name.toLowerCase().endsWith('.pdf')&&file.type!=='application/pdf'))throw problem('กรุณาเลือกไฟล์ PDF');
 if(file.size>limitPDF)throw problem('ไฟล์เกิน 30 MB กรุณาเลือกไฟล์เล็กลง');
 const pdfjs=await pdfReader();
 const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useSystemFonts:true,useWasm:false,enableXfa:false,stopAtErrors:false,maxImageSize:24000000});
 try{
   const doc=await task.promise;if(doc.numPages>50)throw problem('ไฟล์เกิน 50 หน้า กรุณาแบ่งไฟล์ก่อนแปลง');return {doc,task};
 }catch(e){await task.destroy().catch(()=>{});throw e;}
}
for(const btn of document.querySelectorAll('[data-pdf]')){
 btn.addEventListener('click',()=>{
  document.querySelectorAll('[data-pdf]').forEach(b=>{const on=b===btn;b.setAttribute('aria-pressed',String(on));b.classList.toggle('primary',on);$('pdf-'+b.dataset.pdf).hidden=!on;});
 });
}
const crcTable=new Uint32Array(256);
for(let i=0;i<256;i++){let v=i;for(let j=0;j<8;j++)v=v&1?0xedb88320^(v>>>1):v>>>1;crcTable[i]=v;}
function crc(bytes){let v=0xffffffff;for(const x of bytes)v=crcTable[(v^x)&255]^(v>>>8);return (v^0xffffffff)>>>0;}
function zipHeader(size,fill){const a=new Uint8Array(size), d=new DataView(a.buffer);fill((p,v)=>d.setUint16(p,v,true),(p,v)=>d.setUint32(p,v,true));return a;}
async function zipStored(files,type='application/zip'){
 const parts=[],central=[];let start=0,centralSize=0;
 for(const [name,value] of files){
  const bytes=typeof value==='string'?te(value):value instanceof Blob?new Uint8Array(await value.arrayBuffer()):value;
  const n=te(name),sum=crc(bytes),length=bytes.length;
  parts.push(zipHeader(30,(u16,u32)=>{u32(0,0x04034b50);u16(4,20);u16(6,0x800);u16(12,33);u32(14,sum);u32(18,length);u32(22,length);u16(26,n.length);}),n,bytes);
  central.push(zipHeader(46,(u16,u32)=>{u32(0,0x02014b50);u16(4,20);u16(6,20);u16(8,0x800);u16(14,33);u32(16,sum);u32(20,length);u32(24,length);u16(28,n.length);u32(42,start);}),n);
  start+=30+n.length+length;centralSize+=46+n.length;
 }
 const end=zipHeader(22,(u16,u32)=>{u32(0,0x06054b50);u16(8,files.length);u16(10,files.length);u32(12,centralSize);u32(16,start);});
 return new Blob([...parts,...central,end],{type});
}
function lock(ids,on){for(const id of ids)$(id).disabled=on;}
const imgControls=['pdf-image-file','pdf-image-type','pdf-image-dpi','pdf-image-run'];let pageImages=[], pageFileName='',working=false;
function resetImageResults(){
 pageImages=[];$('pdf-image-results').replaceChildren();$('pdf-image-all').disabled=true;
 $('pdf-image-run').disabled=!$('pdf-image-file').files[0];status('pdf-image-progress','');
}
for(const id of imgControls.slice(0,3))$(id).addEventListener('change',resetImageResults);
$('pdf-image-run').addEventListener('click',async()=>{
 const file=$('pdf-image-file').files[0];if(!file||working)return;
 resetImageResults();working=true;lock(imgControls,true);status('pdf-image-progress','กำลังเปิด PDF…');
 let state, size=0;
 try{
  const type=$('pdf-image-type').value, dpi=Number($('pdf-image-dpi').value);
  state=await readPdf(file);pageFileName=baseName(file.name);
  const pending=[];
  for(let i=1;i<=state.doc.numPages;i++){
   status('pdf-image-progress','กำลังแปลงหน้า '+i+' / '+state.doc.numPages);
   const page=await state.doc.getPage(i), view=page.getViewport({scale:1}), rt=dpi/72;
   const scale=Math.min(rt,4200/Math.max(view.width,view.height),Math.sqrt(10000000/(view.width*view.height)));
   const viewport=page.getViewport({scale});
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(viewport.width));canvas.height=Math.max(1,Math.ceil(viewport.height));
   try{
    await page.render({canvas,canvasContext:canvas.getContext('2d',{alpha:false}),viewport,background:'#ffffff'}).promise;
    const blob=await getBlob(canvas,type,.91);size+=blob.size;
    if(size>140*MB)throw problem('ผลลัพธ์มีขนาดใหญ่เกินไป ลองลดความคมชัดหรือเลือก JPG ครับ');
    const ext=type==='image/png'?'png':'jpg';
    pending.push({name:pageFileName+'-'+String(i).padStart(2,'0')+'.'+ext,blob,i});
   }finally{canvas.width=canvas.height=1;page.cleanup();}
  }
  pageImages=pending;
  for(const {name,blob,i} of pageImages){
   const row=document.createElement('div');row.className='pdf-result';
   const label=document.createElement('span');label.className='note';label.textContent='หน้า '+i+' · '+kb(blob.size);
   const button=document.createElement('button');button.type='button';button.textContent='ดาวน์โหลดหน้า '+i;button.onclick=()=>download(blob,name);
   row.append(label,button);$('pdf-image-results').append(row);
  }
  $('pdf-image-all').disabled=false; status('pdf-image-progress','แปลงแล้ว '+pageImages.length+' หน้า');
 }catch(e){status('pdf-image-progress',safeError(e,'แปลง PDF นี้เป็นรูปไม่ได้ ลองไฟล์อื่นหรือเปิดหน้านี้ใหม่'),true);}
 finally{if(state)await state.task.destroy().catch(()=>{});working=false;lock(imgControls,false);}
});
$('pdf-image-all').addEventListener('click',async()=>{
 if(!pageImages.length)return;
 const btn=$('pdf-image-all'),current=pageImages,stem=pageFileName;btn.disabled=true;
 try{const b=await zipStored(current.map(x=>[x.name,x.blob]));if(pageImages===current)download(b,stem+'-รูปทั้งหมด.zip');}
 catch(e){if(pageImages===current)status('pdf-image-progress','รวม ZIP ไม่สำเร็จ ลองดาวน์โหลดแยกทีละหน้าครับ',true);}
 finally{if(pageImages===current)btn.disabled=false;}
});
let pictures=[], combined=null;
const combControls=['pdf-combine-files','pdf-combine-paper','pdf-combine-quality','pdf-combine-run'];
function clearCombined() {combined=null;$('pdf-combine-save').disabled=true;status('pdf-combine-progress','');}
function listPictures(){
 const list=$('pdf-combine-order');list.replaceChildren();$('pdf-combine-run').disabled=!pictures.length;
 pictures.forEach((f,i)=>{
  const li=document.createElement('li'),row=document.createElement('div');row.className='row';
  const name=document.createElement('span');name.textContent=f.name;row.append(name);
  for(const [dir,label] of [[-1,'ขึ้น'],[1,'ลง']]){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=i+dir<0||i+dir>=pictures.length;
   b.setAttribute('aria-label','ย้ายรูปที่ '+(i+1)+' '+label);
   b.onclick=()=>{[pictures[i],pictures[i+dir]]=[pictures[i+dir],pictures[i]];clearCombined();listPictures();};row.append(b);
  }
  li.append(row);list.append(li);
 });
}
$('pdf-combine-files').addEventListener('change',()=>{
 clearCombined();const f=Array.from($('pdf-combine-files').files);
 if(f.length>30||f.reduce((n,x)=>n+x.size,0)>100*MB||f.some(x=>x.size>20*MB||!/\.(png|webp|jpe?g)$/i.test(x.name))){
  pictures=[];$('pdf-combine-files').value='';listPictures();status('pdf-combine-progress','เลือก JPG, PNG หรือ WebP สูงสุด 30 รูป ไม่เกิน 20 MB ต่อรูปและ 100 MB รวม',true);return;
 }
 pictures=f;listPictures();
});
for(const id of combControls.slice(1,3))$(id).addEventListener('change',clearCombined);
$('pdf-combine-run').addEventListener('click',async()=>{
 if(!pictures.length)return;clearCombined();lock(combControls,true);
 for(const b of $('pdf-combine-order').querySelectorAll('button'))b.disabled=true;
 status('pdf-combine-progress','กำลังเตรียมไฟล์…');
 try{
  const M=await pdfWriter(), doc=await M.PDFDocument.create(), q=Number($('pdf-combine-quality').value);
  for(const [i,f] of pictures.entries()){
   status('pdf-combine-progress','กำลังทำหน้า '+(i+1)+' / '+pictures.length);
   const canvas=document.createElement('canvas'), url=URL.createObjectURL(f);
   try{
    const im=await loadImg(url),iw=im.naturalWidth,ih=im.naturalHeight;
    if(!iw||!ih||iw*ih>42000000)throw problem('เปิดรูป «'+f.name+'» ไม่ได้ หรือมีจำนวนพิกเซลสูงเกินไป');
    const r=Math.min(1,2700/Math.max(iw,ih));canvas.width=Math.max(1,Math.round(iw*r));canvas.height=Math.max(1,Math.round(ih*r));
    const c=canvas.getContext('2d',{alpha:false});c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.imageSmoothingQuality='high';c.drawImage(im,0,0,canvas.width,canvas.height);
    const jpg=await getBlob(canvas,'image/jpeg',q), pic=await doc.embedJpg(await jpg.arrayBuffer());
    const fit=$('pdf-combine-paper').value==='fit';
    const [w,h]=fit?[canvas.width*.75,canvas.height*.75]:iw>ih?[841.89,595.28]:[595.28,841.89];
    const page=doc.addPage([w,h]),m=fit?0:20;
    const ratio=Math.min((w-2*m)/pic.width,(h-2*m)/pic.height),pw=pic.width*ratio,ph=pic.height*ratio;
    page.drawImage(pic,{x:(w-pw)/2,y:(h-ph)/2,width:pw,height:ph});
   }finally{URL.revokeObjectURL(url);canvas.width=canvas.height=1;}
  }
  combined=new Blob([await doc.save()],{type:'application/pdf'});$('pdf-combine-save').disabled=false;
  status('pdf-combine-progress','พร้อมดาวน์โหลด PDF '+pictures.length+' หน้า · '+kb(combined.size));
 }catch(e){status('pdf-combine-progress',safeError(e,'สร้าง PDF ไม่สำเร็จ ลองดูว่าเปิดไฟล์รูปได้ครบหรือไม่'),true);}
 finally{lock(combControls,false);listPictures();}
});
$('pdf-combine-save').addEventListener('click',()=>{if(combined)download(combined,'รูปภาพ-รวมเป็น-PDF.pdf');});
const xmlEsc=s=>s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[x]);
const declaration='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
function wordDoc(pages){
 const p=text=>'<w:p><w:pPr><w:spacing w:after="85"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Tahoma" w:hAnsi="Tahoma" w:cs="Tahoma"/><w:lang w:val="th-TH"/></w:rPr><w:t xml:space="preserve">'+xmlEsc(text)+'</w:t></w:r></w:p>';
 const body=pages.map(x=>x.length?x.map(p).join(''):p('')).join('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
 const ns='http://schemas.openxmlformats.org';
 return zipStored([
 ['[Content_Types].xml',declaration+'<Types xmlns="'+ns+'/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
 ['_rels/.rels',declaration+'<Relationships xmlns="'+ns+'/package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
 ['word/document.xml',declaration+'<w:document xmlns:w="'+ns+'/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>']
 ],wordMime);
}
function linesOf(items){
 const all=[];let pending='',prev,lastY,lastFont=10;
 const end=()=>{if(pending.trim())all.push(pending.trim());pending='';prev=null;lastY=undefined;};
 for(const item of items){
  if(typeof item.str!=='string')continue;
  const y=item.transform?.[5], x=item.transform?.[4], ht=item.height||lastFont;
  if(lastY!==undefined&&y!==undefined&&Math.abs(lastY-y)>Math.max(3,Math.min(ht,lastFont)*.58))end();
  if(item.str){
   const gap=x!==undefined&&prev?.x!==undefined?x-(prev.x+prev.width):0;
   if(gap>Math.max(1.2,ht*.18)&&pending&&!/\s$/.test(pending)&&!(/^\s/.test(item.str)))pending+=' ';
   pending+=item.str;
  }
  prev={x,width:item.width||0};lastY=y;lastFont=ht;
  if(item.hasEOL)end();
 }
 end();return all;
}
let msWord=null, wordName='';
function resetWord(){msWord=null;$('pdf-word-run').disabled=!$('pdf-word-file').files[0];$('pdf-word-save').disabled=true;status('pdf-word-progress','');}
$('pdf-word-file').addEventListener('change',resetWord);
$('pdf-word-run').addEventListener('click',async()=>{
 const file=$('pdf-word-file').files[0];if(!file)return;
 resetWord();lock(['pdf-word-run','pdf-word-file'],true);status('pdf-word-progress','กำลังเปิด PDF…');
 let state;
 try{
  state=await readPdf(file);const out=[];let chars=0;
  for(let i=1;i<=state.doc.numPages;i++){
   status('pdf-word-progress','กำลังอ่านหน้า '+i+' / '+state.doc.numPages);
   const page=await state.doc.getPage(i);
   const lines=linesOf((await page.getTextContent()).items);out.push(lines);
   chars+=lines.reduce((n,x)=>n+x.length,0);if(chars>600000)throw problem('ข้อความมีขนาดใหญ่เกินไป กรุณาแบ่ง PDF ก่อนแปลง');
   page.cleanup();
  }
  if(!out.some(x=>x.length))throw problem('ไม่พบข้อความที่แก้ไขได้ ไฟล์นี้อาจเป็นภาพสแกน รุ่นนี้ยังไม่รองรับการอ่านข้อความจากภาพ');
  msWord=await wordDoc(out);wordName=baseName(file.name)+'.docx';$('pdf-word-save').disabled=false;
  const blank=out.filter(x=>!x.length).length;
  status('pdf-word-progress',blank?'พร้อมดาวน์โหลด · มี '+blank+' หน้าที่ไม่พบข้อความ':'พร้อมดาวน์โหลด Word · ข้อความ '+out.length+' หน้า');
 }catch(e){status('pdf-word-progress',safeError(e,'แปลงเป็น Word ไม่สำเร็จ ลองไฟล์ PDF อื่น'),true);}
 finally{if(state)await state.task.destroy().catch(()=>{});lock(['pdf-word-run','pdf-word-file'],false);}
});
$('pdf-word-save').addEventListener('click',()=>{if(msWord)download(msWord,wordName);});
})();
