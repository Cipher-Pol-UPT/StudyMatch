import csv,collections,sys
rows=[l[5:].strip().split(',') for l in open(sys.argv[1]) if l.startswith('CONV')]
d=collections.defaultdict(dict)
for st,sep,seed,alg,ev,cost in rows:
    d[(int(st),sep,alg)].setdefault(int(ev),{})[int(seed)]=float(cost)
budgets=sorted({int(r[4]) for r in rows})
ref='annealing'
print('scenario       alg         '+'  '.join(f'{b/1e6:>6.1f}M' for b in budgets))
for st in (40,80,120):
  for sep in ('0.05','0.15'):
    best={}
    for alg in ('annealing','bee colony','ants'):
      line=f'{st:>3} {sep}  {alg:<11}'
      for b in budgets:
        c=d[(st,sep,alg)][b]; avg=sum(c.values())/len(c)
        line+=f'  {avg:7.3f}'
      print(line)
    # relative to annealing at same budget, per class average diff
    for alg in ('bee colony','ants'):
      line=f'           vs ann {alg:<6}'
      for b in budgets:
        a=d[(st,sep,'annealing')][b]; x=d[(st,sep,alg)][b]
        diff=sum((x[s]-a[s])/a[s] for s in a)/len(a)*100
        line+=f'  {diff:+6.1f}%'
      print(line)
    print()
