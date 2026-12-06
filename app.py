"""Local Python Edition UI gateway; no Java backend dependencies."""
import os,re
from pathlib import Path
import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
ROOT=Path(__file__).resolve().parent
BACKEND=os.getenv('CI_PYTHON_BACKEND_URL','http://127.0.0.1:8082').rstrip('/')
ROUTES={'GET':{'/health','/api/projects','/api/projects/history-sync','/api/projects/history-search','/api/python-intelligence/ask','/api/python-intelligence/mappings','/api/engineering-documents/search','/api/attribute-lineage/impact','/api/endpoint-flow/endpoints','/api/endpoint-flow/analyze','/api/scenarios/active-project','/api/scenario-baselines/overview','/api/jira-knowledge/search'},'POST':{'/api/projects/register','/api/projects/select','/api/projects/history-sync','/api/python-intelligence/mappings','/api/engineering-documents/ingest','/api/jira-knowledge/save-index'}}
app=FastAPI(title='CodeIntelligence Python UI')
app.mount('/static',StaticFiles(directory=ROOT/'static'),name='static')
@app.get('/')
def home(): return FileResponse(ROOT/'templates/index.html')
@app.api_route('/ui/api/{path:path}',methods=['GET','POST'])
async def gateway(path:str,request:Request):
    route='/'+path
    if route not in ROUTES.get(request.method,set()): raise HTTPException(404,'Route not exposed')
    if request.method=='POST' and request.headers.get('origin') and request.headers['origin'] != str(request.base_url).rstrip('/'):
        raise HTTPException(403,'Cross-origin write denied')
    body=await request.body()
    if len(body)>12*1024*1024: raise HTTPException(413,'Request too large')
    headers={}
    if request.headers.get('content-type'): headers['content-type']=request.headers['content-type']
    try:
        async with httpx.AsyncClient(timeout=180,trust_env=False) as client:
            resp=await client.request(request.method,BACKEND+route,params=list(request.query_params.multi_items()),content=body,headers=headers)
        return Response(resp.content,status_code=resp.status_code,media_type=resp.headers.get('content-type','application/json'))
    except httpx.TimeoutException: raise HTTPException(504,'Backend timed out; check logs before retrying')
    except httpx.RequestError: raise HTTPException(502,'Python backend unavailable')
