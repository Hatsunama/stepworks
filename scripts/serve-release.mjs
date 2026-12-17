import {createHash} from 'node:crypto';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {serveKinect} from './kinect/bridge.mjs';
const root=path.resolve(process.env.DIST_DIR||'dist');
const port=Number(process.env.PORT||4787);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.woff':'font/woff','.json':'application/json'};
const server=http.createServer(async(req,res)=>{
 try{
  let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{pathname='/index.html'}
  if(pathname==='/kinect') return await serveKinect(req,res);
  let file=path.resolve(root,'.'+pathname);
  if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  try{if(!(await fs.stat(file)).isFile())file=path.join(root,'index.html')}catch{if(path.extname(pathname)&&!pathname.startsWith('/play/')){res.writeHead(404).end();return}file=path.join(root,'index.html')}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  const bytes=await fs.readFile(file);
  // Chrome cannot recover the original no-store document through CDP after launch.
  // Keep the response digest in Navigation/Resource Timing for marked phone QA.
  const marked=url=>/[?&]stepworks-phone-qa=/.test(url);
  if (marked(req.url) || (/\.(js|css)$/.test(file) && marked(req.headers.referer))) {
    res.setHeader('Server-Timing','stepworks;desc="'+createHash('sha256').update(bytes).digest('hex')+'"');
  }
  res.setHeader('Cache-Control','no-store');res.end(bytes);
 }catch{res.writeHead(500).end('Unable to serve release')}
});
server.listen(port,'127.0.0.1',()=>console.log('Release server http://127.0.0.1:'+server.address().port));
