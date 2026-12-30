(()=>{"use strict";
const by=id=>document.getElementById("rand-"+id);
const el=Object.fromEntries(["min","max","count","total","drawn","left","progress","reset","stage","round","result","go","status","copy","history","history-note"].map(x=>[x,by(x)]));
if(!el.go)return;
const STORAGE="kru-toey-random-v1",LIMIT=10000,BOUND=999999;
const fmt=n=>String(n);
let pool=[],history=[],min=1,max=40,locked=false,busy=false;
function number(input){return String(input.value).trim()===""?NaN:Number(input.value)}
function validRange(a,b){return Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&Math.abs(a)<=BOUND&&Math.abs(b)<=BOUND&&b>=a&&b-a+1<=LIMIT}
function validCount(c){return Number.isSafeInteger(c)&&c>=1&&c<=LIMIT}
function rebuild(){const used=new Set(history.flat());pool=Array.from({length:max-min+1},(_,i)=>min+i).filter(n=>!used.has(n))}
function save(){try{localStorage.setItem(STORAGE,JSON.stringify({min,max,count:number(el.count),history}));}catch(e){}}
function restore(){
 try{
  const s=JSON.parse(localStorage.getItem(STORAGE)||"null");
  if(!s||!validRange(s.min,s.max)||!Array.isArray(s.history))return;
  const used=new Set();let valid=true;
  for(const row of s.history){if(!Array.isArray(row)||row.length===0){valid=false;break;}for(const n of row){if(!Number.isSafeInteger(n)||n<s.min||n>s.max||used.has(n)){valid=false;break;}used.add(n)}if(!valid)break;}
  if(!valid)return;
  min=s.min;max=s.max;history=s.history;locked=history.length>0;el.min.value=min;el.max.value=max;if(validCount(s.count))el.count.value=s.count;
 }catch(e){}
}
function say(msg,error=false){el.status.textContent=msg;el.status.classList.toggle("error",error)}
function stats(valid=true){
 const n=valid?max-min+1:0,remain=valid?pool.length:0;
 el.total.textContent=fmt(n);el.drawn.textContent=fmt(n-remain);el.left.textContent=fmt(remain);
 el.progress.max=Math.max(1,n);el.progress.value=n-remain;
 el.min.disabled=locked||busy;el.max.disabled=locked||busy;el.count.disabled=busy;el.reset.disabled=busy;
 el.go.disabled=busy||!valid||!validCount(number(el.count))||remain===0;
 el.go.textContent=busy?"กำลังสุ่ม…":(valid&&remain===0?"✨ สุ่มครบแล้ว!":"🎲 สุ่มเลย!");
 el.copy.disabled=history.length===0||busy;
}
function drawHistory(){
 el.history.replaceChildren();
 const start=Math.max(0,history.length-100);
 for(let i=history.length-1;i>=start;i--){
  const li=document.createElement("li");const b=document.createElement("b");b.textContent="รอบ "+(i+1)+" ·";
  li.append(b,document.createTextNode(history[i].join(", ")));el.history.append(li);
 }
 el["history-note"].textContent=history.length?(start?"แสดง 100 รอบล่าสุด · คัดลอกเพื่อดูผลทุกรอบ":("ทั้งหมด "+history.length+" รอบ · "+(max-min+1-pool.length)+" เลข")):"ยังไม่มีผลการสุ่ม";
}
function showResult(nums,animate=false){
 el.result.replaceChildren();el.result.classList.toggle("single",nums.length===1);
 if(!nums.length){const msg=document.createElement("span");msg.className="rand-empty";msg.textContent="เลขที่ออกจะมาอยู่ตรงนี้ ✨";el.result.append(msg);return}
 for(const n of nums){const chip=document.createElement("span");chip.className="rand-chip"+(animate?" reveal":"");chip.textContent=fmt(n);el.result.append(chip)}
 el.result.scrollTop=0;
}
function config(){
 if(busy)return false;
 const a=number(el.min),b=number(el.max),c=number(el.count);
 if(!locked){
  if(!validRange(a,b)){stats(false);say("กรอกช่วงเลขจำนวนเต็มให้ถูกต้อง (สูงสุด 10,000 เลข)",true);return false}
  if(min!==a||max!==b||pool.length===0){min=a;max=b;rebuild();}
 }
 stats();
 if(!validCount(c)){say("จำนวนต่อรอบต้องเป็นจำนวนเต็ม 1–10,000",true);return false}
 if(pool.length===0){say("เย้! สุ่มครบทุกเลขแล้ว กดเริ่มชุดใหม่ได้เลย 🎉");return false}
 if(!history.length)say("พร้อมจับฉลาก "+Math.min(c,pool.length)+" เลข");
 else say("เหลือ "+pool.length+" เลข · รอบถัดไปสุ่ม "+Math.min(c,pool.length)+" เลข");
 save();return true;
}
function randIndex(n){
 if(globalThis.crypto?.getRandomValues){
  const word=new Uint32Array(1),limit=Math.floor(4294967296/n)*n;
  do{crypto.getRandomValues(word)}while(word[0]>=limit);
  return word[0]%n;
 }
 return Math.floor(Math.random()*n);
}
function draw(){
 if(!config())return;
 const k=Math.min(number(el.count),pool.length);
 busy=true;locked=true;stats();el.stage.classList.add("rolling");el.round.textContent="กำลังจับฉลากรอบ "+(history.length+1);
 el.result.replaceChildren();const hint=document.createElement("span");hint.className="rand-empty";hint.textContent="🔮 กำลังสุ่ม "+k+" เลข…";el.result.append(hint);say("รอลุ้น!");
 const duration=matchMedia("(prefers-reduced-motion: reduce)").matches?0:780;
 window.ToolboxGameAudio?.start("rand",duration);
 const finish=()=>{
  const nums=[];
  for(let i=0;i<k;i++){const j=randIndex(pool.length);nums.push(pool[j]);pool[j]=pool[pool.length-1];pool.pop();}
  history.push(nums);busy=false;el.stage.classList.remove("rolling");el.round.textContent="ผลรอบที่ "+history.length;showResult(nums,true);drawHistory();save();stats();
  say(pool.length?"ออกแล้ว "+k+" เลข! เหลืออีก "+pool.length+" เลข":"🎉 สุ่มครบทุกเลขแล้ว ไม่มีเลขซ้ำ!");
  window.ToolboxGameAudio?.finish("rand",!pool.length);
 };
 setTimeout(finish,duration);
}
function reset(){
 if(busy)return;
 if(history.length&&!window.confirm("เริ่มชุดใหม่และล้างประวัติการสุ่มทั้งหมดใช่ไหม?"))return;
 history=[];locked=false;el.round.textContent="พร้อมสุ่ม!";showResult([]);rebuild();drawHistory();config();save();el.min.focus();
}
async function copy(){
 const text=history.map((row,i)=>"รอบ "+(i+1)+": "+row.join(", ")).join("\n");
 try{await navigator.clipboard.writeText(text);say("คัดลอกผลทุกรอบแล้ว ✓")}
 catch(e){
  const file=new Blob([text],{type:"text/plain;charset=utf-8"}),url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download="ผลการสุ่มเลข.txt";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);say("ดาวน์โหลดไฟล์ผลการสุ่มแทนแล้ว");
 }
}
["min","max","count"].forEach(x=>el[x].addEventListener("input",config));
el.go.addEventListener("click",draw);el.reset.addEventListener("click",reset);el.copy.addEventListener("click",copy);
restore();rebuild();if(history.length){el.round.textContent="ผลรอบที่ "+history.length;showResult(history[history.length-1]);}
drawHistory();config();
})();
