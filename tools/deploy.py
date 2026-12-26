# -*- coding: utf-8 -*-
"""纯 Cloudflare API 部署（不用 Wrangler）：建 KV、建 Pages 项目、绑定、Direct Upload"""
import os,sys,json,hashlib,urllib.request,urllib.error,urllib.parse,uuid
T=os.environ['T'];BASE='https://api.cloudflare.com/client/v4'
H={'Authorization':'Bearer '+T,'Content-Type':'application/json','User-Agent':'potato-deploy/1'}
def call(method,path,body=None,raw=None,ctype='application/json'):
    d=raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    h=dict(H);h['Content-Type']=ctype
    r=urllib.request.Request(BASE+path,data=d,method=method,headers=h)
    try:
        with urllib.request.urlopen(r,timeout=60) as f: return f.status,json.loads(f.read() or b'{}')
    except urllib.error.HTTPError as e: return e.code,json.loads(e.read() or b'{}')
def multipart(manifest,files):
    b='----POTATO'+uuid.uuid4().hex;out=[]
    def part(name,val,fn=None,ct=None):
        s=b'--'+b.encode()+b'\r\n'
        s+=('Content-Disposition: form-data; name="%s"'%name).encode()
        if fn:s+=('; filename="%s"'%fn).encode()
        s+=b'\r\n'
        if ct:s+=('Content-Type: %s\r\n'%ct).encode()
        s+=b'\r\n'+val+b'\r\n';out.append(s)
    part('manifest',json.dumps(manifest).encode())
    for h,(p,data) in files.items(): part(h,data,p)
    out.append(b'--'+b.encode()+b'--\r\n')
    return b''.join(out),'multipart/form-data; boundary='+b
def out(*a):print(*a,flush=True)
st,d=call('GET','/accounts');AID=d['result'][0]['id'];out('账号',AID)
# 1 KV
st,d=call('GET','/accounts/%s/storage/kv/namespaces'%AID)
ns=next((x for x in d.get('result',[]) if x['title']=='POTATO_KV'),None)
if not ns:
    st,d=call('POST','/accounts/%s/storage/kv/namespaces'%AID,{'title':'POTATO_KV'})
    ns=d.get('result');out('建KV',st,'errors=',str(d.get('errors')),'result=',ns)
if not ns:sys.exit('❌ KV 创建失败')
NID=ns['id'];out('KV id',NID)
# 2 项目
PROJ='potato-game'
st,d=call('GET','/accounts/%s/pages/projects/%s'%(AID,PROJ))
if st!=200:
    st,d=call('POST','/accounts/%s/pages/projects'%AID,{'name':PROJ,'production_branch':'main'})
    out('建项目',st,'errors=',str(d.get('errors')),'result=',str(d.get('result'))[:300])
else:out('项目已存在',d['result']['subdomain'])
# 3 绑定
st,d=call('PATCH','/accounts/%s/pages/projects/%s'%(AID,PROJ),{'deployment_configs':{'production':{'kv_namespaces':{'POTATO_KV':{'namespace_id':NID}}},'preview':{'kv_namespaces':{'POTATO_KV':{'namespace_id':NID}}}}})
out('绑定KV',st,'errors=',str(d.get('errors'))[:600])
# 4 Direct Upload
root='dist';manifest={};files={}
for dp,dn,fn in os.walk(root):
    for f in fn:
        full=os.path.join(dp,f);rel=os.path.relpath(full,root).replace(os.sep,'/')
        data=open(full,'rb').read();h=hashlib.sha256(data).hexdigest()
        manifest['/'+rel]=h;files[h]=('/'+rel,data)
body,ct=multipart(manifest,files)
out('multipart前240字节',repr(body[:240]))
st,d=call('POST','/accounts/%s/pages/projects/%s/deployments'%(AID,PROJ),raw=body,ctype=ct)
out('上传 %d 个文件 -> %s'%(len(files),st),'errors=',str(d.get('errors'))[:800])
r=d.get('result') or {}
out('URL','https://'+(r.get('url') or PROJ+'.pages.dev'))
if st>=300:sys.exit('❌ 部署失败')
