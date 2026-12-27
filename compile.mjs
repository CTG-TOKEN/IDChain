import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import solc from 'solc';
export function compile() {
  const name = 'IdentityVerification.sol';
  const content = fs.readFileSync(new URL(name, import.meta.url), 'utf8');
  const input = {
    language: 'Solidity', sources: {[name]: {content}},
    settings: {optimizer: {enabled:true, runs:200}, evmVersion:'cancun',
      outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object']}}}
  };
  const out=JSON.parse(solc.compile(JSON.stringify(input)));
  const errors=(out.errors ?? []).filter(e=>e.severity==='error');
  if(errors.length) throw Error(errors.map(e=>e.formattedMessage).join('\n'));
  const artifact=out.contracts[name].IdentityVerification;
  return {abi:artifact.abi, bytecode:'0x'+artifact.evm.bytecode.object,
    runtimeBytes:artifact.evm.deployedBytecode.object.length/2, compiler:solc.version()};
}
if (process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]) {
  const a=compile(); console.log('Compiled with '+a.compiler+'; runtime '+a.runtimeBytes+' bytes.');
}
