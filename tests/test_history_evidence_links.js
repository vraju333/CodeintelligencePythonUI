/* Run: node tests/test_history_evidence_links.js */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../static/app.js'),'utf8');
const ctx=vm.createContext({
 URL,
 normalizeProjectPath:p=>String(p||'').replaceAll('\\','/').toLowerCase(),
 notice:v=>'<p>'+String(v)+'</p>',
});
vm.runInContext(src.slice(0,src.indexOf('const fmt=')),ctx);
vm.runInContext(src.slice(src.indexOf('function pythonDiffLine'),src.indexOf('function bindPythonFocus')),ctx);
const sha='a'.repeat(40),url='https://github.com/example/repository/commit/'+sha;
const commit={sha,subject:'APP-1 AIP-44 update',jira_keys:['APP-1','AIP-44'],commit_url:url,committed_epoch:1734000000,author_name:'Tester'};
const jira='https://example.atlassian.net/browse/APP-1';
const r={intent:'symbol_jira',requirements:[{jira_id:'APP-1',title:'Known requirement'}],jira_links:{'APP-1':jira},missing_jira_keys:['AIP-44'],history:{status:'FOUND',assignment_search_complete:false,total_commits:53,commits:[commit]}};
let html=ctx.pythonGroupedEvidence(r);
assert.ok(html.includes('JIRA evidence · 1'));
assert.ok(html.includes('Historical commit references · 1'));
assert.ok(html.includes('AIP-44</span> · Unverified commit reference'));
assert.ok(html.includes('href="'+jira+'"'));
assert.ok(html.includes('lower bounds'));
assert.ok(html.includes('1 / 53'));
assert.equal((html.match(/href="https:\/\/github\.com\/example\/repository\/commit\//g)||[]).length,2,'shared commit remains visible in both groups');
assert.ok(!html.includes('/browse/AIP-44'));
html=ctx.pythonCommit(commit);
assert.ok(html.match(/<summary>[^]*href="https:\/\/github\.com\/example\/repository\/commit\/[^]*View Git commit ↗<\/a><\/summary>/));
assert.ok(html.includes('target="_blank" rel="noopener noreferrer"'));
assert.equal((html.match(/View Git commit/g)||[]).length,1);
for(const bad of [
 'javascript:alert(1)','https://github.com.evil.invalid/example/repo/commit/'+sha,
 'https://github.com@example.invalid/example/repo/commit/'+sha,
 'https://github.com/example/repo/commit/'+'b'.repeat(40),
 'https://github.com/example/repo/commit/'+sha+'?token=x',
 undefined
]){
 assert.ok(!ctx.pythonCommit({...commit,commit_url:bad}).includes('View Git commit'),String(bad));
}
for(const [host,suffix] of [['gitlab.com','/-/commit/'],['bitbucket.org','/commits/']]){
 assert.ok(ctx.pythonCommit({...commit,commit_url:'https://'+host+'/org/repo'+suffix+sha}).includes('View Git commit'));
}
html=ctx.pythonGroupedEvidence({...r,requirements:[],jira_links:{},missing_jira_keys:['AIP-44'],history:{...r.history,commits:[{...commit,jira_keys:['AIP-44']}]}});
assert.ok(!html.includes('JIRA evidence · 1'));
assert.ok(html.includes('Historical commit references · 1'));
assert.ok(html.includes('href="'+url+'"'));
html=ctx.pythonGroupedEvidence({...r,requirements:[],jira_links:{'APP-1':jira},missing_jira_keys:['APP-1'],history:{...r.history,commits:[{...commit,jira_keys:['APP-1']}]}});
assert.ok(html.includes('Configured JIRA link; no indexed requirement'));
assert.ok(html.includes('href="'+jira+'"'));
for(const bad of ['javascript:alert(1)','https://example.atlassian.net.evil.invalid/browse/APP-1','https://example.atlassian.net/browse/APP-2','https://example.atlassian.net/browse/APP-1?token=x']){
 assert.equal(ctx.pythonJiraEvidenceUrl({...r,jira_links:{'APP-1':bad}},'APP-1'),null);
}
const source={source_type:'JIRA',project_path:'project',config:{project_key:'APP'},location:'https://example.atlassian.net',enabled:true};
assert.equal(ctx.jiraBrowseUrl('APP-1',[source],'project'),jira);
assert.equal(ctx.jiraBrowseUrl('APP-1',[{...source,enabled:false}],'project'),null);
assert.equal(ctx.jiraBrowseUrl('APP-1',[source],'other-project'),null);
assert.equal(ctx.jiraBrowseUrl('AIP-44',[source],'project'),null);
const dir=process.env.CI_LINK_EVIDENCE_DIR;
if(dir){
 const load=name=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8').replace(/^\uFEFF/,''));
 for(const filename of ['codeintelligence-evidence (27)(9).json','codeintelligence-evidence (28)(9).json','codeintelligence-evidence (29)(9).json']){
  const data=load(filename);
  const c=data.history.commits.find(c=>c.commit_url);
  assert.ok(c);
  assert.ok(ctx.pythonCommit(c).includes('href="'+c.commit_url+'"'));
 }
 const org=load('codeintelligence-evidence (44)(2).json');
 html=ctx.pythonGroupedEvidence(org);
 for(const req of org.requirements){
  if(org.jira_links[req.jira_id])assert.ok(html.includes('href="'+org.jira_links[req.jira_id]+'"'));
 }
 const range=load('codeintelligence-evidence (17)(20261220-144522).json');
 html=ctx.pythonTicketRange(range);
 for(const key of ['ORG-2','ORG-5'])assert.ok(html.includes('href="'+range.jira_links[key]+'"'));
 assert.ok(html.includes('Common files · Both JIRAs'));assert.ok(html.includes('New files'));
 for(const name of ['codeintelligence-evidence (13)(20261220-144351).json','codeintelligence-evidence (16)(20261220-144351).json']){
  const data=load(name);
  html=ctx.pythonResultBody(data);
  for(const key of ['ORG-2','ORG-7'])assert.ok(html.includes('href="'+data.jira_links[key]+'"'));
 }
 console.log('Real Airflow and Organization Details export rendering passed.');
}
console.log('Historical reference separation, visible commit links, Jira links, invalid URL, and project isolation checks passed.');
