import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {previewDatabase} from './local-db.mjs';
import {designAPI} from '../worker/library.js';
import {publicPage} from '../worker/public.js';

// Loopback preview with an ephemeral, separate database. A test harness
// can supply fixture identity headers. Never include this server in dist.
const env={DB:previewDatabase(),HUS_OWNER_EMAIL:'owner@example.test'};
const port=Number(process.env.PORT)||0;
const server=createServer(async(req,res)=>{
  try{
    const origin='http://127.0.0.1:'+server.address().port;
    if(req.headers.host!==new URL(origin).host){res.writeHead(403);res.end();return}
    const url=new URL(req.url,origin);
    if(url.pathname==='/api/studio'){
      const buf=[];for await(const chunk of req)buf.push(chunk);
      const request=new Request(url,{method:req.method,headers:req.headers,body:req.method==='POST'?Buffer.concat(buf):undefined});
      const result=await designAPI(request,env);
      res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));return;
    }
    const file=path=>readFile(new URL('../studio/release/'+path,import.meta.url),'utf8');
    const compare=url.pathname==='/sofas'||url.pathname==='/sofas/'||url.pathname==='/sofas.html';
    const photos=!compare&&url.pathname.startsWith('/sofas/')?JSON.parse(await file('sofas.json')):{};
    const result=publicPage(new Request(url,{method:req.method}),url.pathname==='/'||url.pathname==='/index.html'?await file('index.html'):'',
      compare?await file('compare.html'):'',photos);
    res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
  }catch{res.writeHead(500);res.end('Preview error')}
});
server.listen(port,'127.0.0.1',()=>console.log('Preview: http://127.0.0.1:'+server.address().port+'/'));
