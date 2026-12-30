(()=>{"use strict";
const $=id=>document.getElementById("wh-"+id);
if(!$("disc"))return;
const limit=100,key="kru-toey-wheel-v1",NS="http://www.w3.org/2000/svg";
const palette=["#ffd0df","#ffe4a9","#beeade","#c9e4ff","#dcc9ff","#ffd6bb","#d1eff4","#f4c9ed"];
const initial=()=>({entries:Array.from({length:40},(_,i)=>String(i+1)),history:[],seen:[],round:0,noRepeat:true});
let state=initial(),spinning=false,dirty=false,finishTimer=0,confettiTimer=0;
const validList=a=>Array.isArray(a)&&a.length>=1&&a.length<=limit&&a.every(s=>typeof s==="string"&&s.length>0&&s.length<=120)&&new Set(a).size===a.length;
try{
 const saved=JSON.parse(localStorage.getItem(key)||"null");
 if(saved&&validList(saved.entries)&&Array.isArray(saved.history)&&Array.isArray(saved.seen)&&saved.history.every(s=>saved.entries.includes(s))&&saved.seen.every(s=>saved.entries.includes(s))&&Number.isInteger(saved.round)&&saved.round>=saved.history.length){
  state={entries:saved.entries,history:saved.history.slice(-500),seen:[...new Set(saved.seen)],round:saved.round,noRepeat:saved.noRepeat!==false};
 }
}catch(_){}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch(_){}}
const eligible=()=>state.noRepeat?state.entries.filter(v=>!state.seen.includes(v)):state.entries.slice();
function parseInput(){
 const lines=$("input").value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const entries=[...new Set(lines)];
 if(!entries.length||entries.length>limit||entries.some(s=>s.length>120))throw Error("ใส่ 1–100 รายการ แต่ละรายการไม่เกิน 120 ตัวอักษร");
 return {entries,duplicates:lines.length-entries.length};
}
function svgEl(tag,attrs={},label){
 const el=document.createElementNS(NS,tag);
 Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,String(v)));
 if(label!==undefined)el.textContent=label;
 return el;
}
function labelFor(s,max){
 const a=Array.from(s);
 return a.length>max?a.slice(0,Math.max(1,max-1)).join("")+"…":s;
}
function point(a,r=190){const t=a*Math.PI/180;return [200+r*Math.cos(t),200+r*Math.sin(t)]}
function drawWheel(pool){
 const d=$("disc");d.style.transition="none";d.style.transform="rotate(0deg)";d.replaceChildren();
 d.append(svgEl("circle",{cx:200,cy:200,r:199,fill:"#fffdfb"}));
 if(!pool.length){
  d.append(svgEl("circle",{cx:200,cy:200,r:190,fill:"#f6dfed",stroke:"#fff", "stroke-width":4}));
  d.append(svgEl("text",{x:200,y:115,"text-anchor":"middle",fill:"#81345d","font-size":24,"font-weight":800},"ครบแล้ว!"));
  return;
 }
 const n=pool.length,step=360/n;
 pool.forEach((entry,i)=>{
  const mid=-90+i*step,a=mid-step/2,b=mid+step/2,col=palette[i%palette.length];
  if(n===1){d.append(svgEl("circle",{cx:200,cy:200,r:190,fill:col,stroke:"#fff","stroke-width":2}));}
  else{
   const p=point(a),q=point(b);
   d.append(svgEl("path",{d:"M200 200 L"+p.join(" ")+" A190 190 0 "+(step>180?1:0)+" 1 "+q.join(" ")+" Z",fill:col,stroke:"#fffdfb","stroke-width":n>60?.7:1.6}));
  }
  const radius=n<=8?122:n<=24?127:n<=50?148:164;
  const fontSize=n<=8?23:n<=16?18:n<=40?13:n<=60?10:8;
  const maxChars=n<=8?13:n<=24?11:n<=50?7:3;
  const left=Math.cos(mid*Math.PI/180)<-.001;
  const g=svgEl("g",{transform:"translate(200 200) rotate("+mid+")"});
  const t=svgEl("text",{x:radius,y:0,"dominant-baseline":"central","text-anchor":"middle",fill:"#4c2852","font-size":fontSize,"font-weight":"750",transform:left?"rotate(180 "+radius+" 0)":""},labelFor(entry,maxChars));
  t.append(svgEl("title",{},entry));
  g.append(t);d.append(g);
 });
 d.append(svgEl("circle",{cx:200,cy:200,r:191,fill:"none",stroke:"#fff","stroke-width":3}));
 for(let i=0;i<48;i++){const [x,y]=point(i*7.5,195);d.append(svgEl("circle",{cx:x,cy:y,r:2,fill:i%2?"#f4cae6":"#f8d8a0"}));}
 d.setAttribute("aria-label","วงล้อ "+n+" ตัวเลือก");
}
function update(){
 const pool=eligible();
 $("total").textContent=state.entries.length;
 $("drawn").textContent=state.seen.length;
 $("left").textContent=pool.length;
 $("no-repeat").checked=state.noRepeat;
 for(const id of ["input","min","max","make","apply","reset","no-repeat"])$(id).disabled=spinning;
 $("spin").disabled=spinning||dirty||!pool.length;
 $("spin").textContent=spinning?"🎡 กำลังหมุน…":pool.length?"🎡 หมุนวงล้อ!":"🎉 สุ่มครบแล้ว";
 $("copy").disabled=!state.history.length;
 $("empty").hidden=state.history.length>0;
 const list=$("history");list.replaceChildren();
 const shown=state.history.slice(-100);list.start=state.round-shown.length+1;
 for(const value of shown){const li=document.createElement("li");li.textContent=value;list.append(li);}
}
function result(value,label="ผู้โชคดีคือ..."){
 $("result-box").classList.remove("win");$("result-label").textContent=label;$("result").textContent=value;
}
function inputStatus(){
 try{const {entries,duplicates}=parseInput();$("input-note").textContent=entries.length+" รายการ"+(duplicates?" · ตัดรายการซ้ำ "+duplicates+" รายการ":"")+(dirty?" · กดใช้รายการนี้ก่อนหมุน":"");}
 catch(e){$("input-note").textContent=e.message;}
}
function refresh(message="พร้อมหมุนแล้ว"){
 dirty=false;$("input").value=state.entries.join("\n");
 drawWheel(eligible());inputStatus();update();$("status").textContent=message;
}
function applyEntries(entries){
 if(spinning)return false;
 const same=entries.join("\n")===state.entries.join("\n");
 if(!same&&state.round&&!window.confirm("ใช้รายการใหม่และล้างประวัติการหมุนเดิมหรือไม่?"))return false;
 if(!same){state={entries,history:[],seen:[],round:0,noRepeat:state.noRepeat};result("?");save();}
 refresh(same?"พร้อมหมุนแล้ว":"พร้อมหมุนรายการใหม่!");
 return true;
}
$("input").addEventListener("input",()=>{dirty=$("input").value.trim()!==state.entries.join("\n");inputStatus();update();$("status").textContent=dirty?"กดใช้รายการนี้เพื่อยืนยันตัวเลือกใหม่":"พร้อมหมุนแล้ว";});
$("apply").addEventListener("click",()=>{try{applyEntries(parseInput().entries)}catch(e){$("status").textContent=e.message;}});
$("make").addEventListener("click",()=>{
 const a=$("min").value.trim(),b=$("max").value.trim(),lo=Number(a),hi=Number(b);
 if(!a||!b||!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||lo< -999999||hi>999999||hi<lo||hi-lo+1>limit){$("status").textContent="ระบุช่วงจำนวนเต็มที่มีไม่เกิน 100 เลข";return;}
 applyEntries(Array.from({length:hi-lo+1},(_,i)=>String(lo+i)));
});
$("reset").addEventListener("click",()=>{
 if(state.round&&!window.confirm("เริ่มหมุนใหม่และล้างประวัติเดิมหรือไม่?"))return;
 state.history=[];state.seen=[];state.round=0;result("?");save();refresh();
});
$("no-repeat").addEventListener("change",()=>{
 state.noRepeat=$("no-repeat").checked;save();drawWheel(eligible());update();
 $("status").textContent=dirty?"กดใช้รายการนี้ก่อนหมุน":eligible().length?(state.noRepeat?"ตัดรายการที่เคยออกแล้ว":"สุ่มซ้ำได้ทุกรอบ"):"ครบทุกตัวเลือกแล้ว กดเริ่มชุดใหม่";
});
function randomIndex(n){
 if(n===1)return 0;
 if(globalThis.crypto&&typeof crypto.getRandomValues==="function"){
  const a=new Uint32Array(1),max=4294967296-4294967296%n;
  do{crypto.getRandomValues(a)}while(a[0]>=max);
  return a[0]%n;
 }
 return Math.floor(Math.random()*n);
}
function reduced(){return typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches}
function confetti(){
 clearTimeout(confettiTimer);const c=$("confetti");c.replaceChildren();
 if(reduced())return;
 for(let i=0;i<28;i++){const s=document.createElement("span");s.style.setProperty("--x",Math.random()*100+"%");s.style.setProperty("--c",palette[i%palette.length]);s.style.setProperty("--d",Math.random()*.35+"s");s.style.setProperty("--r",Math.random()*360+"deg");c.append(s);}
 confettiTimer=setTimeout(()=>c.replaceChildren(),1800);
}
function spin(){
 if(spinning||dirty)return;
 const pool=eligible();if(!pool.length)return;
 const i=randomIndex(pool.length),winner=pool[i],step=360/pool.length,jitter=(Math.random()-.5)*step*.58;
 // Segment i is centered at -90 + i*step. The pointer is at -90.
 const landing=(((-i*step+jitter)%360)+360)%360;
 spinning=true;drawWheel(pool);result("…","กำลังลุ้น!");$("status").textContent="วงล้อกำลังหมุน…";update();
 const d=$("disc"),duration=reduced()?0:3450;
 window.ToolboxGameAudio?.start("wh",duration);
 void d.getBoundingClientRect();d.style.transition=duration?"transform "+duration+"ms cubic-bezier(.12,.7,.13,1)":"none";
 d.style.transform="rotate("+(360*5+landing)+"deg)";
 let settled=false;
 const finish=()=>{
  if(settled)return;settled=true;clearTimeout(finishTimer);d.removeEventListener("transitionend",onEnd);
  state.round++;state.history.push(winner);if(state.history.length>500)state.history.shift();
  if(!state.seen.includes(winner))state.seen.push(winner);
  spinning=false;save();result(winner,"🎉 รอบที่ "+state.round+" ได้!");
  $("result-box").classList.add("win");update();
  const remaining=eligible().length;
  $("status").textContent=state.noRepeat?(remaining?"ตัดรายการนี้แล้ว วงล้อรอบถัดไปเหลือ "+remaining+" รายการ":"ครบทุกตัวเลือกแล้ว! กดเริ่มชุดใหม่เพื่อเล่นอีกครั้ง"):"หมุนอีกครั้งได้เลย";
  confetti();window.ToolboxGameAudio?.finish("wh",!remaining);
 };
 const onEnd=e=>{if(e.target===d&&e.propertyName==="transform")finish()};
 d.addEventListener("transitionend",onEnd);
 finishTimer=setTimeout(finish,duration+150);
}
$("spin").addEventListener("click",spin);
$("copy").addEventListener("click",async()=>{
 const data=state.history.map((s,i)=>(state.round-state.history.length+i+1)+". "+s).join("\n");
 try{await navigator.clipboard.writeText(data);$("status").textContent="คัดลอกผลการหมุนแล้ว";}
 catch(_){const a=document.createElement("a"),url=URL.createObjectURL(new Blob([data],{type:"text/plain;charset=utf-8"}));a.href=url;a.download="ผลวงล้อ.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
});
const stage=$("stage"),full=$("full");
function fullText(){full.textContent=document.fullscreenElement===stage||stage.classList.contains("wh-expanded")?"⛶ ออกจากเต็มจอ":"⛶ เต็มจอ";}
full.addEventListener("click",async()=>{
 if(document.fullscreenElement===stage){await document.exitFullscreen();return;}
 if(stage.classList.contains("wh-expanded"))stage.classList.remove("wh-expanded");
 else if(stage.requestFullscreen){try{await stage.requestFullscreen()}catch(_){stage.classList.add("wh-expanded")}}
 else stage.classList.add("wh-expanded");
 fullText();
});
document.addEventListener("fullscreenchange",fullText);
document.addEventListener("keydown",e=>{if(e.key==="Escape"){stage.classList.remove("wh-expanded");fullText()}});
refresh(state.noRepeat&&!eligible().length?"ครบทุกตัวเลือกแล้ว กดเริ่มชุดใหม่":"พร้อมหมุนแล้ว");
if(state.history.length)result(state.history[state.history.length-1],"🎉 รอบที่ "+state.round+" ได้!");
})();
