import test from 'node:test';
import assert from 'node:assert/strict';
import { id, ZeroAddress, ZeroHash } from 'ethers';
import { makeChain, SERVICE } from './chain.mjs';
async function fixture(t) {
  const c=await makeChain(); t.after(()=>c.close());
  const [a,i,m,u,s,oi]=c.addresses;
  await c.send(c.admin,'setIssuer',i,true);
  await c.send(c.admin,'setResource',SERVICE,m,true);
  return {...c,a,i,m,u,s,oi};
}
async function enroll(c) { await c.send(c.user,'registerUser'); }
async function verify(c,s=3600) { await c.send(c.issuer,'issueIdentity',c.u,await c.now()+s); }
async function grant(c,s=600) { await c.send(c.manager,'grantAccess',SERVICE,c.u,await c.now()+s); }
async function validAccess(c) {await enroll(c); await verify(c); await grant(c);}
async function denies(contract,signer,fn,...args) {
  // Check real EVM execution by simulating a transaction from the exact unauthorized signer.
  await assert.rejects(contract.connect(signer)[fn].staticCall(...args));
}
test('deployment: only deployer is admin; all identities and permissions default deny',async t=>{
  const c=await fixture(t); assert.equal(await c.contract.admin(),c.a);
  assert.equal(await c.contract.verifyIdentity(c.u),false);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
  assert.equal(await c.contract.connect(c.user).requestAccess(SERVICE),false);
});
test('opt-in is not proof; unknown or untrusted issuer cannot issue',async t=>{
  const c=await fixture(t); await denies(c.contract,c.issuer,'issueIdentity',c.u,await c.now()+1000);
  await enroll(c); assert.equal(await c.contract.verifyIdentity(c.u),false);
  await denies(c.contract,c.stranger,'issueIdentity',c.u,await c.now()+1000);
  await denies(c.contract,c.user,'registerUser');
});
test('full lifecycle: register, trusted issuance, manager grant, scoped access',async t=>{
  const c=await fixture(t);await validAccess(c);
  assert.equal(await c.contract.verifyIdentity(c.u),true);
  assert.equal(await c.contract.connect(c.user).requestAccess(SERVICE),true);
  assert.equal(await c.contract.connect(c.stranger).requestAccess(SERVICE),false);
  assert.equal(await c.contract.checkAccess(c.u,id('other-resource')),false);
});
test('only manager grants; issuer and user cannot grant; identity required',async t=>{
  const c=await fixture(t);await enroll(c);
  await denies(c.contract,c.manager,'grantAccess',SERVICE,c.u,await c.now()+100);
  await verify(c);
  for (const actor of [c.issuer,c.user,c.stranger,c.admin]) await denies(c.contract,actor,'grantAccess',SERVICE,c.u,await c.now()+100);
});
test('expiry bounds: reject past and >365-day identity and grant beyond identity',async t=>{
  const c=await fixture(t);await enroll(c);
  await denies(c.contract,c.issuer,'issueIdentity',c.u,await c.now()-5);
  await denies(c.contract,c.issuer,'issueIdentity',c.u,await c.now()+366*86400);
  await verify(c,1200);
  await denies(c.contract,c.manager,'grantAccess',SERVICE,c.u,await c.now()+5000);
  await denies(c.contract,c.manager,'grantAccess',SERVICE,c.u,await c.now()-3);
});
test('grant expiration denies access while identity still valid',async t=>{
  const c=await fixture(t);await enroll(c);await verify(c,3600);await grant(c,60);
  await c.connection.provider.request({method:'evm_increaseTime',params:[120]});
  await c.connection.provider.request({method:'evm_mine',params:[]});
  assert.equal(await c.contract.verifyIdentity(c.u),true);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
});
test('credential expiration denies verification without cleanup',async t=>{
  const c=await fixture(t);await enroll(c);await verify(c,120);await grant(c,60);
  await c.connection.provider.request({method:'evm_increaseTime',params:[180]});
  await c.connection.provider.request({method:'evm_mine',params:[]});
  assert.equal(await c.contract.verifyIdentity(c.u),false);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
});
test('revocation and fresh issuance cannot resurrect an old grant',async t=>{
  const c=await fixture(t);await validAccess(c);
  await denies(c.contract,c.stranger,'revokeIdentity',c.u);
  await c.send(c.issuer,'revokeIdentity',c.u);
  assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
  await verify(c);assert.equal(await c.contract.verifyIdentity(c.u),true);
  assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);await grant(c);
  assert.equal(await c.contract.checkAccess(c.u,SERVICE),true);
});
test('subject withdrawal prevents reissuance until opt-in again',async t=>{
  const c=await fixture(t);await validAccess(c);await c.send(c.user,'withdraw');
  assert.equal(await c.contract.enrolled(c.u),false);assert.equal(await c.contract.verifyIdentity(c.u),false);
  await denies(c.contract,c.issuer,'issueIdentity',c.u,await c.now()+1000);
  await enroll(c);await verify(c);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
});
test('issuer removal and restoration invalidate prior credentials and grants',async t=>{
  const c=await fixture(t);await validAccess(c);await c.send(c.admin,'setIssuer',c.i,false);
  assert.equal(await c.contract.verifyIdentity(c.u),false);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
  await c.send(c.admin,'setIssuer',c.i,true);assert.equal(await c.contract.verifyIdentity(c.u),false);
  await verify(c);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
});
test('competing issuer cannot replace valid identity; may issue after revocation',async t=>{
  const c=await fixture(t);await validAccess(c);await c.send(c.admin,'setIssuer',c.oi,true);
  await denies(c.contract,c.otherIssuer,'issueIdentity',c.u,await c.now()+3600);
  await c.send(c.user,'revokeIdentity',c.u);await c.send(c.otherIssuer,'issueIdentity',c.u,await c.now()+3600);
  assert.equal(await c.contract.verifyIdentity(c.u),true);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
});
test('resource rotation and deactivation invalidate prior grants',async t=>{
  const c=await fixture(t);await validAccess(c);
  await c.send(c.admin,'setResource',SERVICE,c.s,true);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
  await denies(c.contract,c.manager,'grantAccess',SERVICE,c.u,await c.now()+500);
  await c.send(c.stranger,'grantAccess',SERVICE,c.u,await c.now()+500);
  assert.equal(await c.contract.checkAccess(c.u,SERVICE),true);
  await c.send(c.admin,'setResource',SERVICE,c.s,false);
  await c.send(c.admin,'setResource',SERVICE,c.s,true);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
});
test('access revoke by manager or subject, not unrelated account',async t=>{
  const c=await fixture(t);await validAccess(c);await denies(c.contract,c.stranger,'revokeAccess',SERVICE,c.u);
  await c.send(c.user,'revokeAccess',SERVICE,c.u);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
  await grant(c);await c.send(c.manager,'revokeAccess',SERVICE,c.u);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
});
test('pause fails closed and blocks new enrollment, issuance and grants; revoke remains possible',async t=>{
  const c=await fixture(t);await validAccess(c);await c.send(c.admin,'setPaused',true);
  assert.equal(await c.contract.verifyIdentity(c.u),false);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
  await denies(c.contract,c.stranger,'registerUser');await denies(c.contract,c.issuer,'issueIdentity',c.u,await c.now()+1000);
  await denies(c.contract,c.manager,'grantAccess',SERVICE,c.u,await c.now()+100);
  await c.send(c.user,'revokeAccess',SERVICE,c.u);await c.send(c.admin,'setPaused',false);
  assert.equal(await c.contract.verifyIdentity(c.u),true);assert.equal(await c.contract.checkAccess(c.u,SERVICE),false);
});
test('admin two-step transfer; unauthorized changes and zero addresses rejected',async t=>{
  const c=await fixture(t);
  await denies(c.contract,c.user,'setIssuer',c.u,true);await denies(c.contract,c.user,'setResource',SERVICE,c.u,true);
  await denies(c.contract,c.admin,'setIssuer',ZeroAddress,true);await denies(c.contract,c.admin,'setResource',ZeroHash,c.m,true);
  await denies(c.contract,c.admin,'proposeAdmin',ZeroAddress);
  await c.send(c.admin,'proposeAdmin',c.s);await denies(c.contract,c.user,'acceptAdmin');
  await c.send(c.admin,'cancelAdminTransfer');await denies(c.contract,c.stranger,'acceptAdmin');
  await c.send(c.admin,'proposeAdmin',c.s);await c.send(c.stranger,'acceptAdmin');
  assert.equal(await c.contract.admin(),c.s);await denies(c.contract,c.admin,'setPaused',true);
});
