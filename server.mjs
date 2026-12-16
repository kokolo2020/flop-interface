import { createServer } from 'node:http';
import worker from './worker.mjs';
const port=Number(process.env.PORT||4173);
createServer(async(req,res)=>{
  try{
    const request=new Request('http://127.0.0.1:'+port+req.url,{method:req.method});
    const response=await worker.fetch(request,process.env);
    const headers=Object.fromEntries(response.headers);
    res.writeHead(response.status,headers);
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch{
    res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8'}).end('Dashboard error');
  }
}).listen(port,'127.0.0.1',()=>console.log('FLOP Miner Monitor: http://127.0.0.1:'+port));
