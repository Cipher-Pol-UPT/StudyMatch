import collections,os,sys
# python3 adaptive.py results/adaptive.csv [reference budget], against the colony in convergence.csv next to it
conv=collections.defaultdict(dict)
for l in open(os.path.join(os.path.dirname(sys.argv[1]),'convergence.csv')):
    if l.startswith('CONV'):
        st,sep,seed,alg,ev,cost=l[5:].strip().split(',')
        if alg=='bee colony': conv[(int(st),sep,int(ev))][int(seed)]=float(cost)
ref=int(sys.argv[2]) if len(sys.argv)>2 else 1600000
ad=collections.defaultdict(dict)
for l in open(sys.argv[1]):
    if l.startswith('ADAPT'):
        st,sep,seed,var,used,rounds,cost=l[6:].strip().split(',')
        ad[var][(int(st),sep,int(seed))]=(float(cost),int(used))
scen=[(s,p) for s in (40,80,120) for p in ('0.05','0.15')]
print(f'{"variant":<22}'+''.join(f'{f"{s}/{p[2:]}":>22}' for s,p in scen)+'   overall')
for var,res in ad.items():
    line=f'{var:<22}'; tot=0; used_all=[]
    for s,p in scen:
        diffs=[];used=[]
        for seed in range(201,206):
            if (s,p,seed) not in res: continue
            c,u=res[(s,p,seed)]; r=conv[(s,p,ref)][seed]
            diffs.append((c-r)/r*100); used.append(u)
        d=sum(diffs)/len(diffs); tot+=d/len(scen); used_all+=used
        line+=f'  {d:+5.1f}% {sum(used)/len(used)/1e3:5.0f}k/{max(used)/1e3:5.0f}k'
    line+=f'   {tot:+5.2f}% avg {sum(used_all)/len(used_all)/1e3:.0f}k'
    print(line)
