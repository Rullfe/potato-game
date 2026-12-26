# -*- coding: utf-8 -*-
"""线上端到端验证：2FA 一人一码、动态码、登录第二步、剧情锁"""
import json,base64,hmac,hashlib,struct,time,urllib.request,urllib.error,sys
B='https://potato-game.pages.dev'
def post(p,b,t=None):
    h={'content-type':'application/json','user-agent':'Mozilla/5.0 (compatible; PotatoVerify/1.0)','accept':'application/json,*/*'}
    if t:h['authorization']='Bearer '+t
    r=urllib.request.Request(B+'/api/'+p,data=json.dumps(b).encode(),method='POST',headers=h)
    try:
        with urllib.request.urlopen(r,timeout=30) as f:return f.status,json.loads(f.read() or b'{}')
    except urllib.error.HTTPError as e:
        try:return e.code,json.loads(e.read() or b'{}')
        except Exception:return e.code,{}
def get(p):
    try:
        with urllib.request.urlopen(urllib.request.Request(B+p,headers={'user-agent':'Mozilla/5.0 (compatible; PotatoVerify/1.0)'}),timeout=30) as f:return f.status,f.read()
    except Exception as e:return getattr(e,'code',0),b''
def totp(s,ts=None):
    ts=ts if ts is not None else int(time.time())//30
    k=base64.b32decode(s+'='*((8-len(s)%8)%8));c=struct.pack('>Q',ts)
    h=hmac.new(k,c,hashlib.sha1).digest();o=h[19]&15
    return '%06d'%(((h[o]&127)<<24|h[o+1]<<16|h[o+2]<<8|h[o+3])%1000000)
P=F=0
def ck(n,c,extra=''):
    global P,F
    print(('OK  ' if c else 'FAIL')+' '+n+(' | '+str(extra)[:200] if extra else ''),flush=True)
    if c:P+=1
    else:F+=1
# 静态资源
for p in ['/','/game.html','/js/qr.js','/style.css','/story/ch8.js']:
    s,_=get(p);ck('静态 '+p,s==200 or (p=='/game.html' and s in (200,308)),'http '+str(s))
s,d=post('clock',{});ck('时钟接口',s==200 and d.get('period')==30 and d.get('algorithm')=='SHA1',d)
U='线上A'+str(int(time.time()))[-5:]
V='线上B'+str(int(time.time()))[-4:]
s,r=post('register',{'username':U,'password':'pw123456'})
s2,r2=post('register',{'username':V,'password':'pw123456'})
ck('注册双账号',s==200 and s2==200,(r.get('uid'),r2.get('uid')))
if s!=200 or s2!=200:
    print('无法继续');sys.exit(1)
ck('UID 纯数字且递增',str(r['uid']).isdigit() and r2['uid']==r['uid']+1)
ck('一人一码：密钥互异',r['totpSecret']!=r2['totpSecret'])
ck('otpauth 绑定各自UID',('UID'+str(r['uid'])) in r['otpauth'] and ('UID'+str(r2['uid'])) in r2['otpauth'])
ck('otpauth 显式标准参数','algorithm=SHA1&digits=6&period=30' in r['otpauth'])
S=r['totpSecret'];S2=r2['totpSecret']
s,v=post('verify-2fa',{'tmpToken':r['tmpToken'],'code':totp(S)})
ck('RFC6238 动态码绑定',s==200 and bool(v.get('token')),v.get('error',''))
T=v.get('token','')
s,l=post('login',{'id':str(r['uid']),'password':'pw123456'})
ck('登录第一步',s==200 and bool(l.get('tmpToken')))
full=totp(S).translate(str.maketrans('0123456789','０１２３４５６７８９'))
s,l2=post('login-2fa',{'tmpToken':l['tmpToken'],'code':full[:3]+' '+full[3:]})
ck('登录第二步（全角+空格归一化）',s==200 and bool(l2.get('token')),l2.get('error',''))
s,l3=post('login',{'id':str(r2['uid']),'password':'pw123456'})
s,l4=post('login-2fa',{'tmpToken':l3['tmpToken'],'code':totp(S)})
ck('用他人动态码登录被拒',s==401,l4.get('hint','')[:60])
s,l5=post('login',{'id':str(r2['uid']),'password':'pw123456'})
s,l6=post('login-2fa',{'tmpToken':l5['tmpToken'],'code':totp(S2)})
ck('本人动态码登录通过',s==200,l6.get('error',''))
T2=l6.get('token','')
s,lg=post('login',{'id':str(r2['uid']),'password':'pw123456'})
s,bad=post('login-2fa',{'tmpToken':lg['tmpToken'],'code':'000000'})
ck('错码有诊断提示',s==401 and 'hint' in bad and 'serverTime' in bad)
for name,payload,expect in [
    ('空号跳第8章',{'id':'c8_1','req':['retreat'],'set':''},403),
    ('伪造通关标记',{'id':'c4_12','req':[],'set':'b4'},403),
    ('正常进第1章',{'id':'c1_1','req':[],'set':''},200)]:
    st,_=post('step',payload,T2);ck(name,st==expect,'http '+str(st))
print('\n=== %d 通过 / %d 失败 ==='%(P,F),flush=True)
sys.exit(1 if F else 0)
