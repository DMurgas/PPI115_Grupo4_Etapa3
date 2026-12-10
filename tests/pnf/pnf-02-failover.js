import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const base=process.env.PNF_BASE_URL||'http://localhost:8081';
function compose(args){return execFileSync('docker',['compose',...args],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()}
const report={protocol:'PNF-02',started_at:new Date().toISOString(),scenario:'Detener Nodo 1 y verificar continuidad a través de Nginx con los nodos restantes'};
let stopped=false;
try{
  compose(['--profile','testing','stop','test-app1']); stopped=true;
  const results=[];
  for(let i=0;i<15;i++){
    const r=await fetch(`${base}/api/v1/health`,{signal:AbortSignal.timeout(8000)});
    const body=await r.json();
    results.push({status:r.status,node:body.node_id,healthy:body.status});
  }
  report.finished_at=new Date().toISOString();
  report.results=results;
  report.statuses=results.map(x=>x.status);
  report.node_ids=[...new Set(results.map(x=>x.node))];
  report.pass=results.every(x=>x.status===200&&x.healthy==='ok'&&x.node!=='biblioteca-nodo-1')&&report.node_ids.length>=1;
}catch(error){report.error=error.message;process.exitCode=2}
finally{
  if(stopped){try{compose(['--profile','testing','start','test-app1'])}catch(error){report.restart_error=error.message;process.exitCode=2}}
  report.finished_at=report.finished_at||new Date().toISOString();
  fs.mkdirSync(path.join(root,'evidence/runtime'),{recursive:true});
  fs.writeFileSync(path.join(root,'evidence/runtime/PNF-02.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
  if(report.pass!==true&&process.exitCode===undefined)process.exitCode=1;
}
