"use strict";
(() => {
const el=id=>document.getElementById('a4-two-'+id);
const [file,margin,guide,preview,empty,pdf,png,notice]=['file','margin','guide','preview','empty','pdf','png','status'].map(el);
const W=297,H=210,Gap=10,pt=72/25.4, maxBytes=30*1024*1024;
let source=null, fileName='', revision=0, busy=false, pdfjsPromise, pdfLibPromise;
const alert=(text,error=false)=>{notice.textContent=text;notice.classList.toggle('error',error);};
const buttons=()=>{pdf.disabled=png.disabled=!source||busy;};
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const asset=path=>new URL(path,location.href).href;
function pdfReader(){
 if(!pdfjsPromise)pdfjsPromise=import(asset('vendor/pdf.min.mjs')).then(lib=>{
  lib.GlobalWorkerOptions.workerSrc=asset('vendor/pdf.worker.min.mjs');return lib;
 }).catch(error=>{pdfjsPromise=null;throw error;});
 return pdfjsPromise;
}
function pdfWriter(){
 if(window.PDFLib)return Promise.resolve(window.PDFLib);
 if(!pdfLibPromise)pdfLibPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src=asset('vendor/pdf-lib.min.js');
  script.onload=()=>window.PDFLib?resolve(window.PDFLib):reject(new Error('PDF writer'));
  script.onerror=()=>{script.remove();reject(new Error('PDF writer'));};document.head.append(script);
 }).catch(error=>{pdfLibPromise=null;throw error;});
 return pdfLibPromise;
}
const fail=message=>Object.assign(new Error(message),{friendly:true});
function clearImage(c){if(c){c.width=1;c.height=1;}}
async function readImage(f){
 const url=URL.createObjectURL(f);
 try{
  const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});
  const w=img.naturalWidth,h=img.naturalHeight;
  if(!w||!h||w*h>45000000)throw fail('รูปมีขนาดใหญ่เกินไป กรุณาย่อรูปก่อน');
  const k=Math.min(1,3600/Math.max(w,h)), out=canvas(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)));
  const ctx=out.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,out.width,out.height);ctx.drawImage(img,0,0,out.width,out.height);
  return out;
 }finally{URL.revokeObjectURL(url);}
}
async function readPDF(f){
 const js=await pdfReader(), loading=js.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false,enableXfa:false});
 try{
  const doc=await loading.promise;
  if(doc.numPages!==1)throw fail('เครื่องมือนี้รับ PDF 1 หน้า กรุณาแยกหน้าที่ต้องการก่อน');
  const page=await doc.getPage(1), base=page.getViewport({scale:1});
  const vp=page.getViewport({scale:Math.min(300/72,3600/Math.max(base.width,base.height))});
  const out=canvas(Math.ceil(vp.width),Math.ceil(vp.height));
  await page.render({canvasContext:out.getContext('2d'),viewport:vp,background:'#fff'}).promise;
  return out;
 }catch(error){
  if(error?.name==='PasswordException')throw fail('PDF มีรหัสผ่าน กรุณาเลือกสำเนาที่ปลดล็อกแล้ว');
  throw error;
 }finally{await loading.destroy().catch(()=>{});}
}
function geometry(input,m){
 const slotW=(W-2*m-Gap)/2, slotH=H-2*m;
 const scale=Math.min(slotW/input.width,slotH/input.height);
 const width=input.width*scale,height=input.height*scale,dx=(slotW-width)/2;
 return {positions:[m+dx,m+slotW+Gap+dx],y:(H-height)/2,width,height};
}
function paint(output,input,m,line,w){
 output.width=w;output.height=Math.round(w*H/W);
 const ctx=output.getContext('2d'), g=geometry(input,m);
 ctx.fillStyle='#fff';ctx.fillRect(0,0,output.width,output.height);
 ctx.scale(output.width/W,output.height/H);
 ctx.imageSmoothingQuality='high';
 for(const x of g.positions)ctx.drawImage(input,x,g.y,g.width,g.height);
 if(line){
  ctx.strokeStyle='#777';ctx.lineWidth=.18;ctx.setLineDash([1.65,1.65]);
  ctx.beginPath();ctx.moveTo(W/2,m*.55);ctx.lineTo(W/2,H-m*.55);ctx.stroke();
 }
}
function render(){
 if(!source)return;
 paint(preview,source,Number(margin.value),guide.checked,1188);
 preview.hidden=false;empty.hidden=true;
}
file.addEventListener('change',async()=>{
 const token=++revision,f=file.files[0];
 clearImage(source);source=null;busy=false;fileName='';preview.hidden=true;empty.hidden=false;buttons();
 if(!f){alert('');return;}
 const isPDF=f.type==='application/pdf'||/\.pdf$/i.test(f.name);
 const isImage=/\.(png|jpe?g|webp)$/i.test(f.name)||/^image\/(png|jpeg|webp)$/.test(f.type);
 if(!isPDF&&!isImage){alert('กรุณาเลือก JPG, PNG, WebP หรือ PDF 1 หน้า',true);return;}
 if(f.size>maxBytes){alert('กรุณาเลือกไฟล์ไม่เกิน 30 MB',true);return;}
 alert('กำลังจัดวางใบงาน…');
 try{
  const decoded=await (isPDF?readPDF(f):readImage(f));
  if(token!==revision){clearImage(decoded);return;}
  source=decoded;fileName=f.name.replace(/\.[^.]*$/,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim().slice(0,90)||'ใบงาน';
  render();buttons();alert('พร้อมดาวน์โหลด • 2 ชุดต่อแผ่น');
 }catch(error){if(token===revision)alert(error?.friendly?error.message:'เปิดไฟล์ไม่ได้ กรุณาตรวจสอบไฟล์แล้วลองอีกครั้ง',true);}
});
margin.addEventListener('change',render);guide.addEventListener('change',render);
const encode=(c,mime,quality)=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('encode')),mime,quality));
function save(blob,name){
 const url=URL.createObjectURL(blob), a=document.createElement('a');a.href=url;a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function with300dpi(blob){
 const a=new Uint8Array(await blob.arrayBuffer()), v=new DataView(a.buffer);
 // Replace a pre-existing density chunk with a 300 dpi pHYs chunk just after IHDR.
 const pieces=[a.subarray(0,8)];
 const chunk=new Uint8Array(21), out=new DataView(chunk.buffer);
 out.setUint32(0,9);chunk.set([112,72,89,115],4);
 out.setUint32(8,11811);out.setUint32(12,11811);chunk[16]=1;
 let crc=0xffffffff;
 for(let i=4;i<17;i++){crc^=chunk[i];for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 out.setUint32(17,(crc^0xffffffff)>>>0);
 for(let o=8;o+12<=a.length;){
  const end=o+12+v.getUint32(o);if(end>a.length)throw new Error('PNG chunk');
  const type=v.getUint32(o+4);
  if(type!==0x70485973)pieces.push(a.subarray(o,end));
  if(type===0x49484452)pieces.push(chunk);
  o=end;
 }
 return new Blob(pieces,{type:'image/png'});
}
async function exportFile(type){
 if(!source||busy)return;
 const token=revision, input=source, m=Number(margin.value), line=guide.checked, name=fileName+'-A4-2ชุด';
 busy=true;buttons();alert('กำลังเตรียมไฟล์…');
 try{
  let out;
  if(type==='png'){
   const scratch=canvas(1,1);paint(scratch,input,m,line,3508);
   try{out=await with300dpi(await encode(scratch,'image/png'));}finally{clearImage(scratch);}
  }else{
   const data=await encode(input,'image/png');const lib=await pdfWriter(), doc=await lib.PDFDocument.create();
   const page=doc.addPage([W*pt,H*pt]), img=await doc.embedPng(await data.arrayBuffer()), g=geometry(input,m);
   for(const x of g.positions) page.drawImage(img,{x:x*pt,y:(H-g.y-g.height)*pt,width:g.width*pt,height:g.height*pt});
   if(line)page.drawLine({start:{x:W*pt/2,y:m*.55*pt},end:{x:W*pt/2,y:(H-m*.55)*pt},thickness:.18*pt,dashArray:[1.65*pt,1.65*pt],color:lib.rgb(.47,.47,.47)});
   out=new Blob([await doc.save()],{type:'application/pdf'});
  }
  if(token===revision){save(out,name+'.'+type);alert('ดาวน์โหลดแล้ว • พิมพ์ A4 แนวนอน ขนาดจริง 100%');}
 }catch(error){if(token===revision)alert('สร้างไฟล์ไม่ได้ กรุณาลองใหม่หรือเลือกไฟล์ขนาดเล็กลง',true);}
 finally{if(token===revision){busy=false;buttons();}}
}
pdf.addEventListener('click',()=>exportFile('pdf'));png.addEventListener('click',()=>exportFile('png'));
})();