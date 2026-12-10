import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const base=process.env.PNF_BASE_URL||'http://localhost:8081';
function compose(args){return execFileSync('docker',['compose',...args],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()}
function token(){return compose(['--profile','testing','run','--rm','test-runner','node','src/mint-dev-token.js','BIB-001']).split(/\s+/).at(-1)}

const report={protocol:'PNF-01',started_at:new Date().toISOString(),base_url:base,scenario:'10 solicitudes simultáneas al mismo ejemplar por medio del Balanceador'};
try{
  compose(['--profile','testing','run','--rm','test-runner','node','src/reset-test-data.js']);
  const bearer=token();
  const due_at=new Date(Date.now()+86400000).toISOString();
  const requests=Array.from({length:10},(_,i)=>fetch(`${base}/api/v1/bibliotecario/prestamos`,{
    method:'POST',headers:{Authorization:`Bearer ${bearer}`,'Content-Type':'application/json','X-Request-ID':`PNF01-${i+1}`},
    body:JSON.stringify({institutional_id:'EST-001',copy_code:'COP-001',loan_type:'INTERNAL',due_at})
  }).then(async r=>({status:r.status,node:r.headers.get('x-node-id'),body:await r.json()})));
  const results=await Promise.all(requests);
  report.finished_at=new Date().toISOString();
  report.http_statuses=results.map(x=>x.status);
  report.node_ids=[...new Set(results.map(x=>x.node).filter(Boolean))];
  report.created=results.filter(x=>x.status===201).length;
  report.conflicts=results.filter(x=>x.status===409).length;
  report.unexpected=results.filter(x=>![201,409].includes(x.status)).map(x=>({status:x.status,body:x.body}));
  report.pass=report.created===1&&report.conflicts===9&&report.unexpected.length===0&&report.node_ids.length>=2;
  fs.mkdirSync(path.join(root,'evidence/runtime'),{recursive:true});
  fs.writeFileSync(path.join(root,'evidence/runtime/PNF-01.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
  if(!report.pass)process.exitCode=1;
}catch(error){console.error('PNF-01 no ejecutado:',error.message);process.exitCode=2}
