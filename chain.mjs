import { network } from 'hardhat';
import { BrowserProvider, ContractFactory, id } from 'ethers';
import { compile } from './compile.mjs';
let artifact;
export const SERVICE = id('IDCHAIN_LOCAL_DEMO_RESOURCE');
export async function makeChain() {
  artifact ??= compile();
  const connection = await network.connect('demo');
  const provider = new BrowserProvider(connection.provider, undefined, {cacheTimeout:-1});
  const accounts = await Promise.all([0,1,2,3,4,5].map(i=>provider.getSigner(i)));
  const [admin,issuer,manager,user,stranger,otherIssuer]=accounts;
  const addresses=await Promise.all(accounts.map(s=>s.getAddress()));
  const factory=new ContractFactory(artifact.abi,artifact.bytecode,admin);
  const contract=await factory.deploy();
  await contract.waitForDeployment();
  const send=async (signer,fn,...args)=>await (await contract.connect(signer)[fn](...args)).wait();
  const now=async ()=>Number((await provider.getBlock('latest')).timestamp);
  const close=async ()=>{await provider.destroy();await connection.close();};
  return {connection,provider,contract,admin,issuer,manager,user,stranger,otherIssuer,addresses,send,now,close};
}
