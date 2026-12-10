import {api} from './api'
import assets from 'winter-assets'
export async function handle(req:Request,env:any,local=false){
 const pathname=new URL(req.url).pathname
 if(pathname.startsWith('/api/'))return api(req,env,local)
 const file=Object.hasOwn(assets,pathname)?assets[pathname]:null
 if(req.method!=='GET'||!file)return new Response('Not found',{status:404})
 const [mime,base64]=file
 return new Response(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),{headers:{'content-type':mime,'x-content-type-options':'nosniff','referrer-policy':'no-referrer','cache-control':'no-cache'}})
}
export default {fetch:(r:Request,env:any)=>handle(r,env)}
