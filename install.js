"use strict";
(() => {
  const install=document.getElementById('install-app');
  const help=document.getElementById('install-help');
  const helpText=document.getElementById('install-instructions');
  const media=window.matchMedia('(display-mode: standalone)');
  let deferred=null;
  const isApple=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const standalone=()=>media.matches||navigator.standalone===true;
  function setHelp(show){help.hidden=!show;install.setAttribute('aria-expanded',String(show));}
  function sync(){install.hidden=standalone();if(standalone())setHelp(false);}
  function describe(){
    const ua=navigator.userAgent;
    if(isApple())return 'เปิดลิงก์ใน Safari → กดแชร์ → เพิ่มไปยังหน้าจอโฮม → เปิดเป็นเว็บแอป (ถ้ามี) → เพิ่ม';
    if(/Android/i.test(ua))return 'เปิดลิงก์ใน Chrome → กดเมนู ⋮ → เลือกเพิ่มไปยังหน้าจอหลัก แล้วกดติดตั้งหากมีตัวเลือกนี้';
    return 'เปิดลิงก์ใน Chrome หรือ Edge แล้วเลือกไอคอนติดตั้งที่แถบที่อยู่ หรือเปิดเมนูเบราว์เซอร์แล้วเลือกติดตั้งเว็บไซต์เป็นแอป';
  }
  function manual(){helpText.textContent=describe();setHelp(help.hidden);}
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;sync();});
  window.addEventListener('appinstalled',()=>{deferred=null;install.hidden=true;setHelp(false);});
  media.addEventListener?.('change',sync);
  install.addEventListener('click',async()=>{
    if(!deferred){manual();return;}
    const possible=deferred;deferred=null;setHelp(false);
    try{await possible.prompt();const answer=await possible.userChoice;if(answer?.outcome==='accepted')install.hidden=true;}
    catch(e){manual();}
  });
  document.getElementById('install-dismiss').addEventListener('click',()=>{setHelp(false);install.focus();});
  sync();
  if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
    navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(e=>console.warn('Offline setup unavailable',e?.message));
  }
})();
