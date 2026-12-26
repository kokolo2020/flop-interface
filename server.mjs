import { createServer } from 'node:http';
import {readFile} from 'node:fs/promises';
import worker from './worker.mjs';
const port=Number(process.env.PORT||4173);
createServer(async(req,res)=>{
  try{
    const request=new Request('http://127.0.0.1:'+port+req.url,{method:req.method});
    const path=new URL(request.url).pathname;
    if(request.method==='GET' && ['/insights.mjs','/status.json','/miners.html','/miners.mjs','/buyer-channels.html','/buyer-channels.json'].includes(path)){
      const bytes=await readFile(new URL('./public'+path,import.meta.url)).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
      res.writeHead(bytes?200:404,{'Content-Type':path.endsWith('.mjs')?'text/javascript; charset=utf-8':path.endsWith('.html')?'text/html; charset=utf-8':'application/json','Cache-Control':'no-store'}).end(bytes);
      return;
    }
    const response=await worker.fetch(request,process.env);
    const headers=Object.fromEntries(response.headers);
    res.writeHead(response.status,headers);
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch{
    res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8'}).end('Dashboard error');
  }
}).listen(port,'127.0.0.1',()=>console.log('FLOP Miner Monitor: http://127.0.0.1:'+port));
