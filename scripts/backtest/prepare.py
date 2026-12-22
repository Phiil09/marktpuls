import csv,json,math,datetime as dt
import os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'data','')
def tab(fn,start):
    out=[];hdr=None;on=False
    for l in open(D+fn,encoding='latin1'):
        p=[x.strip() for x in l.rstrip('\n').split(',')]
        if not on:
            if p[0]=='' and len(p)>3: hdr=p[1:];on=True
            continue
        if not p[0].isdigit(): break
        if p[0]>=start: out.append((p[0],[float(x) for x in p[1:]]))
    return hdr,out
h,f=tab('F-F_Research_Data_Factors_daily.csv','19260701')
S={}
def ts(s): return int(dt.datetime(int(s[:4]),int(s[4:6]),int(s[6:8]),tzinfo=dt.timezone.utc).timestamp()/86400)
v=100;c=100;t=[];x=[];cash=[]
for d,r in f:
    v*=1+(r[0]+r[3])/100; c*=1+r[3]/100; t.append(ts(d));x.append(round(v,5));cash.append(round(c,6))
S['US-Markt']={'type':'etf','g':'markt','t':t,'v':x}
CASH={'t':t,'v':cash}
h,ind=tab('49_Industry_Portfolios_Daily.csv','19260701')
for i,n in enumerate(h):
    t=[];x=[];v=100
    for d,r in ind:
        if r[i]<=-99: 
            t=[];x=[];v=100;continue
        v*=1+r[i]/100;t.append(ts(d));x.append(round(v,5))
    S['Br:'+n]={'type':'etf','g':'branche','t':t,'v':x}
for n,fn in (('BTC','btc.csv'),('ETH','eth.csv')):
    t=[];x=[]
    for r in csv.DictReader(open(D+fn)):
        if r['PriceUSD']: t.append(ts(r['time'].replace('-','')));x.append(float(r['PriceUSD']))
    S[n]={'type':'crypto','g':'krypto','t':t,'v':x}
open(D+'data.js','w').write('export const S='+json.dumps(S,separators=(',',':'))+';export const CASH='+json.dumps(CASH,separators=(',',':'))+';')
print({k:(len(s['t'])) for k,s in S.items()})
