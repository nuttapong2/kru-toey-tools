"use strict";
(() => {
const el=id=>document.getElementById('poster-'+id);
const P=72/25.4,M=10,limit=36;
const $=el;
let image=null,name='',epoch=0,busy=false,preferred='width',geometry=null,reader,writer;
const msg=(s,error=false)=>{$('status').textContent=s;$('status').classList.toggle('error',error);};
const err=s=>Object.assign(new Error(s),{friendly:true});
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const clean=c=>{if(c){c.width=1;c.height=1;}};
const asset=path=>new URL(path,location.href).href;
function pdfReader(){
 if(!reader)reader=import(asset('vendor/pdf.min.mjs')).then(lib=>{
  lib.GlobalWorkerOptions.workerSrc=asset('vendor/pdf.worker.min.mjs');return lib;
 }).catch(e=>{reader=null;throw e;});
 return reader;
}
function pdfWriter(){
 if(window.PDFLib)return Promise.resolve(window.PDFLib);
 if(!writer)writer=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src=asset('vendor/pdf-lib.min.js');
  s.onload=()=>window.PDFLib?resolve(window.PDFLib):reject(new Error('PDF library'));
  s.onerror=()=>{s.remove();reject(new Error('PDF library'));};document.head.append(s);
 }).catch(e=>{writer=null;throw e;});
 return writer;
}
async function readPhoto(f){
 const url=URL.createObjectURL(f);
 try{
  const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});
  const w=img.naturalWidth,h=img.naturalHeight;
  if(!w||!h||w*h>50000000)throw err('รูปใหญ่เกินไป กรุณาย่อรูปก่อน');
  const k=Math.min(1,6400/Math.max(w,h),Math.sqrt(26000000/(w*h)));
  const out=canvas(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)));
  const ctx=out.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,out.width,out.height);ctx.drawImage(img,0,0,out.width,out.height);
  return out;
 }finally{URL.revokeObjectURL(url);}
}
async function readPDF(f){
 const js=await pdfReader(), loading=js.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false,enableXfa:false});
 try{
  const d=await loading.promise;
  if(d.numPages!==1)throw err('กรุณาใช้ PDF 1 หน้า หรือแยกหน้าที่ต้องการก่อน');
  const page=await d.getPage(1),b=page.getViewport({scale:1});
  const v=page.getViewport({scale:Math.min(5,6000/Math.max(b.width,b.height),Math.sqrt(24000000/(b.width*b.height)))});
  const out=canvas(Math.ceil(v.width),Math.ceil(v.height));
  await page.render({canvasContext:out.getContext('2d'),viewport:v,background:'#fff'}).promise;
  return out;
 }catch(e){if(e?.name==='PasswordException')throw err('PDF มีรหัสผ่าน กรุณาใช้สำเนาที่ปลดล็อกแล้ว');throw e;}
 finally{await loading.destroy().catch(()=>{});}
}
const updateButton=()=>{$('export').disabled=!geometry||busy;};
const mode=()=>$('mode').value;
const isCustom=()=>mode()==='size';
function synchronize(from){
 if(!image)return;
 const width=Number($('width').value),height=Number($('height').value);
 if(from==='height'){if(height>0)$('width').value=(height*image.width/image.height).toFixed(1);}
 else if(width>0)$('height').value=(width*image.height/image.width).toFixed(1);
}
function calculate(){
 const landscape=$('orientation').value==='landscape';
 const paperW=landscape?297:210,paperH=landscape?210:297;
 const pageW=paperW-2*M,pageH=paperH-2*M,overlap=Number($('overlap').value),stepX=pageW-overlap,stepY=pageH-overlap;
 let cols=Number($('cols').value),rows=Number($('rows').value),w,h,x=0,y=0;
 if(isCustom()){
  const a=Number($(preferred).value)*10;
  if(!Number.isFinite(a)||a<50||a>2000)throw err('ใส่ขนาดด้านที่ต้องการระหว่าง 5–200 ซม.');
  if(preferred==='height'){h=a;w=h*image.width/image.height;}
  else{w=a;h=w*image.height/image.width;}
  cols=Math.max(1,1+Math.ceil((w-pageW)/stepX-1e-9));rows=Math.max(1,1+Math.ceil((h-pageH)/stepY-1e-9));
 }else{
  const gW=pageW+(cols-1)*stepX,gH=pageH+(rows-1)*stepY;
  const k=Math.min(gW/image.width,gH/image.height);
  w=image.width*k;h=image.height*k;x=(gW-w)/2;y=(gH-h)/2;
 }
 if(cols*rows>limit)throw err('ขนาดนี้ต้องใช้ '+cols*rows+' แผ่น เกินขีดจำกัด 36 แผ่น ลองลดขนาดหรือเปลี่ยนแนวกระดาษ');
 const gW=pageW+(cols-1)*stepX,gH=pageH+(rows-1)*stepY;
 let blank=0;
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const l=c*stepX,t=r*stepY;
  if(Math.min(l+pageW,x+w)-Math.max(l,x)<.01||Math.min(t+pageH,y+h)-Math.max(t,y)<.01)blank++;
 }
 return {paperW,paperH,pageW,pageH,overlap,stepX,stepY,cols,rows,w,h,x,y,gW,gH,blank,guides:$('guides').checked};
}
const cm=mm=>new Intl.NumberFormat('th-TH',{maximumFractionDigits:1}).format(mm/10);
function draw(g){
 const c=$('canvas'),k=Math.min(670/g.gW,620/g.gH);
 c.width=Math.ceil(g.gW*k);c.height=Math.ceil(g.gH*k);
 const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
 ctx.drawImage(image,g.x*k,g.y*k,g.w*k,g.h*k);
 ctx.setLineDash([5,4]);ctx.lineWidth=1.3;ctx.strokeStyle='#2365b6';
 for(let a=1;a<g.cols;a++){const x=a*g.stepX*k;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,c.height);ctx.stroke();}
 for(let b=1;b<g.rows;b++){const y=b*g.stepY*k;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(c.width,y);ctx.stroke();}
 c.hidden=false;$('empty').hidden=true;$('summary').hidden=false;$('hint').hidden=false;
 const count=g.cols*g.rows;
 $('summary').textContent=count+' แผ่น ('+g.cols+' กว้าง × '+g.rows+' สูง) · งาน '+cm(g.w)+' × '+cm(g.h)+' ซม.';
}
function refresh(){
 $('grid').hidden=isCustom();$('size').hidden=!isCustom();
 geometry=null;updateButton();
 if(!image)return;
 try{
  geometry=calculate();draw(geometry);updateButton();
  const g=geometry, dpi=Math.min(image.width*25.4/g.w,image.height*25.4/g.h);
  msg(g.blank?'มี '+g.blank+' แผ่นที่ไม่มีส่วนของภาพ เพราะสัดส่วนต้นฉบับไม่พอดีกับตาราง ลองเปลี่ยนจำนวนแผ่นต่อแถวหรือแนวกระดาษ':dpi<100?'รูปอาจไม่คมเมื่อขยายถึงขนาดนี้ แนะนำใช้ต้นฉบับความละเอียดสูงขึ้น':'พร้อมทำ PDF สำหรับพิมพ์');
 }catch(e){$('canvas').hidden=true;$('summary').hidden=true;$('hint').hidden=true;$('empty').hidden=false;$('empty').textContent='ปรับขนาดหรือจำนวนแผ่นเพื่อดูตัวอย่าง';msg(e?.friendly?e.message:'จัดวางภาพไม่ได้ กรุณาลองใหม่',true);}
}
for(const id of ['mode','cols','rows','orientation','overlap','guides'])$(id).addEventListener('change',refresh);
for(const id of ['width','height'])$(id).addEventListener('input',()=>{preferred=id;synchronize(id);refresh();});
$('file').addEventListener('change',async()=>{
 const token=++epoch,f=$('file').files[0];clean(image);image=null;geometry=null;busy=false;updateButton();
 $('canvas').hidden=true;$('summary').hidden=true;$('hint').hidden=true;$('empty').hidden=false;$('empty').textContent='เลือกไฟล์เพื่อดูภาพรวมและรอยต่อ';
 if(!f){msg('');return;}
 if(f.size>30*1024*1024){msg('กรุณาเลือกไฟล์ไม่เกิน 30 MB',true);return;}
 const isPDF=f.type==='application/pdf'||/\.pdf$/i.test(f.name),isImage=/\.(png|jpe?g|webp)$/i.test(f.name)||/^image\/(png|jpeg|webp)$/.test(f.type);
 if(!isPDF&&!isImage){msg('กรุณาเลือก JPG, PNG, WebP หรือ PDF หน้าเดียว',true);return;}
 msg('กำลังเปิดต้นฉบับ…');
 try{
  const c=await (isPDF?readPDF(f):readPhoto(f));
  if(token!==epoch){clean(c);return;}
  image=c;name=f.name.replace(/\.[^.]+$/,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim().slice(0,75)||'โปสเตอร์';
  synchronize(preferred);refresh();
 }catch(e){if(token===epoch)msg(e?.friendly?e.message:'เปิดไฟล์ไม่ได้ กรุณาตรวจสอบไฟล์แล้วลองใหม่',true);}
});
const asBlob=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('encode')),'image/png'));
function marks(page,lib,left,top,right,bottom,h){
 const line=(x1,y1,x2,y2)=>page.drawLine({start:{x:x1*P,y:(h-y1)*P},end:{x:x2*P,y:(h-y2)*P},thickness:.5,color:lib.rgb(.38,.42,.5)});
 for(const x of [left,right]){
  line(x,top-3,x,top-1);line(x,bottom+1,x,bottom+3);
 }
 for(const y of [top,bottom]){
  line(left-3,y,left-1,y);line(right+1,y,right+3,y);
 }
}
$('export').addEventListener('click',async()=>{
 if(!geometry||busy)return;
 const token=epoch,g=geometry, filename=name+'-โปสเตอร์-'+g.cols*g.rows+'แผ่น.pdf', c=image;
 busy=true;updateButton();msg('กำลังสร้าง PDF…');
 try{
  const blob=await asBlob(c),lib=await pdfWriter(),d=await lib.PDFDocument.create();
  const img=await d.embedPng(await blob.arrayBuffer()), font=g.guides?await d.embedFont(lib.StandardFonts.Helvetica):null;
  d.setTitle('Poster - '+g.cols+' x '+g.rows+' sheets');
  for(let r=0;r<g.rows;r++)for(let i=0;i<g.cols;i++){
   const page=d.addPage([g.paperW*P,g.paperH*P]),a=i*g.stepX,b=r*g.stepY;
   const l=Math.max(a,g.x),t=Math.max(b,g.y),rr=Math.min(a+g.pageW,g.x+g.w),bb=Math.min(b+g.pageH,g.y+g.h);
   if(rr-l>.01&&bb-t>.01){
    page.pushOperators(lib.pushGraphicsState(),lib.rectangle(M*P,M*P,g.pageW*P,g.pageH*P),lib.clip(),lib.endPath());
    page.drawImage(img,{x:(M+g.x-a)*P,y:(g.paperH-M+b-g.y-g.h)*P,width:g.w*P,height:g.h*P});
    page.pushOperators(lib.popGraphicsState());
    if(g.guides)marks(page,lib,M+l-a,M+t-b,M+rr-a,M+bb-b,g.paperH);
   }
   if(font){
    const label='A4  |  R'+(r+1)+' C'+(i+1)+'  |  '+(r*g.cols+i+1)+' / '+(g.rows*g.cols)+(rr-l<=.01||bb-t<=.01?'  |  BLANK':'');
    page.drawText(label,{x:M*P,y:(g.paperH-5)*P,size:7,font,color:lib.rgb(.28,.32,.39)});
   }
  }
  const bytes=await d.save();if(token!==epoch)return;
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})), a=document.createElement('a');
  a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  msg('ดาวน์โหลดแล้ว • พิมพ์ A4 ขนาดจริง 100% แล้วเรียงตามเลขแผ่น');
 }catch(e){if(token===epoch)msg('สร้าง PDF ไม่ได้ กรุณาลองไฟล์ขนาดเล็กลง',true);}
 finally{if(token===epoch){busy=false;updateButton();}}
});
})();