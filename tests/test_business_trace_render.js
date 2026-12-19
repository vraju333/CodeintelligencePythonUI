/* Run: node tests/test_business_trace_render.js */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../static/app.js'),'utf8');
const excerpt=src.slice(src.indexOf('function pythonDiffLine'),src.indexOf('function bindPythonFocus'));
const ctx=vm.createContext({
 esc: v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),
 notice: v=>'<p>'+String(v)+'</p>',
 jiraTitle: v=>String(v),
 jiraKeyPattern:/^[A-Z]+-\d+$/,
});
vm.runInContext(excerpt,ctx);
let html=ctx.pythonCommit({sha:'a'.repeat(40),subject:'APP-2 change',matches:[{path:'model.py',line:'+field=2',hunk:'@@ [CI_AST_OWNER:Model.run]'}],git_diffs:[{path:'model.py',status:'AVAILABLE',diff:'@@ -1 +1 @@\n-field=1\n+field=<value>'}]});
assert.ok(html.includes('Actual Git diff'));
assert.ok(html.includes('field=&lt;value&gt;'));
assert.ok(html.includes('Model.run'));
html=ctx.pythonTicketRange({history:{status:'FOUND',total_commits:1,commits:[],comparison:{start:{jira_id:'APP-1',sha:'a'.repeat(40)},end:{jira_id:'APP-2',sha:'b'.repeat(40)},diff:'-old\n+new',changed_files:['M\tmodel.py']}}});
assert.ok(html.includes('Earlier boundary: APP-1'));
assert.ok(html.includes('Later boundary: APP-2'));
assert.ok(html.includes('Actual endpoint-to-endpoint Git diff'));
assert.ok(html.includes('+new'));
html=ctx.pythonTicketRange({history:{status:'TICKET_COMMITS_NOT_FOUND',comparison:{missing_jira_keys:['APP-3']}}});
assert.ok(html.includes('APP-3'));
html=ctx.pythonMappingGaps({mapping_gap:{status:'FOUND',scope:'Documentation only',checked_rows:1,findings:[{mapping_id:'M1',document:'mapping.xlsx',version:'v1',fields:[{field:'Mandatory',value:'Unconfirmed',status:'UNCONFIRMED'}]}]}});
assert.ok(html.includes('Mapping documentation gaps'));
assert.ok(html.includes('Unconfirmed'));
html=ctx.pythonUnconfirmedTickets({requirements_without_confirmed_history:[{jira_id:'APP-3',title:'Proposed'}]});
assert.ok(html.includes('without confirmed Git history'));
html=ctx.pythonResultBody({intent:'symbol_impact',source_evidence:{references:[]},business_evidence:[]});
assert.ok(html.includes('Existing QA cases'));
assert.ok(html.includes('Historical impact'));

html=ctx.pythonResultBody({intent:'jira_details',retrieval_dsl:{sources:['GIT','JIRA','DOCUMENTS','SOURCE_CODE']},requirements:[],implementation_gap:{scope:'Static comparison',commit:'a'.repeat(40),checks:[{jira_id:'APP-3',constraint:'EXACT_DIGIT_COUNT',status:'REQUIREMENT_CONFLICT',path:'schema.py',line:9,symbol:'Request.referenceCode',expected_length:6,implemented_length:7,pattern:'^[0-9]{7}$'}]}});
assert.ok(html.includes('REQUIREMENT_CONFLICT'));
assert.ok(html.includes('Required digit count</th><td>6'));
assert.ok(html.includes('Current declared digit count</th><td>7'));
assert.ok(html.includes('schema.py:9'));
assert.ok(html.includes('Runtime rejection and test execution are not verified'));
html=ctx.pythonGapEvidence({implementation_gap:{scope:'Static comparison',checks:[{jira_id:'APP-3',constraint:'EXACT_DIGIT_COUNT',status:'UNABLE_TO_VERIFY',reason:'Ambiguous pattern',candidates:[{path:'schema.py',line:2,symbol:'Request.code',pattern:'<dynamic>'}]}]}});
assert.ok(html.includes('UNABLE_TO_VERIFY'));
assert.ok(html.includes('&lt;dynamic&gt;'));
html=ctx.pythonGapEvidence({implementation_gap:{scope:'Static comparison',checks:[{jira_id:'APP-4',constraint:'DOMAIN_CONFIGURATION',status:'CONFIGURATION_GAP',path:'config.py',line:1,symbol:'DENIED_DOMAINS',expected:['alpha.example','beta.example'],missing:['beta.example'],membership_evidence:[{path:'validator.py',line:2}]}]}});
assert.ok(html.includes('Missing from configuration'));
assert.ok(html.includes('Present in configuration'));
assert.ok(html.includes('validator.py:2'));
const impact={
 intent:'symbol_impact',source_evidence:{references:[]},
 requirements:[{jira_id:'APP-1',title:'Reference code'},{jira_id:'APP-2',title:'Contact address',reference_warning:'Verify reference'}],
 jira_reference_warnings:[{jira_id:'APP-2',title:'Contact address',reference_warning:'Verify reference'}],
 business_evidence:[
  {document:'map.xlsx#Sheet:2',version:'v1',chunk:0,evidence_category:'MAPPING',content:'Worksheet: Sheet\n'+JSON.stringify({'Mapping ID':'M2',JIRA:'APP-2'}),reference_conflict_jira_keys:['APP-2']},
  {document:'qa.xlsx#Sheet:2',version:'v1',chunk:0,evidence_category:'QA',content:'Worksheet: Sheet\n'+JSON.stringify({'Test ID':'T1',JIRA:'APP-2','Execution status':'Not executed'}),reference_conflict_jira_keys:['APP-2']},
  {document:'qa.xlsx#Sheet:3',version:'v1',chunk:0,evidence_category:'QA',content:'Worksheet: Sheet\n'+JSON.stringify({'Test ID':'T2',JIRA:'APP-1'})}
 ]
};
for(const focus of ['all','mapping','qa','history']){
 html=ctx.pythonImpactPanel(impact,focus);
 assert.ok(html.includes('Document reference APP-2 is not corroborated by JIRA'));
 assert.ok(html.includes('document evidence retained'));
 assert.ok(!html.includes('Document reference APP-1 is not corroborated'));
 if(focus==='all'||focus==='mapping')assert.ok(html.includes('M2'));
 if(focus==='all'||focus==='qa'){
  assert.ok(html.includes('T1'));
  assert.ok(html.includes('T2'));
  assert.ok(html.includes('Not executed'));
 }
 if(focus==='all'||focus==='history')assert.ok(html.includes('Document reference not corroborated'));
 if(focus==='mapping'||focus==='qa')assert.ok(html.includes('JIRA reference not corroborated: APP-2'));
}
assert.ok(!ctx.pythonImpactPanel(impact,'apis').includes('Document reference APP-2'));
console.log('UI rendering checks passed (9 existing + 5 impact focus scenarios)');
