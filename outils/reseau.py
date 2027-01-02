# GTFS -> reseau compact du matin, ou du soir avec PERIODE=soir. usage : python reseau.py gtfs.zip sortie.bin aaaammjj [heure_debut heure_fin]
# Les gares où plusieurs lignes de train partagent un seul arrêt sont scindées par groupe de quais, selon public/mesures/changements.csv.
import os,sys,zipfile,gzip,json,time,numpy as np,pandas as pd
ICI=os.path.dirname(os.path.abspath(__file__));C=pd.read_csv(os.path.join(ICI,'..','public','mesures','changements.csv'),dtype=str)
def scinder(q,lignes):
    """Renomme `arrêt` en `arrêt#k` dans q.stop_id, k = groupe de lignes sans marche entre elles (mêmes quais). Renvoie {nouvel arrêt: arrêt du GTFS} et les marches [(arrêt, arrêt, secondes)]."""
    vers={};marches=[]
    for gare,c in C.groupby('gare_id'):
        s='IDFM:monomodalStopPlace:'+gare;ici=sorted(set(lignes[q.stop_id==s]))
        if len(ici)<2:continue
        t={frozenset((a,b)):int(v) for a,b,v in zip(c.ligne_a,c.ligne_b,c.secondes)};G=[]
        for l in ici: # une paire absente de la table est une erreur : KeyError
            g=next((g for g in G if any(t[frozenset((l,m))]==0 for m in g)),None)
            if g:g.append(l)
            else:G.append([l])
        if len(G)<2:continue
        for k,g in enumerate(G):vers|={(s,l):f'{s}#{k}' for l in g}
        for i,g in enumerate(G):
            for j,h in enumerate(G):
                if i!=j:marches.append((f'{s}#{i}',f'{s}#{j}',round(np.mean([t[frozenset((l,m))] for l in g for m in h]))))
    n=pd.Series([vers.get(e) for e in zip(q.stop_id,lignes)],index=q.index,dtype=object);q=q.assign(stop_id=n.where(n.notna(),q.stop_id))
    print('gares scindées',len({s for s,_ in vers}),'en',len(set(vers.values())),'arrêts');return q,{b:a for (a,_),b in vers.items()},marches
T0=time.time();z=zipfile.ZipFile(sys.argv[1]);out=sys.argv[2];s=sys.argv[3];LO,HI=[int(3600*float(v)) for v in (sys.argv[4:6] or (5,10))]
r=lambda n,**k:pd.read_csv(z.open(n+'.txt'),dtype=str,**k)
c=r('calendar');d=r('calendar_dates');day=pd.Timestamp(s).day_name().lower()
def actifs(s): # services du jour s (aaaammjj)
    x=d[d.date==s];return(set(c[(c.start_date<=s)&(c.end_date>=s)&(c[day]=='1')].service_id)|set(x[x.exception_type=='1'].service_id))-set(x[x.exception_type=='2'].service_id)
t=r('trips',usecols=['trip_id','service_id','route_id']);R=r('routes').set_index('route_id');FER=R.index[R.route_type!='3'];C0=t[t.route_id.isin(FER)];t=t[t.service_id.isin(actifs(s))];REPRISES={}
# Une ligne publie parfois ses horaires pour quelques jours seulement (T12 et T13 fin 2026). Métro, train ou tram absent ce jour-là : ses courses du même jour de la semaine le plus proche.
jour=pd.Timestamp(s);proches=sorted((e for e in pd.date_range(c.start_date.min(),c.end_date.max()) if e.dayofweek==jour.dayofweek and e!=jour),key=lambda e:abs(e-jour))
for l in FER.difference(t.route_id):
    for e in proches:
        u=C0[(C0.route_id==l)&C0.service_id.isin(actifs(f'{e:%Y%m%d}'))]
        if len(u):t=pd.concat([t,u]);REPRISES[l]=f'{e:%Y%m%d}';break
t=t.set_index('trip_id')
P=[];st=dict(lignes=0,jour=0,sans_heure=0,tad=0)
sec=lambda q:(lambda e:pd.to_numeric(e[0])*3600+pd.to_numeric(e[1])*60+pd.to_numeric(e[2]))(q.str.split(':',expand=True))
for q in pd.read_csv(z.open('stop_times.txt'),dtype=str,chunksize=1000000,usecols=['trip_id','arrival_time','departure_time','stop_id','stop_sequence','start_pickup_drop_off_window','pickup_type','drop_off_type']):
    st['lignes']+=len(q);q=q[q.trip_id.isin(t.index)];st['jour']+=len(q)
    w=q.start_pickup_drop_off_window.notna();st['tad']+=int(w.sum());q=q[~w]
    n=q.arrival_time.isna()|q.departure_time.isna();st['sans_heure']+=int(n.sum());q=q[~n]
    if not len(q):continue
    q=q.assign(a=sec(q.arrival_time),d=sec(q.departure_time),seq=q.stop_sequence.astype(int))
    q=q[(q.d>=LO)&(q.a<=HI)]
    P.append(q[['trip_id','stop_id','seq','a','d','pickup_type','drop_off_type']])
