// Run from frontend-starter: node scripts/serve-preview-capture.cjs
// Then open http://localhost:4202 and press Capture in a WebGL-capable browser.
const http=require('node:http'), fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const bundle=require('esbuild').buildSync({entryPoints:[path.join(__dirname,'capture-previews.ts')],bundle:true,write:false,platform:'browser',format:'iife'}).outputFiles[0].contents;
http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost:4202');
 if(req.method==='POST' && /^\/capture\/(butter-(?:[0-9]|1[0-6])|isf-[0-7])$/.test(url.pathname)){
  let data='';req.on('data',chunk=>{data+=chunk;if(data.length>2000000)req.destroy();});req.on('end',()=>{
   if(!data.startsWith('data:image/jpeg;base64,')){res.writeHead(400);res.end();return;}
   fs.writeFileSync(path.join(root,'public/visualizers/previews',url.pathname.split('/').pop()+'.jpg'),Buffer.from(data.split(',')[1],'base64'));res.end('saved');
  });return;
 }
 if(url.pathname==='/bundle.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle);return;}
 if(/^\/visualizers\/butter-\d+\.json$/.test(url.pathname)){const file=path.join(root,'public',url.pathname);if(fs.existsSync(file)){res.setHeader('Content-Type','application/json');res.end(fs.readFileSync(file));return;}}
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Capture previews</title><button>Capture 25 previews</button><script src="/bundle.js"></script>');return;}
 res.writeHead(404);res.end();
}).listen(4202,'127.0.0.1',()=>console.log('Preview capture: http://127.0.0.1:4202'));
