import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
function compose(args){return execFileSync('docker',['compose',...args],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()}
function token(){return compose(['--profile','testing','run','--rm','test-runner','node','src/mint-dev-token.js','EST-001']).split(/\s+/).at(-1)}
const report={protocol:'PNF-06',started_at:new Date().toISOString(),scenario:'Cerrar sesión en Nodo 1 y reutilizar el mismo token en Nodo 2'};
try{
  compose(['--profile','testing','run','--rm','test-runner','node','src/reset-test-data.js']);
  const bearer=token();
  const logout=await fetch('http://127.0.0.1:3101/api/v1/auth/logout',{method:'POST',headers:{Authorization:`Bearer ${bearer}`}});
  const logoutBody=await logout.json();
  const next=await fetch('http://127.0.0.1:3102/api/v1/auth/me',{headers:{Authorization:`Bearer ${bearer}`}});
  const nextBody=await next.json();
  report.finished_at=new Date().toISOString();
  report.node_a=logout.headers.get('x-node-id');
  report.node_b=next.headers.get('x-node-id');
  report.logout_http=logout.status;
  report.node_b_http=next.status;
  report.node_b_error=nextBody.error_code;
  report.pass=logout.status===200&&next.status===401&&nextBody.error_code==='TOKEN_REVOKED'&&report.node_a!==report.node_b;
  report.logout_result=logoutBody.data?.revoked;
  fs.mkdirSync(path.join(root,'evidence/runtime'),{recursive:true});
  fs.writeFileSync(path.join(root,'evidence/runtime/PNF-06.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
  if(!report.pass)process.exitCode=1;
}catch(error){console.error('PNF-06 no ejecutado:',error.message);process.exitCode=2}
