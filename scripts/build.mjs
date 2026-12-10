import {build} from 'esbuild'
import {mkdir,readFile} from 'node:fs/promises'
await mkdir('dist/server',{recursive:true})
const app=await build({entryPoints:['src/App.tsx'],outfile:'app.js',bundle:true,minify:true,write:false,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}})
const files=Object.fromEntries(app.outputFiles.map(f=>{const css=f.path.endsWith('.css');return [css?'/app.css':'/app.js',[css?'text/css':'application/javascript',Buffer.from(f.contents).toString('base64')]]}))
for(const [url,path,mime] of [['/','src/index.html','text/html;charset=utf-8'],['/icon.png','assets/icon.png','image/png'],['/landscape.svg','assets/landscape.svg','image/svg+xml']]){
 files[url]=[mime,(await readFile(path)).toString('base64')]
}
await build({entryPoints:['server/worker.ts'],outfile:'dist/server/index.js',bundle:true,format:'esm',target:'es2022',plugins:[{name:'assets',setup(b){b.onResolve({filter:/^winter-assets$/},()=>({path:'assets',namespace:'virtual'}));b.onLoad({filter:/.*/,namespace:'virtual'},()=>({contents:'export default '+JSON.stringify(files)}))}}]})
