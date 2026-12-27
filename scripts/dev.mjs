import http from 'node:http';
import app from '../worker/index.js';
const port=Number(process.argv[process.argv.indexOf('--port')+1])||Number(process.env.PORT)||3000;
http.createServer(async(req,res)=>{
 const r=await app.fetch(new Request('http://localhost'+req.url));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
}).listen(port,'0.0.0.0')
