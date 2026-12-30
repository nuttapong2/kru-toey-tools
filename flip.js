(()=>{"use strict";
const $=id=>document.getElementById("fc-"+id);if(!$("grid"))return;
const key="kru-toey-flip-v1",LIMIT=100;
function index(n){
 if(n<=1)return 0;
 if(globalThis.crypto?.getRandomValues){const a=new Uint32Array(1),max=4294967296-4294967296%n;do{crypto.getRandomValues(a)}while(a[0]>=max);return a[0]%n;}
 return Math.floor(Math.random()*n);
}
function shuffled(a){const b=a.slice();for(let i=b.length-1;i>0;i--){const j=index(i+1);[b[i],b[j]]=[b[j],b[i]]}return b}
const base=Array.from({length:40},(_,i)=>String(i+1));
let state={entries:base,deck:shuffled(base),rounds:[],count:1,min:1,max:40};
let busy=false,dirty=false,tiles=[],latest=new Set();
function validEntries(a){return Array.isArray(a)&&a.length>0&&a.length<=LIMIT&&a.every(x=>typeof x==="string"&&x.trim()===x&&x.length>0&&x.length<=120)&&new Set(a).size===a.length}
try{
 const x=JSON.parse(localStorage.getItem(key)||"null");
 if(x&&validEntries(x.entries)&&validEntries(x.deck)&&x.deck.length===x.entries.length&&x.deck.every(v=>x.entries.includes(v))&&Array.isArray(x.rounds)){
  const seen=new Set();let ok=true;
  for(const r of x.rounds){if(!Array.isArray(r)||!r.length){ok=false;break}for(const i of r){if(!Number.isInteger(i)||i<0||i>=x.deck.length||seen.has(i)){ok=false;break}seen.add(i)}if(!ok)break}
  if(ok)state={entries:x.entries,deck:x.deck,rounds:x.rounds,count:Number.isInteger(x.count)&&x.count>=1&&x.count<=LIMIT?x.count:1,min:Number.isInteger(x.min)?x.min:1,max:Number.isInteger(x.max)?x.max:40};
 }
}catch(_){}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch(_){}}
const opened=()=>new Set(state.rounds.flat());
const remain=()=>{const a=opened();return state.deck.map((_,i)=>i).filter(i=>!a.has(i))};
const number=(id)=>String($(id).value).trim()===""?NaN:Number($(id).value);
function validCount(){const n=number("count");return Number.isInteger(n)&&n>=1&&n<=LIMIT}
function parse(){
 const raw=$("input").value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),entries=[...new Set(raw)];
 if(!validEntries(entries))throw Error("ใส่ 1–100 รายการ แต่ละรายการไม่เกิน 120 ตัวอักษร");
 return {entries,duplicates:raw.length-entries.length};
}
function note(){try{const a=parse();$("input-note").textContent=a.entries.length+" รายการ"+(a.duplicates?" · ตัดซ้ำ "+a.duplicates+" รายการ":"")+(dirty?" · กดใช้รายการนี้ก่อนเล่น":"")}catch(e){$("input-note").textContent=e.message}}
function say(v){$("status").textContent=v}
function el(tag,cls,text){const d=document.createElement(tag);if(cls)d.className=cls;if(text!==undefined)d.textContent=text;return d;}
function showResult(values,label){
 $("result-box").classList.remove("win");$("result-label").textContent=label;$("result").textContent=values.length?values.join(" · "):"?";
}
function face(i,tile){
 const v=state.deck[i],full=Array.from(v),short=full.length>22?full.slice(0,21).join("")+"…":v;
 tile.result.textContent=short;tile.result.title=v;
 tile.button.setAttribute("aria-label","กล่อง "+(i+1)+" เปิดแล้ว: "+v);tile.button.classList.add("flipped");
}
function makeTiles(){
 const grid=$("grid");grid.replaceChildren();tiles=[];const used=opened();
 for(let i=0;i<state.deck.length;i++){
  const button=el("button","fc-tile");button.type="button";button.setAttribute("aria-label","เปิดกล่องหมายเลข "+(i+1));
  const inner=el("span","fc-inner"),cover=el("span","fc-face fc-cover"),reveal=el("span","fc-face fc-reveal");
  cover.setAttribute("aria-hidden","true");reveal.setAttribute("aria-hidden","true");
  const lid=el("span","fc-gift-lid"),bow=el("span","fc-bow");bow.append(el("span","fc-bow-knot"));lid.append(bow);cover.append(el("span","fc-shadow"),el("span","fc-gift-body"),lid);
  const name=el("b","","");reveal.append(name,el("small","","เปิดแล้ว ✓"));inner.append(cover,reveal);button.append(inner);grid.append(button);
  const tile={button,result:name};tiles.push(tile);if(used.has(i))face(i,tile);
  button.addEventListener("click",()=>flip([i]));
 }
}
function update(){
 const used=opened(),left=state.deck.length-used.size;
 $("total").textContent=state.deck.length;$("drawn").textContent=used.size;$("left").textContent=left;
 for(let i=0;i<tiles.length;i++){const b=tiles[i].button;b.disabled=busy||dirty||used.has(i);b.classList.toggle("latest",latest.has(i));}
 for(const id of ["min","max","make","input","apply","count","reset"])$(id).disabled=busy;
 $("auto").disabled=busy||dirty||!validCount()||!left;
 $("auto").textContent=busy?"กำลังเปิด…":!left?"🎉 เปิดครบแล้ว":"✨ สุ่มเปิด "+(validCount()?Math.min(number("count"),left):"")+" กล่อง";
 $("copy").disabled=!state.rounds.length;
 $("empty").hidden=state.rounds.length>0;
 const history=$("history");history.replaceChildren();
 for(const rr of state.rounds){const li=el("li","",rr.map(i=>state.deck[i]).join(" · "));history.append(li)}
}
function refresh(message="เลือกจิ้มกล่องได้เลย!"){
 dirty=false;$("input").value=state.entries.join("\n");$("count").value=state.count;note();makeTiles();update();say(message);
}
function apply(a,range){
 if(busy)return;
 const same=a.join("\n")===state.entries.join("\n");
 if(!same&&state.rounds.length&&!window.confirm("ใช้รายการใหม่และล้างประวัติเปิดกล่องเดิมหรือไม่?"))return;
 if(!same){state.entries=a;state.deck=shuffled(a);state.rounds=[];latest=new Set();showResult([],"กล่องที่จะเปิด...")}
 if(range){state.min=range[0];state.max=range[1]}
 save();refresh(same?"เลือกจิ้มกล่องได้เลย!":"สับกล่องใหม่แล้ว เลือกกล่องที่ชอบได้เลย");
}
$("min").value=state.min;$("max").value=state.max;$("count").value=state.count;
$("make").addEventListener("click",()=>{
 const a=number("min"),b=number("max");
 if(!Number.isInteger(a)||!Number.isInteger(b)||Math.abs(a)>999999||Math.abs(b)>999999||b<a||b-a+1>LIMIT){say("กรอกช่วงเลขจำนวนเต็มไม่เกิน 100 กล่อง");return}
 apply(Array.from({length:b-a+1},(_,i)=>String(a+i)),[a,b]);
});
$("input").addEventListener("input",()=>{dirty=$("input").value.trim()!==state.entries.join("\n");note();update();say(dirty?"กดใช้รายการนี้เพื่อยืนยันตัวเลือกก่อนเปิด":"เลือกจิ้มกล่องได้เลย!")});
$("apply").addEventListener("click",()=>{try{apply(parse().entries)}catch(e){say(e.message)}});
$("count").addEventListener("input",()=>{if(validCount()){state.count=number("count");save()}update();if(!validCount())say("จำนวนเปิดอัตโนมัติต้องเป็น 1–100 กล่อง");else if(!dirty)say("เลือกจิ้มกล่องหรือสุ่มเปิดอัตโนมัติได้เลย")});
$("reset").addEventListener("click",()=>{
 if(busy)return;
 if(state.rounds.length&&!window.confirm("สับกล่องใหม่และล้างผลเดิมหรือไม่?"))return;
 state.deck=shuffled(state.entries);state.rounds=[];latest=new Set();showResult([],"กล่องที่จะเปิด...");save();refresh("สับกล่องแล้ว ลองเลือกกล่องที่ชอบ!");
});
function flip(indices){
 if(busy||dirty||!indices.length)return;
 const used=opened(),rr=[...new Set(indices)].filter(i=>Number.isInteger(i)&&i>=0&&i<state.deck.length&&!used.has(i));if(!rr.length)return;
 busy=true;latest=new Set(rr);state.rounds.push(rr);save();
 showResult([],"กำลังลุ้น...");$("result").textContent="…";say("กำลังเปิด "+rr.length+" กล่อง");update();
 const duration=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches?0:520;
 window.ToolboxGameAudio?.start("fc",duration);
 for(const i of rr)face(i,tiles[i]);
 setTimeout(()=>{
  busy=false;const values=rr.map(i=>state.deck[i]);showResult(values,"🎉 รอบที่ "+state.rounds.length+" เปิดได้");
  $("result-box").classList.add("win");update();const left=remain().length;
  say(left?"เปิดแล้ว "+rr.length+" กล่อง · เหลือ "+left+" กล่อง":"🎉 เปิดครบทุกกล่องแล้ว ไม่มีซ้ำ! กดสับกล่องเริ่มใหม่");
  window.ToolboxGameAudio?.finish("fc",!left);
 },duration);
}
$("auto").addEventListener("click",()=>{
 if(busy||dirty||!validCount())return;
 const pool=remain(),n=Math.min(number("count"),pool.length),rr=[];
 for(let i=0;i<n;i++){const j=index(pool.length);rr.push(pool[j]);pool[j]=pool[pool.length-1];pool.pop()}flip(rr);
});
$("copy").addEventListener("click",async()=>{
 const data=state.rounds.map((r,i)=>"รอบ "+(i+1)+": "+r.map(j=>state.deck[j]).join(", ")).join("\n");
 try{await navigator.clipboard.writeText(data);say("คัดลอกผลทั้งหมดแล้ว ✓")}
 catch(_){const a=document.createElement("a"),url=URL.createObjectURL(new Blob([data],{type:"text/plain;charset=utf-8"}));a.href=url;a.download="ผลเปิดกล่องของขวัญ.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
});
const stage=$("stage"),full=$("full");
function fullText(){full.textContent=document.fullscreenElement===stage||stage.classList.contains("fc-expanded")?"⛶ ออกจากเต็มจอ":"⛶ เต็มจอ"}
full.addEventListener("click",async()=>{if(document.fullscreenElement===stage){await document.exitFullscreen();return}
 if(stage.classList.contains("fc-expanded"))stage.classList.remove("fc-expanded");
 else if(stage.requestFullscreen){try{await stage.requestFullscreen()}catch(_){stage.classList.add("fc-expanded")}}
 else stage.classList.add("fc-expanded");fullText();
});
document.addEventListener("fullscreenchange",fullText);document.addEventListener("keydown",e=>{if(e.key==="Escape"){stage.classList.remove("fc-expanded");fullText()}});
if(state.rounds.length){const last=state.rounds[state.rounds.length-1];latest=new Set(last);showResult(last.map(i=>state.deck[i]),"🎉 รอบที่ "+state.rounds.length+" เปิดได้")}
refresh(remain().length?"เลือกจิ้มกล่องได้เลย!":"เปิดครบทุกกล่องแล้ว กดสับกล่องเริ่มใหม่");
save();
})();