q=pd.concat(P).sort_values(['trip_id','seq'],kind='stable');print(st,'fenetre',len(q),f'{time.time()-T0:.0f}s')
print('secondes non nulles',float((q.a%60!=0).mean()),'pickup/dropoff',q.pickup_type.value_counts().to_dict(),q.drop_off_type.value_counts().to_dict())
q,ORIGINE,MARCHES=scinder(q,q.trip_id.map(t.route_id).map(R.route_short_name))
S=r('stops').set_index('stop_id');S=pd.concat([S,S.loc[list(ORIGINE.values())].set_axis(list(ORIGINE),axis=0)]).rename_axis('stop_id');used=[i for i in q.stop_id.unique() if i in S.index];q=q[q.stop_id.isin(used)]
# tri spatial des arrets pour la compression
S=S.loc[used];S=S.assign(la=S.stop_lat.astype(float),lo=S.stop_lon.astype(float));S=S.iloc[np.lexsort((S.lo,(S.la*50).astype(int)))]
ix={i:k for k,i in enumerate(S.index)};q=q.assign(si=q.stop_id.map(ix),route=q.trip_id.map(t.route_id))
G={};mono=0
for tid,g in q.groupby('trip_id',sort=False):
    if len(g)<2:continue
    A=g.a.to_numpy();D=g.d.to_numpy()
    if (np.diff(np.stack([A,D],1).ravel())<0).any():mono+=1;continue
    # interdictions de montee/descente dans la cle : bit0 montee, bit1 descente
    fl=(g.pickup_type.to_numpy()!='1')*1+(g.drop_off_type.to_numpy()!='1')*2
    G.setdefault((g.route.iloc[0],tuple(g.si),tuple(fl)),[]).append((A,D))
pats=[];
for (ro,ss,fl),L in G.items():
    L.sort(key=lambda e:(e[1][0],e[0][-1]));ch=[]
    for A,D in L: # decoupe FIFO
        for k in ch:
            if (k[-1][0]<=A).all() and (k[-1][1]<=D).all():k.append((A,D));break
        else:ch.append([(A,D)])
    pats+=[(ro,ss,fl,k) for k in ch]
rid=sorted({p[0] for p in pats});ri={k:i for i,k in enumerate(rid)}
pats.sort(key=lambda p:(ri[p[0]],p[1]))
prof={};plist=[];Pr=[];Pn=[];Pt=[];Ps=[];Pf=[];ts=[];tp=[]
for ro,ss,fl,k in pats:
    Pr.append(ri[ro]);Pn.append(len(ss));Pt.append(len(k));Ps+=ss;Pf+=fl;last=0
    for A,D in k:
        key=np.stack([A[1:]-D[:-1],D[1:]-A[1:]],1).astype(np.int32).tobytes()
        if key not in prof:prof[key]=len(plist);plist.append(np.frombuffer(key,np.int32))
        ts.append(int(D[0]));tp.append(prof[key])
