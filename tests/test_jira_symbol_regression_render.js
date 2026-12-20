/* Run: node tests/test_jira_symbol_regression_render.js */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../static/app.js'),'utf8');
const ctx=vm.createContext({
 esc:v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),
 notice:v=>'<p>'+String(v)+'</p>',
 jiraTitle:v=>String(v),jiraKeyPattern:/^[A-Z]+-\d+$/,
});
vm.runInContext(src.slice(src.indexOf('function pythonDiffLine'),src.indexOf('function bindPythonFocus')),ctx);
const a='APP-1',b='APP-2',sha='a'.repeat(40);
const method={symbol:'Model.validate',path:'model.py',kind:'METHOD',changes:[{change:'MODIFIED',sha,subject:'APP-1 validation',before:[{line:4,end_line:5,basis:'METHOD',excerpt:'return old'}],after:[{line:4,end_line:5,basis:'METHOD',excerpt:'return "<script>"'}]}]};
const field={symbol:'Model.limit',path:'model.py',kind:'ATTRIBUTE',changes:[]};
const code={status:'FOUND',scope:'Commit-parent syntax changes',requested_jira_keys:[a,b],ticket_commits:{[a]:{count:1},[b]:{count:2}},common_methods:[method],unique_methods:{[a]:[],[b]:[]},common_attributes:[],unique_attributes:{[a]:[],[b]:[field]},by_jira:{[a]:{methods:[method]},[b]:{methods:[method],attributes:[field]}}};
let html=ctx.pythonResultBody({intent:'jira_code_comparison',jira_code_comparison:code});
for(const expected of ['Common methods','Common attributes','Unique to APP-2 · attributes','Model.validate','Model.limit','Before (commit parent)','After (commit)','return old','&lt;script&gt;','APP-1 validation','aaaaaaaaaaaa'])assert.ok(html.includes(expected),expected);
assert.ok(!html.includes('<script>'));
html=ctx.pythonJiraCodeComparison({jira_code_comparison:{...code,status:'PARTIAL',skipped_files:[{path:'other.py',reason:'AST unavailable'}]}});
assert.ok(html.includes('Partial coverage'));assert.ok(html.includes('other.py'));assert.ok(html.includes('AST unavailable'));
html=ctx.pythonJiraCodeComparison({jira_code_comparison:{...code,status:'UNAVAILABLE',reason:'Git not available'}});
assert.ok(html.includes('Git not available'));assert.ok(!html.includes('Common methods'));
const test={test_id:'T-1',suite:'qa.xlsx#Suite',definition_status:'DIFFERENT',records:[{document:'qa.xlsx#Suite:2',version:'v1',chunk:0,row:{'Test ID':'T-1',Scenario:'Validate <limit>',Input:'3','Expected result':'Rejected','Execution status':'Not executed'}}]};
const candidate={...test,reasons:[{basis:'TICKET_MAPPING_ASSOCIATION',symbol:{symbol:'Model.limit',path:'model.py',shas:[sha]},mapping:{document:'mapping.xlsx#Map:3',version:'v1',row:{'Mapping ID':'M-1','Source attribute':'limit','Target attribute':'limit'}}}]};
const qa={status:'FOUND',scope:'Existing indexed records',requested_jira_keys:[a,b],existing_test_ticket:a,change_ticket:b,has_indexed_tests:{[a]:true,[b]:true},common_tests:[test],unique_tests:{[a]:[],[b]:[]},by_jira:{[a]:[test],[b]:[test]},regression_candidates:[candidate]};
html=ctx.pythonResultBody({intent:'jira_regression_comparison',jira_regression_comparison:qa,jira_code_comparison:code});
for(const expected of ['Existing QA and regression comparison','JIRA code comparison','Common test identities','DIFFERENT','T-1','Review candidate','Ticket-linked mapping association (test coverage not verified)','mapping.xlsx#Map:3','M-1','Model.limit','Validate &lt;limit&gt;','Not executed','no execution or test coverage has been verified'])assert.ok(html.includes(expected),expected);
assert.ok(!html.includes('Validate <limit>'));
html=ctx.pythonJiraRegressionComparison({jira_regression_comparison:{...qa,status:'PARTIAL',has_indexed_tests:{[a]:true,[b]:false},regression_candidates:[]}});
for(const expected of ['Partial code or QA evidence','No indexed structured QA rows for APP-2','does not prove the other ticket is unaffected'])assert.ok(html.includes(expected),expected);
console.log('JIRA code and QA regression UI rendering passed (5 scenarios)');
