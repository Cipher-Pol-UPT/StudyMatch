import collections,sys
# per size/sep: each variant's average and difference vs the first variant, class by class (classes averaged over runs)
data=collections.defaultdict(lambda: collections.defaultdict(list))
order=[]
for l in open(sys.argv[1]):
    if not l.startswith('ARENA'): continue
    st,sep,seed,run,name,cost=l[6:].strip().split(',')
    if name not in order: order.append(name)
    data[(int(st),sep,name)][int(seed)].append(float(cost))
scen=sorted({(k[0],k[1]) for k in data})
ref=order[0]
tot=collections.defaultdict(list)
print(f'{"":12}'+''.join(f'{n:>24}' for n in order))
for s,p in scen:
    line=f'{s:>4} {p:<7}'
    r={k:sum(v)/len(v) for k,v in data[(s,p,ref)].items()}
    for n in order:
        x={k:sum(v)/len(v) for k,v in data[(s,p,n)].items()}
        d=sum((x[k]-r[k])/r[k] for k in r)/len(r)*100
        better=sum(x[k]<r[k]-1e-9 for k in r); worse=sum(x[k]>r[k]+1e-9 for k in r)
        tot[n].append(d)
        line+=f'  {sum(x.values())/len(x):7.3f} {d:+5.2f}% {better}b{worse}w'
    print(line)
print(f'{"overall":12}'+''.join(f'{sum(v)/len(v):>+23.2f}%' for v in tot.values()))
