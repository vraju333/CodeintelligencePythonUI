/* Run: node tests/test_ask_export.js */
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../static/app.js'),'utf8');
const elements={question:{value:'Show the complete impact of changing max_items.'},run:{},export:{},runState:{},mainTitle:{},mainBody:{}};
let request;
const context=vm.createContext({
  state:{project:'sample',result:{question:'Old history',history:{total_commits:99}},view:'ask'},
  ciViewEpoch:0,askRunId:0,
  $: key=>elements[key],requireProject:()=>true,setView:()=>{},notice:x=>x,
  renderPythonAnswer:()=>{},saveRecent:()=>{},URLSearchParams,
  api:()=>new Promise((resolve,reject)=>{request={resolve,reject}})
});
const start=src.indexOf('async function run(){');
vm.runInContext(src.slice(start,src.indexOf('function saveRecent',start)),context);
(async()=>{
  let pending=context.run();
  assert.equal(context.state.result,null,'Previous answer must be cleared while a request runs');
  assert.equal(elements.export.disabled,true);
  request.reject(Object.assign(new Error('Backend response exceeded the 240-second read timeout'),{httpStatus:504}));
  await pending;
  assert.equal(context.state.result.question,elements.question.value);
  assert.equal(context.state.result.status,'REQUEST_FAILED');
  assert.equal(context.state.result.http_status,504);
  assert.equal(context.state.result.history,undefined);
  assert.equal(elements.export.disabled,false);
  pending=context.run();
  request.resolve({question:elements.question.value,intent:'symbol_impact'});
  await pending;
  assert.equal(context.state.result.intent,'symbol_impact');
  assert.equal(elements.runState.textContent,'Completed');
  pending=context.run();
  context.state.project='different';
  ++context.ciViewEpoch;
  context.state.result={question:'Different project evidence'};
  request.reject(new Error('Old request failed'));
  await pending;
  assert.equal(context.state.result.question,'Different project evidence');
  console.log('ASK stale-export, success and obsolete-request checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
