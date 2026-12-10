import {answerText,context,prompt,Problem} from './nim'
const base='https://integrate.api.nvidia.com/v1'
const enc=new TextEncoder()
type Env={NVIDIA_API_KEY?:string,NVIDIA_MODEL?:string,WINTER_MOCK?:string}
export async function api(req:Request,env:Env,local=false):Promise<Response>{
 const url=new URL(req.url)
 const model=env.NVIDIA_MODEL||'nvidia/nemotron-3.5-lightning-30b-a3b',mock=env.WINTER_MOCK==='1'
 const json=(body:object,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}})
 if(!local&&!req.headers.get('oai-authenticated-user-id'))return json({error:'Sign in to your private Winter AI site.'},401)
 if(url.pathname==='/api/status')return json({model,mock})
 if(url.pathname!=='/api/chat'||req.method!=='POST')return json({error:'Unknown route.'},404)
 if(req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return json({error:'Open the app to send a message.'},403)
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),120000)
 const stop=()=>abort.abort();req.signal.addEventListener('abort',stop,{once:true})
 const clean=()=>{clearTimeout(timer);req.signal.removeEventListener('abort',stop);abort.abort()}
 try{
  const reader=req.body?.getReader();if(!reader)throw new Problem(400,'Missing messages.')
  let raw='',size=0;const decoder=new TextDecoder()
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>256000){await reader.cancel();throw new Problem(413,'Request too large.')}raw+=decoder.decode(value,{stream:true})}
  let body;try{body=JSON.parse(raw+decoder.decode())}catch{throw new Problem(400,'Invalid JSON.')}
  const messages=context(body.messages)
  async function call(path:string,data?:object){
   const r=await fetch(base+path,{method:data?'POST':'GET',signal:abort.signal,redirect:'error',headers:{Authorization:'Bearer '+env.NVIDIA_API_KEY,'Content-Type':'application/json',Accept:data?'text/event-stream':'application/json'},body:data?JSON.stringify(data):undefined})
   if(!r.ok){await r.body?.cancel();throw new Problem(r.status,(data?'NVIDIA chat generation':'NVIDIA model lookup')+' returned '+r.status+' for '+model+'.',r.headers.get('retry-after'))}
   return r
  }
  let output:AsyncGenerator<string>
  if(mock){output=(async function*(){for(const part of ['**Development mock**\n\n','Received: ',messages.at(-1)!.content.slice(0,400)])yield part})()}
  else{
   if(!env.NVIDIA_API_KEY)throw new Problem(503,'Configure NVIDIA_API_KEY on the server.')
   const catalog=await (await call('/models')).json()
   if(!catalog.data?.some((m:{id:string})=>m.id===model))throw new Problem(400,'NVIDIA catalog lookup succeeded, but the model '+model+' was missing.')
   const upstream=await call('/chat/completions',{model,messages:[{role:'system',content:prompt},...messages],stream:true,max_tokens:1024})
   if((upstream.headers.get('content-type')||'').includes('application/json')){
    const one=await upstream.json()
    const text=one?.choices?.[0]?.message?.content
    if(typeof text!=='string'||!text.trim())throw new Problem(502,'NVIDIA returned a completion without answer text.')
    output=(async function*(){yield text})()
   }else output=answerText(upstream.body!)
  }
  let count=0
  return new Response(new ReadableStream({async pull(c){
   try{const {value,done}=await output.next()
    if(done){if(!count)throw new Problem(502,'NVIDIA returned no answer text.');c.enqueue(enc.encode('{"done":true}\n'));c.close();clean()}
    else{count+=enc.encode(value).length;if(count>32000)throw Error();c.enqueue(enc.encode(JSON.stringify({delta:value})+'\n'))}
   }catch(e){const error=abort.signal.aborted?'NVIDIA timed out before completing the reply.':e instanceof Problem?e.message:'The NVIDIA answer stream ended without a complete reply.';c.enqueue(enc.encode(JSON.stringify({error})+'\n'));c.close();clean()}
  },cancel(){clean();return output.return(undefined)}}),{headers:{'content-type':'application/x-ndjson','cache-control':'no-store'}})
 }catch(err){const p=err instanceof Problem?err:new Problem(502,abort.signal.aborted?'NVIDIA request timed out.':'Unable to connect to NVIDIA.');clean()
  const retry=p.retry?(/^\d+$/.test(p.retry)?Date.now()+Number(p.retry)*1000:Date.parse(p.retry)):0
  return json({error:p.message,retryUntil:retry||0},p.status)}
}
