import test from 'node:test'
import assert from 'node:assert/strict'
import {handle} from './dist/server/index.js'
const origin='https://winter.test'
const env={NVIDIA_MODEL:'test-model',NVIDIA_API_KEY:'test-value'}
const query=(messages,extra={})=>new Request(origin+'/api/chat',{method:'POST',headers:{origin,'content-type':'application/json','oai-authenticated-user-id':'tester',...extra},body:JSON.stringify({messages})})
const msgs=[{role:'user',content:'one'},{role:'assistant',content:'two'},{role:'user',content:'three'}]
test('private access, origin checks and role validation',async()=>{
 assert.equal((await handle(query(msgs,{'oai-authenticated-user-id':''}),env)).status,401)
 assert.equal((await handle(query(msgs,{origin:'https://elsewhere.test'}),env)).status,403)
 assert.equal((await handle(query([{role:'system',content:'x'}]),env)).status,400)
})
test('mock and static resources work without credentials',async()=>{
 const r=await handle(query(msgs),{WINTER_MOCK:'1'});assert.match(await r.text(),/three/);assert.equal(r.status,200)
 for(const path of ['/','/app.js','/app.css','/landscape.svg','/icon.png']){const asset=await handle(new Request(origin+path),env);assert.equal(asset.status,200);assert.ok(!(await asset.text()).includes('test-value'))}
})
test('catalog and generation diagnostics identify the failed stage',async t=>{
 let catalog404=true
 t.mock.method(globalThis,'fetch',async url=>url.endsWith('/models')&&!catalog404?Response.json({data:[{id:'test-model'}]}):new Response('',{status:404}))
 assert.match((await (await handle(query(msgs),env)).json()).error,/model lookup returned 404/)
 catalog404=false
 assert.match((await (await handle(query(msgs),env)).json()).error,/chat generation returned 404/)
})
test('SSE answer-only, context and completion',async t=>{
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  assert.equal(init.headers.Authorization,'Bearer test-value')
  if(url.endsWith('/models'))return Response.json({data:[{id:'test-model'}]})
  assert.deepEqual(JSON.parse(init.body).messages.slice(1),msgs)
  return new Response('data: {"choices":[{"delta":{"reasoning_content":"hidden","content":"Yes"}}]}\n\ndata: [DONE]\n\n')
 })
 const text=await (await handle(query(msgs),env)).text();assert.equal(text,'{"delta":"Yes"}\n{"done":true}\n')
})
