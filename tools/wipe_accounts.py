# -*- coding: utf-8 -*-
"""清空 POTATO_KV 中的全部账号数据（UID、密码、TOTP密钥、会话、进度、计数器、排行榜）"""
import os,json,urllib.request,urllib.error,urllib.parse,sys
from collections import Counter
T=os.environ['T'];BASE='https://api.cloudflare.com/client/v4'
H={'Authorization':'Bearer '+T,'Content-Type':'application/json'}
def call(method,path,body=None):
    d=json.dumps(body).encode() if body is not None else None
    r=urllib.request.Request(BASE+path,data=d,method=method,headers=H)
    try:
        with urllib.request.urlopen(r,timeout=60) as f:return f.status,json.loads(f.read() or b'{}')
    except urllib.error.HTTPError as e:return e.code,json.loads(e.read() or b'{}')
st,d=call('GET','/accounts')
if st!=200:sys.exit('取账号失败 '+str(d))
AID=d['result'][0]['id']
st,d=call('GET','/accounts/%s/storage/kv/namespaces'%AID)
ns=next((x for x in d.get('result',[]) if x['title']=='POTATO_KV'),None)
if not ns:sys.exit('找不到 POTATO_KV')
NID=ns['id'];print('命名空间',NID,flush=True)
def listkeys():
    out=[];cur=None
    while True:
        p='/accounts/%s/storage/kv/namespaces/%s/keys?limit=1000'%(AID,NID)
        if cur:p+='&cursor='+urllib.parse.quote(cur)
        st,d=call('GET',p)
        if st!=200:print('列表失败',st,d,flush=True);break
        r=d.get('result',[]);out+=[x['name'] for x in r]
        cur=(d.get('result_info') or {}).get('cursor')
        if not cur or not r:break
    return out
keys=listkeys()
print('待删除键数:',len(keys),flush=True)
print('分类:',dict(Counter(k.split(':')[0] for k in keys)),flush=True)
ok=0
for k in keys:
    st,_=call('DELETE','/accounts/%s/storage/kv/namespaces/%s/values/%s'%(AID,NID,urllib.parse.quote(k,safe='')))
    if st==200:ok+=1
    else:print('删除失败',k,st,flush=True)
print('已删除:',ok,'/',len(keys),flush=True)
left=listkeys()
print('剩余键数:',len(left),flush=True)
print('计数器已清空，下次注册从 UID 10001 开始',flush=True)
sys.exit(0 if ok==len(keys) and not left else 1)
