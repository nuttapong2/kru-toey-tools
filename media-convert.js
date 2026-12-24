(()=>{"use strict";
const el=id=>document.getElementById(id), link=el("yt-link"), studio=el("yt-studio"), linkStatus=el("yt-link-status"), file=el("mp4-file"), quality=el("mp4-quality"), go=el("mp4-convert"), cancel=el("mp4-cancel"), info=el("mp4-info"), bar=el("mp4-progress"), status=el("mp4-status"), save=el("mp4-save"), preview=el("mp4-preview"), right=el("mp4-rights"), format=el("media-format"), resolution=el("media-resolution"), audioPreview=el("mp3-preview"), previewTitle=el("media-preview-title");
let resultUrl="", active=null, running=false, cancelled=false, modulePromise=null, mp3Ready=false;
function videoId(text){
 const raw=text.trim();if(!raw)return "";
 let u;try{u=new URL(raw.includes("://")?raw:"https://"+raw);}catch{return null;}
 if(!["https:","http:"].includes(u.protocol)||u.username||u.password||u.port)return null;
 const host=u.hostname.toLowerCase(),parts=u.pathname.split("/").filter(Boolean);let id=null;
 if(host==="youtu.be")id=parts.length===1?parts[0]:null;
 else if(["youtube.com","www.youtube.com","m.youtube.com","music.youtube.com"].includes(host)){
   if(u.pathname==="/watch")id=u.searchParams.get("v");
   else if(["shorts","live","embed"].includes(parts[0])&&parts.length===2)id=parts[1];
 }
 return /^[A-Za-z0-9_-]{11}$/.test(id||"")?id:null;
}
function setLink(){
 const id=videoId(link.value);studio.href=id?"https://studio.youtube.com/video/"+id+"/edit":"https://studio.youtube.com/";
 linkStatus.textContent=id===null?"ลิงก์ไม่ถูกต้อง ลองคัดลอกลิงก์ YouTube ใหม่":id?"เปิดหน้าจัดการวิดีโอนี้ด้วยบัญชีเจ้าของช่อง":"เปิด YouTube Studio เพื่อเลือกคลิปที่คุณอัปโหลดเอง";
 linkStatus.classList.toggle("error",id===null);studio.toggleAttribute("aria-disabled",id===null);
}
link.addEventListener("input",setLink);studio.addEventListener("click",e=>{if(videoId(link.value)===null)e.preventDefault()});setLink();
function refresh(){go.disabled=running||!file.files.length||!right.checked;file.disabled=running;quality.disabled=running;format.disabled=running;right.disabled=running;cancel.hidden=!running;cancel.disabled=!active;}
function clearResult(){if(resultUrl){URL.revokeObjectURL(resultUrl);resultUrl="";}save.hidden=true;save.removeAttribute("href");preview.hidden=true;preview.removeAttribute("src");preview.load();audioPreview.hidden=true;audioPreview.removeAttribute("src");audioPreview.load();bar.value=0;}
function setStatus(s,err=false){status.textContent=s;status.classList.toggle("error",err);}
function choose(){clearResult();const f=file.files[0];info.textContent=f?f.name+" • "+(f.size/1048576).toFixed(1)+" MB":"ยังไม่ได้เลือกไฟล์";setStatus("");refresh();}
function formatChanged(){clearResult();setStatus("");const audio=format.value==="mp3";resolution.hidden=audio;go.textContent=audio?"แปลงเป็น MP3":"แปลงเป็น MP4";previewTitle.textContent=audio?"MP3 พร้อมนำไปใช้งาน":"MP4 พร้อมนำไปตัดต่อ";refresh();}
format.addEventListener("change",formatChanged);file.addEventListener("change",choose);right.addEventListener("change",refresh);quality.addEventListener("change",()=>{clearResult();setStatus("");refresh()});cancel.addEventListener("click",async()=>{if(active){cancelled=true;cancel.disabled=true;try{await active.cancel()}catch{}}});
async function getLibrary(){if(!modulePromise)modulePromise=import("https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.mjs").catch(e=>{modulePromise=null;throw e});return modulePromise}
go.addEventListener("click",async()=>{
 const f=file.files[0], isMp3=format.value==="mp3", ext=isMp3?"mp3":"mp4";if(running||!f||!right.checked)return;clearResult();running=true;cancelled=false;refresh();let input;
 try{
  if(f.size>200*1024*1024)throw new Error("เพื่อป้องกันหน่วยความจำเต็ม โปรดใช้ไฟล์ไม่เกิน 200 MB ต่อครั้ง");
  setStatus("กำลังเตรียมตัวแปลง…");
  const lib=await getLibrary();if(cancelled)return;
  if(isMp3&&!mp3Ready){if(!(await lib.canEncodeAudio("mp3"))){const mod=await import("https://cdn.jsdelivr.net/npm/@mediabunny/mp3-encoder@1.66.8/dist/bundles/mediabunny-mp3-encoder.mjs");mod.registerMp3Encoder();}mp3Ready=true;}
  input=new lib.Input({source:new lib.BlobSource(f),formats:lib.ALL_FORMATS});
  const track=await input.getPrimaryVideoTrack(), audioTrack=await input.getPrimaryAudioTrack();
  if(isMp3&&!audioTrack)throw new Error("ไฟล์นี้ไม่มีแทร็กเสียง");
  if(!isMp3&&!track)throw new Error("ไฟล์นี้ไม่มีภาพวิดีโอ กรุณาเลือกรูปแบบ MP3");
  const opts=isMp3?{discard:true}:{codec:"avc"};if(!isMp3){const w=await track.getDisplayWidth(),h=await track.getDisplayHeight(),q=Number(quality.value);if(q>0&&Math.min(w,h)>q){if(w>=h)opts.height=q;else opts.width=q;}}
  const output=new lib.Output({format:isMp3?new lib.Mp3OutputFormat():new lib.Mp4OutputFormat(),target:new lib.BufferTarget()});
  active=await lib.Conversion.init({input,output,tracks:"primary",video:opts,audio:isMp3?{codec:"mp3",numberOfChannels:2}:{codec:"aac"}});
  if(!active.isValid||active.discardedTracks.some(d=>(!isMp3&&track&&d.track.id===track.id)||(audioTrack&&d.track.id===audioTrack.id)))throw new Error("เบราว์เซอร์นี้ไม่รองรับการแปลงไฟล์นี้ ลองใช้ Chrome หรือ Edge รุ่นล่าสุด");
  refresh();setStatus("กำลังแปลงไฟล์…");active.onProgress=p=>{bar.value=Math.max(0,Math.min(100,p*100));setStatus("กำลังแปลง… "+Math.floor(bar.value)+"%")};
  await active.execute();if(cancelled)return;
  const data=output.target.buffer;if(!data||!data.byteLength)throw new Error("ไม่พบไฟล์ผลลัพธ์");
  const blob=new Blob([data],{type:isMp3?"audio/mpeg":"video/mp4"});resultUrl=URL.createObjectURL(blob);
  save.href=resultUrl;save.download=f.name.replace(/\.[^.]+$/,"")+"-converted."+ext;save.textContent="ดาวน์โหลด "+ext.toUpperCase();save.hidden=false;const player=isMp3?audioPreview:preview;player.src=resultUrl;player.hidden=false;bar.value=100;
  setStatus("แปลงสำเร็จ • "+(blob.size/1048576).toFixed(1)+" MB");
 }catch(e){clearResult();setStatus(cancelled?"ยกเลิกการแปลงแล้ว":(e?.message||"แปลงไฟล์ไม่สำเร็จ"),!cancelled);}
 finally{if(input)try{input.dispose()}catch{}active=null;running=false;refresh();}
});
window.addEventListener("pagehide",()=>{if(resultUrl)URL.revokeObjectURL(resultUrl)});refresh();
})();