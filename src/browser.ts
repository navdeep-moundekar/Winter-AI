import type {Chat, Info} from './types'
type RecordChat=Chat & {updated:number}
const events=new EventTarget()
let current='',controller:AbortController|null=null,retryUntil=0
const emptyInfo={mock:false,model:'',active:null,retryUntil:0,configPath:''}
const status: Promise<Info>=fetch('/api/status').then(r=>r.json()).then(x=>({...emptyInfo,...x})).catch(()=>emptyInfo)
const db=new Promise<IDBDatabase>((resolve,reject)=>{
 const open=indexedDB.open('winter-web',1)
 open.onupgradeneeded=()=>open.result.createObjectStore('chats',{keyPath:'id'})
 open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error)
})
const request=<T>(r:IDBRequest<T>)=>new Promise<T>((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
async function get(id:string):Promise<RecordChat>{
 const c=await request((await db).transaction('chats').objectStore('chats').get(id))
 if(!c)throw Error('Chat no longer exists.');return c
}
async function all():Promise<RecordChat[]>{return (await request((await db).transaction('chats').objectStore('chats').getAll())).sort((a,b)=>b.updated-a.updated)}
async function write(fn:(s:IDBObjectStore)=>void){const t=(await db).transaction('chats','readwrite');return new Promise<void>((ok,no)=>{t.oncomplete=()=>ok();t.onabort=()=>no(t.error||Error('Storage unavailable.'));fn(t.objectStore('chats'))})}
function update(id:string,fn:(c:RecordChat)=>void){return write(s=>{const r=s.get(id);r.onsuccess=()=>{if(r.result){fn(r.result);s.put(r.result)}}})}
function notify(id:string){events.dispatchEvent(new CustomEvent('update',{detail:id}))}
async function send(id:string,input:string|null){
 if(current||Date.now()<retryUntil)throw Error('Wait for the active reply or retry timer.')
 const c=await get(id);if(current)throw Error('Another response is active.')
 const last=c.messages.at(-1)
 if(input===null && last?.role!=='assistant')throw Error('No answer to retry.')
 const text=input??c.messages.at(-2)?.content
 if(!text?.trim()||new TextEncoder().encode(text).length>32000)throw Error('Enter up to 32 KB of text.')
 const abort=new AbortController();current=id;controller=abort
 try{
  const mid=Math.max(Date.now(),(last?.id||0)+2)
  if(input===null)c.messages.pop()
  else c.messages.push({id:mid-1,role:'user',content:text,status:'complete',detail:''})
  const previous=c.messages.slice(0,-1)
  const messages=[{role:'user',content:text}]
  let size=new TextEncoder().encode(text).length
  for(let i=previous.length-2;i>=0&&messages.length<101;i-=2){
    const [q,a]=previous.slice(i,i+2);if(a.status!=='complete')continue
    size+=new TextEncoder().encode(q.content+a.content).length+32
    if(size>32768)break
    messages.unshift({role:q.role,content:q.content},{role:a.role,content:a.content})
  }
  c.messages.push({id:mid,role:'assistant',content:'',status:'streaming',detail:''})
  if(c.messages.length===2 && c.title==='New chat')c.title=text.slice(0,56)
  c.updated=Date.now();c.draft=text;await write(s=>s.put(c));notify(id)
  try{
   const r=await fetch('/api/chat',{method:'POST',signal:abort.signal,headers:{'content-type':'application/json'},body:JSON.stringify({messages})})
   if(!r.ok){const e=await r.json();if(e.retryUntil)retryUntil=e.retryUntil;throw Error(e.error||'Request failed ('+r.status+').')}
   const reader=r.body!.pipeThrough(new TextDecoderStream()).getReader()
   let pending='',finished=false
   while(true){
    const {value,done}=await reader.read();if(done)break;pending+=value
    const lines=pending.split('\n');pending=lines.pop()!
    let chunk=''
    for(const line of lines){const frame=JSON.parse(line);if(frame.error)throw Error(frame.error);if(frame.delta)chunk+=frame.delta;if(frame.done)finished=true}
    if(chunk){await update(id,t=>{t.messages.at(-1)!.content+=chunk});notify(id)}
   }
   if(!finished)throw Error('The reply was interrupted.')
   await update(id,t=>{t.messages.at(-1)!.status='complete';t.draft=''})
  }catch(e){await update(id,t=>{const m=t.messages.at(-1)!;m.status=abort.signal.aborted?'stopped':'failed';m.detail=abort.signal.aborted?'Stopped by you':e instanceof Error?e.message:'Connection failed.';if(abort.signal.aborted)t.draft=''})}
 }finally{abort.abort();controller=null;current='';notify(id)}
}
const recovered=(async()=>{
 for(const c of await all()){
  if(c.messages.at(-1)?.status!=='streaming')continue
  await navigator.locks.request('winter-chat-'+c.id,{ifAvailable:true},async lock=>{
   if(lock)await update(c.id,t=>{const last=t.messages.at(-1);if(last?.status==='streaming'){last.status='stopped';last.detail='Interrupted when the tab closed.'}})
  })
 }
})()
const summary=({id,title}:RecordChat)=>({id,title})
window.winter={
 list:async()=>{await recovered;return (await all()).map(summary)},search:async q=>(await all()).filter(c=>[c.title,...c.messages.map(m=>m.content)].some(s=>s.toLowerCase().includes(q.toLowerCase()))).map(summary),
 get,info:async()=>({...await status,active:current||null,retryUntil}),
 newChat:async()=>{const id=crypto.randomUUID();await write(s=>s.add({id,title:'New chat',updated:Date.now(),draft:'',messages:[]}));return id},
 draft:async(id,v)=>{if(current!==id)await update(id,c=>{c.draft=v})},rename:(id,v)=>update(id,c=>{c.title=v.trim().slice(0,100)}),
 remove:id=>write(s=>s.delete(id)),
 send:(id,v)=>navigator.locks.request('winter-chat-'+id,{ifAvailable:true},lock=>{if(!lock)throw Error('This chat is active in another tab.');return send(id,v)}),
 stop:async id=>{if(current===id)controller?.abort()},
 onUpdate:fn=>{const cb=(e:Event)=>fn((e as CustomEvent).detail);events.addEventListener('update',cb);return ()=>events.removeEventListener('update',cb)},
 copy:t=>navigator.clipboard.writeText(t),link:async s=>{const u=new URL(s);if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)window.open(u.href,'_blank','noopener,noreferrer')},
 exportChat:async id=>{const c=await get(id),md='# '+c.title+'\n\n'+c.messages.map(m=>'## '+(m.role==='user'?'You':'Winter AI')+'\n\n'+m.content).join('\n\n')
  const url=URL.createObjectURL(new Blob([md],{type:'text/markdown'}));const a=document.createElement('a');a.href=url;a.download=c.title.replace(/[<>:"/\\|?*]/g,'_')+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true}
}
