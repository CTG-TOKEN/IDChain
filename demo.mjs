import http from 'node:http';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { makeChain, SERVICE } from './chain.mjs';
const html=new URL('index.html',import.meta.url), js=new URL('ui.mjs',import.meta.url), css=new URL('style.css',import.meta.url);
export async function makeDemo() {
  let chain=await makeChain();
  async function setup() {
    await chain.send(chain.admin,'setIssuer',chain.addresses[1],true);
    await chain.send(chain.admin,'setResource',SERVICE,chain.addresses[2],true);
  }
  await setup();
  const status=async()=>{
    const [admin,issuer,manager,user]=chain.addresses;
    const c=chain.contract;
    const [enrolled,valid,,expiry,version]=await c.identityStatus(user);
    return {contract:await c.getAddress(),network:'Local simulated chain (31337)',accounts:{admin,issuer,manager,user},
      enrolled,verified:valid,access:await c.checkAccess(user,SERVICE),paused:await c.paused(),
      trusted:(await c.issuers(issuer)).active,expiresAt:Number(expiry),version:Number(version),
      simulatedTime:await chain.now()};
  };
  const actions={
    register:()=>chain.send(chain.user,'registerUser'),
    verify:async()=>chain.send(chain.issuer,'issueIdentity',chain.addresses[3],await chain.now()+3600),
    grant:async()=>chain.send(chain.manager,'grantAccess',SERVICE,chain.addresses[3],await chain.now()+600),
    revoke:()=>chain.send(chain.manager,'revokeAccess',SERVICE,chain.addresses[3]),
    withdraw:()=>chain.send(chain.user,'withdraw'),
    revokeIdentity:()=>chain.send(chain.issuer,'revokeIdentity',chain.addresses[3]),
    issuerOff:()=>chain.send(chain.admin,'setIssuer',chain.addresses[1],false),
    issuerOn:()=>chain.send(chain.admin,'setIssuer',chain.addresses[1],true),
    pause:()=>chain.send(chain.admin,'setPaused',true),
    resume:()=>chain.send(chain.admin,'setPaused',false),
    advance:async()=>{await chain.connection.provider.request({method:'evm_increaseTime',params:[660]});await chain.connection.provider.request({method:'evm_mine',params:[]});},
    reset:async()=>{await chain.close();chain=await makeChain();await setup();}
  };
  // Serialize all operations. No arbitrary calldata, external provider, secrets or user-supplied identity data.
  let tail=Promise.resolve();
  function serial(fn) {const result=tail.then(fn);tail=result.catch(()=>{});return result;}
  const server=http.createServer(async(req,res)=>{
    const port=server.address().port;
    const origin='http://127.0.0.1:'+port;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    res.setHeader('Referrer-Policy','no-referrer');
    const json=(code,value)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
    if(req.headers.host!==('127.0.0.1:'+port)){json(403,{error:'Localhost only.'});return;}
    try{
      if(req.method==='GET'){
        const files={'/':[html,'text/html'],'/ui.mjs':[js,'text/javascript'],'/style.css':[css,'text/css']};
        if(Object.hasOwn(files,req.url)){const [f,mime]=files[req.url];res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'});res.end(await fs.readFile(f));return;}
        if(req.url==='/api/status'){json(200,await serial(status));return;}
      }
      if(req.method==='POST' && req.url==='/api/action'){
        if(req.headers.origin!==origin || req.headers['content-type']!=='application/json'){
          json(403,{error:'Same-origin JSON required.'});return;
        }
        let body=''; for await(const part of req){body+=part;if(body.length>256){json(413,{error:'Request too large.'});return;}}
        let input;try{input=JSON.parse(body);}catch{json(400,{error:'Invalid JSON.'});return;}
        if(!input || typeof input!=='object' || Object.keys(input).length!==1 || typeof input.action!=='string' || !Object.hasOwn(actions,input.action)){
          json(400,{error:'Unknown action.'});return;
        }
        try{json(200,await serial(async()=>{await actions[input.action]();return status();}));}
        catch{json(409,{error:'Action denied by contract or invalid state. Check current status.'});}
        return;
      }
      json(404,{error:'Not found.'});
    }catch{json(500,{error:'Local demo error.'});}
  });
  return {server,close:async()=>{await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));await tail;await chain.close();}};
}
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){
 const app=await makeDemo(); const port=Number(process.env.PORT??8787);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT');
 app.server.listen(port,'127.0.0.1',()=>console.log('IDChain demo: http://127.0.0.1:'+port));
 async function stop(){await app.close();process.exit(0);}
 process.on('SIGINT',stop);process.on('SIGTERM',stop);
}
