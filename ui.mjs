const $=id=>document.getElementById(id);
const buttons=[...document.querySelectorAll('button[data-action]')];
const names={register:'Wallet registered',verify:'Demo credential issued',grant:'Access granted',revoke:'Access revoked',withdraw:'Wallet withdrawn',revokeIdentity:'Attestation revoked',issuerOff:'Issuer disabled',issuerOn:'Issuer enabled',pause:'Registry paused',resume:'Registry resumed',advance:'Simulation time advanced',reset:'Demo reset'};
let busy=false;
function setStatus(id,on,yes,no){const el=$(id);el.textContent=on?yes:no;el.dataset.active=String(on);}
function view(s){
 setStatus('enrolled',s.enrolled,'Registered','Not registered');setStatus('verified',s.verified,'Valid','Not verified');setStatus('access',s.access,'Granted','Denied');
 $('paused').textContent=s.paused?'Registry paused':'Registry active';$('trusted').textContent=s.trusted?'Yes':'No';$('network').textContent=s.network;$('contract').textContent=s.contract;
 $('version').textContent=String(s.version);$('expiry').textContent=s.expiresAt?new Date(s.expiresAt*1000).toISOString():'None';$('time').textContent=new Date(s.simulatedTime*1000).toISOString();$('user').textContent=s.accounts.user;
}
function announce(text,error=false){$('feedback').textContent=text;$('feedback').dataset.error=String(error);}
async function call(action){
 if(busy)return;busy=true;buttons.forEach(b=>b.disabled=true);
 try{
  const path=action?'/api/action':'/api/status';
  const options=action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})}:{};
  const response=await fetch(path,options);const data=await response.json();
  if(!response.ok){announce(data.error??'Action rejected.',true);const current=await fetch('/api/status');if(current.ok)view(await current.json());}
  else {view(data);announce(action?names[action]:'Local test chain ready.');}
 }catch{announce('Unable to reach the local demo. Is it running?',true);}
 finally{busy=false;buttons.forEach(b=>b.disabled=false);}
}
buttons.forEach(b=>b.addEventListener('click',()=>call(b.dataset.action)));
call();