nev=sum(a*b for a,b in zip(Pn,Pt))
pv=np.concatenate(plist);assert pv.max()<65536
secs=[('la',np.round(S.la.to_numpy()*1e5).astype(np.int32)),('lo',np.round(S.lo.to_numpy()*1e5).astype(np.int32)),('pr',np.array(Pr,np.uint16)),('pn',np.array(Pn,np.uint8 if max(Pn)<256 else np.uint16)),('pt',np.array(Pt,np.uint16)),('ps',np.array(Ps,np.uint16)),('pf',np.array(Pf,np.uint8)),('ts',np.array(ts,np.int32)),('tp',np.array(tp,np.int32)),('ql',np.array([len(p)//2 for p in plist],np.uint16)),('qr',pv[0::2].astype(np.uint16)),('qd',pv[1::2].astype(np.uint16))]
# accès de gare décrits par le GTFS (pathways) : point de rue, secondes pour entrer, secondes pour sortir (vide = sens interdit)
partager=lambda T:T.merge(pd.DataFrame({'from_stop_id':list(ORIGINE.values()),'f':list(ORIGINE)}),'left','from_stop_id').merge(pd.DataFrame({'to_stop_id':list(ORIGINE.values()),'g':list(ORIGINE)}),'left','to_stop_id').pipe(lambda T:T.assign(from_stop_id=T.f.fillna(T.from_stop_id),to_stop_id=T.g.fillna(T.to_stop_id))) # une ligne par arrêt issu de la gare
W=partager(r('pathways'));W=W.assign(t=W.traversal_time.astype(float));A=r('stops').set_index('stop_id');L=[]
for a,b,v,deux in zip(W.from_stop_id,W.to_stop_id,W.t,W.is_bidirectional):
    if a in ix:L.append((ix[a],b,None,v));L+=[(ix[a],b,v,None)]*(deux=='1')
    if b in ix:L.append((ix[b],a,v,None));L+=[(ix[b],a,None,v)]*(deux=='1')
E=pd.DataFrame(L,columns=['arret','rue','entrer','sortir']).groupby(['arret','rue'],as_index=False).min();E=E.assign(lat=E.rue.map(A.stop_lat),lon=E.rue.map(A.stop_lon))
# arrêt posé par le GTFS à 80 m ou plus des quais de ses lignes (RER A et D de la gare de Lyon, sur les voies de surface) : la marche mesurée du quai à chaque accès remplace le temps officiel
X=pd.read_csv(os.path.join(ICI,'..','public','mesures','sorties.csv')).assign(arret=lambda x:'IDFM:monomodalStopPlace:'+x.gare_id.astype(str))
X=q.assign(arret=q.stop_id.map(lambda i:ORIGINE.get(i,i)),ligne=q.route.map(R.route_short_name))[['si','arret','ligne']].drop_duplicates().merge(X,on=['arret','ligne']).groupby(['si','acces_id'],as_index=False)[['marche_s','decalage_m']].mean()
X=X[X.groupby('si').decalage_m.transform('mean')>=80];E=E.merge(X.rename(columns={'si':'arret','acces_id':'rue'}),'left',['arret','rue'])
for c in('entrer','sortir'):E[c]=E.marche_s.round().where(E.marche_s.notna()&E[c].notna(),E[c])
print('arrêts loin de leurs quais',X.si.nunique(),sorted(S.stop_name.iloc[i]+' '+S.index[i][-2:] for i in X.si.unique()),'accès corrigés',int(E.marche_s.notna().sum()),'laissés',int((E.arret.isin(X.si)&E.marche_s.isna()).sum()))
D=os.path.join(ICI,'..','construit',os.environ.get('PERIODE',''));os.makedirs(D,exist_ok=True)
ABSENTES=sorted(FER.difference(rid));json.dump({'ferrees':len(FER),'noms':R.route_short_name[FER].to_dict(),'reprises':REPRISES,'absentes':ABSENTES},open(os.path.join(D,'lignes.json'),'w',encoding='utf8'),ensure_ascii=False)
print('lignes ferrées',len(FER),'; reprises un autre jour',{R.route_short_name[l]+' '+l:e for l,e in REPRISES.items()},'; absentes',[R.route_short_name[l]+' '+l for l in ABSENTES])
E[['arret','lat','lon','entrer','sortir']].to_csv(os.path.join(D,'entrees.csv'),index=False);S.reset_index()[['stop_id']].to_csv(os.path.join(D,'arrets.csv'),index_label='arret');pd.DataFrame([(ix[a],ix[b],v) for a,b,v in MARCHES],columns=['de','vers','secondes']).to_csv(os.path.join(D,'quais.csv'),index=False);print('arrets avec entrees',E.arret.nunique(),'entrees',len(E))
# correspondances officielles (paires au-dela du rayon conservees par le JS)
X=partager(r('transfers'));X=X[X.from_stop_id.isin(ix)&X.to_stop_id.isin(ix)&(X.from_stop_id!=X.to_stop_id)]
xf=X.from_stop_id.map(ix).to_numpy();xt=X.to_stop_id.map(ix).to_numpy();xm=X.min_transfer_time.fillna('0').astype(int).to_numpy();o=np.lexsort((xt,xf))
secs+=[('xf',xf[o].astype(np.uint16)),('xt',xt[o].astype(np.uint16)),('xm',xm[o].astype(np.uint16))]
meta={'date':s,'lo':LO,'hi':HI,'routes':[[R.route_short_name[i],int(R.route_type[i])] for i in rid],'noms':S.stop_name.tolist(),'secs':[[n,v.dtype.name,len(v)] for n,v in secs]}
j=json.dumps(meta,ensure_ascii=False,separators=(',',':')).encode();j+=b' '*(-(len(j)+4)%4)
b=len(j).to_bytes(4,'little')+j
for n,v in secs:
    y=v.tobytes();y+=b'\0'*(-len(y)%4);b+=y;print(f'{n:3} n={len(v):8} brut={len(y)/1e6:6.2f} gz={len(gzip.compress(y,9))/1e6:6.3f} Mo')
open(out,'wb').write(b)
print(f'arrets={len(S)} motifs={len(pats)} courses={len(ts)} profils={len(plist)} evenements={nev} non_monotones={mono} meta_gz={len(gzip.compress(j,9))/1e6:.2f}')
print(f'TOTAL {len(b)/1e6:.2f} Mo  {time.time()-T0:.0f}s')
