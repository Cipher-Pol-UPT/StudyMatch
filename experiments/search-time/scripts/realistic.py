import collections,sys
d=collections.defaultdict(dict)
for l in open(sys.argv[1]):
    if ' REAL ' not in l or 'unmet' in l: continue
    wt,rest=l.split(' REAL ')
    name,seed,ms,cost=rest.strip().rsplit(',',3)
    d[(name,wt)][int(seed)]=(int(ms),float(cost))
names=[]
for (n,w) in d:
    if n not in names: names.append(n)
a,b=sys.argv[2],sys.argv[3]
print(f'{"edition":<24}{"old: time":>11}{"cost":>9}{"new: time":>11}{"cost":>9}{"cost diff":>11}  runs')
for n in names:
    o=d[(n,a)]; w=d[(n,b)]; seeds=[s for s in o if s in w]
    if not seeds: continue
    ot=sum(o[s][0] for s in seeds)/len(seeds); nt=sum(w[s][0] for s in seeds)/len(seeds)
    oc=sum(o[s][1] for s in seeds)/len(seeds); nc=sum(w[s][1] for s in seeds)/len(seeds)
    diff=sum((w[s][1]-o[s][1])/o[s][1] for s in seeds)/len(seeds)*100
    better=sum(w[s][1]<o[s][1]-1e-9 for s in seeds); worse=sum(w[s][1]>o[s][1]+1e-9 for s in seeds)
    print(f'{n:<24}{ot/1000:>9.1f} s{oc:>9.3f}{nt/1000:>9.1f} s{nc:>9.3f}{diff:>+10.2f}%  {better} better, {worse} worse of {len(seeds)}')
