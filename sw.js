"use strict";
const prefix='kru-toey-tools:';
const cacheName=prefix+'toolbox-20261205-v1';
const base=self.registration.scope;
const relative=['','index.html','manifest.webmanifest','install.js','logo.svg','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png','pdf-tools.js','vendor/pdf.min.mjs','vendor/pdf.worker.min.mjs','vendor/pdf-lib.min.js'];
const resources=new Set(relative.map(p=>new URL(p,base).href));
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const c=await caches.open(cacheName);
  await c.addAll([...resources].map(url=>new Request(url,{cache:'reload'})));
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)));
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const r=event.request;if(r.method!=='GET'||!r.url.startsWith(base))return;
 if(r.mode==='navigate'){
  event.respondWith(fetch(r).catch(async()=>{const c=await caches.open(cacheName);return await c.match(new URL('index.html',base).href)||Response.error();}));
  return;
 }
 if(!resources.has(r.url))return;
 event.respondWith((async()=>{const c=await caches.open(cacheName);return (await c.match(r))||fetch(r);})());
});
