(()=>{"use strict";
// Short original interactive sound effects. No downloads or background music.
const key="kru-toey-game-sound-v1";
const Audio=window.AudioContext||window.webkitAudioContext;
let context=null;
const groups={};
function pref(id){try{return localStorage.getItem(key+"-"+id)!=="off"}catch(_){return true}}
for(const id of ["rand","wh","fc"]){
 const button=document.getElementById(id+"-sound");if(!button)continue;
 const g=groups[id]={id,button,enabled:pref(id),gain:null,voices:new Set(),revision:0};
 const render=()=>{
  button.setAttribute("aria-pressed",String(g.enabled&&!!Audio));
  button.textContent=Audio?(g.enabled?"🔊 เปิดเสียง":"🔇 ปิดเสียง"):"🔇 ไม่รองรับเสียง";
  button.disabled=!Audio;
 };
 render();
 button.addEventListener("click",()=>{
  g.enabled=!g.enabled;
  try{localStorage.setItem(key+"-"+id,g.enabled?"on":"off")}catch(_){}
  render();
  if(!g.enabled){cancel(g);return;}
  play(g,()=>{tone(g,620,820,.11,.10,"sine",0)});
 });
}
function cancel(g){
 g.revision++;
 for(const voice of g.voices){try{voice.stop()}catch(_){}}
 g.voices.clear();
}
function connect(g){
 if(!Audio)return null;
 if(!context||context.state==="closed"){
  context=new Audio();for(const s of Object.values(groups))s.gain=null;
 }
 if(!g.gain){
  g.gain=context.createGain();g.gain.gain.value=.6;g.gain.connect(context.destination);
 }
 return context;
}
function play(g,fn){
 if(!g||!g.enabled||!Audio)return;
 try{
  const c=connect(g);if(!c)return;
  const rev=g.revision;
  if(c.state==="running"){fn();return}
  // This is called directly by the spin or toggle gesture to satisfy mobile autoplay restrictions.
  c.resume().then(()=>{if(g.enabled&&g.revision===rev&&c===context&&c.state==="running")fn()}).catch(()=>{});
 }catch(_){/* Sound failure must never stop a draw. */}
}
function tone(g,from,to,duration,volume,type,delay){
 if(!context||context.state!=="running"||!g.gain||!g.enabled)return;
 try{
  const at=context.currentTime+Math.max(0,delay),o=context.createOscillator(),a=context.createGain();
  o.type=type;o.frequency.setValueAtTime(from,at);
  o.frequency.exponentialRampToValueAtTime(to,at+duration);
  a.gain.setValueAtTime(.0001,at);
  a.gain.exponentialRampToValueAtTime(volume,at+Math.min(.012,duration*.25));
  a.gain.exponentialRampToValueAtTime(.0001,at+duration);
  o.connect(a);a.connect(g.gain);g.voices.add(o);
  o.onended=()=>{g.voices.delete(o);try{o.disconnect();a.disconnect()}catch(_){}};
  o.start(at);o.stop(at+duration+.008);
 }catch(_){}
}
function start(id,durationMs){
 const g=groups[id];if(!g)return;
 cancel(g);
 if(!g.enabled)return;
 play(g,()=>{
  // For reduced-motion, unlock audio but skip the winding sound; the result still sounds.
  const end=Math.max(0,durationMs/1000);
  if(!end)return;
  if(id==="rand"){
   // Bouncy capsule-rattle: quick, soft electronic pops.
   for(let t=.035,i=0;t<end-.09;t+=.105,i++){
    const f=320+(i%4)*78;
    tone(g,f,f*.67,.067,.115,"triangle",t);
    tone(g,1300,730,.027,.034,"sine",t+.006);
   }
  }else if(id==="fc"){
   tone(g,260,620,.16,.13,"triangle",.015);
   tone(g,760,380,.12,.065,"sine",Math.max(.04,end*.45));
  }else{
   // Wheel ratchet: quick ticks slow down toward the landing.
   for(let t=.025,i=0;t<end-.055;i++){
    const progress=t/end;
    tone(g,1080-(i%3)*100,365,.038,.10,"triangle",t);
    t+=.064+.34*Math.pow(progress,2.8);
   }
  }
 });
}
function finish(id,all){
 const g=groups[id];if(!g)return;
 cancel(g);
 if(!g.enabled||!context||location.hash!==(id==="rand"?"#random":id==="wh"?"#wheel":"#flip"))return;
 // A bright ascending pop and fading sparkle, not a music track.
 play(g,()=>{
  tone(g,420,930,.20,.19,"sine",0);
  tone(g,1030,1450,.22,.085,"sine",.085);
  tone(g,1700,1120,.16,.035,"triangle",.17);
  if(all){tone(g,660,980,.22,.11,"sine",.26);tone(g,1530,2100,.18,.045,"sine",.34)}
 });
}
window.addEventListener("hashchange",()=>{
 const active=location.hash==="#random"?"rand":location.hash==="#wheel"?"wh":location.hash==="#flip"?"fc":null;
 for(const id of Object.keys(groups))if(id!==active)cancel(groups[id]);
});
window.ToolboxGameAudio={start,finish};
})();
