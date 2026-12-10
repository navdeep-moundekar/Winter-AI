import http from 'node:http'
import {Readable} from 'node:stream'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {handle} from '../dist/server/index.js'
for(const file of ['.env',...(process.env.APPDATA?[join(process.env.APPDATA,'Winter AI','.env')]:[])])if(existsSync(file))process.loadEnvFile(file)
const portArg=process.argv.indexOf('--port')
const port=Number(portArg>=0?process.argv[portArg+1]:process.env.PORT||8788),host='127.0.0.1:'+port
http.createServer(async(req,res)=>{
 if(req.headers.host!==host){res.writeHead(403);res.end();return}
 const abort=new AbortController();res.on('close',()=>abort.abort())
 try{
  const init={method:req.method,headers:req.headers,signal:abort.signal}
  if(req.method==='POST'){init.body=Readable.toWeb(req);init.duplex='half'}
  const r=await handle(new Request('http://'+host+req.url,init),process.env,true)
  res.writeHead(r.status,Object.fromEntries(r.headers));if(r.body){const stream=Readable.fromWeb(r.body);res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res)}else res.end()
 }catch{if(!res.headersSent)res.writeHead(500);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('Open http://'+host+' in your browser.'))
