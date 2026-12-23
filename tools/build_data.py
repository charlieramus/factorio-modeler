"""Turn extract.py's prototype dumps into the compact JSON used by the app.
usage: build.py base.json sa.json <base locale cfg> <version> <out dir>"""
import sys, json, re, os, math
basef, saf, loc, version, out = sys.argv[1:6]
names={}
if os.path.isfile(loc):
    sec=None
    for line in open(loc,encoding='utf8'):
        line=line.strip()
        if line.startswith('['): sec=line[1:-1]
        elif '=' in line and sec in('item-name','fluid-name','entity-name','recipe-name','equipment-name'):
            k,v=line.split('=',1)
            if '__' not in v: names.setdefault(sec,{})[k]=v
def nm(i,*secs):
    for s in secs:
        if i in names.get(s,{}): return names[s][i]
    return i.replace('-',' ').capitalize()
ITEM=['item','module','tool','ammo','capsule','armor','gun','rail-planner','item-with-entity-data','repair-tool','space-platform-starter-pack']
def kw(s):
    m=re.match(r'([\d.]+)([kMGT]?)[WJ]',s); return float(m[1])*{'':.001,'k':1,'M':1e3,'G':1e6,'T':1e9}[m[2]]
def rng(p): return p['amount'] if 'amount' in p else (p['amount_min']+p['amount_max'])/2
def outp(p):
    pr=p.get('independent_probability',p.get('probability',1))
    if 'shared_probability' in p: pr*=p['shared_probability']['max']-p['shared_probability']['min']
    a=rng(p)+p.get('extra_count_fraction',0); ign=p.get('ignored_by_productivity',p.get('ignored_by_stats',0))
    return [p['name'],round(a*pr,9),round(max(0,a-ign)*pr,9)]     # name, expected amount, amount productivity acts on
def conds(p): return [[c['property'],c.get('min'),c.get('max')] for c in p.get('surface_conditions') or []]
def build(d,mode):
    items={}
    for t in ITEM:
        for n,p in d.get(t,{}).items():
            if not p.get('parameter'): items[n]={'n':nm(n,'item-name','entity-name','equipment-name'),**({'sp':p['spoil_ticks']/60} if p.get('spoil_ticks') else {}),**({'h':1} if p.get('hidden') else {})}
    for n,p in d['fluid'].items():
        if not p.get('parameter'): items[n]={'n':nm(n,'fluid-name'),'f':1}
    R=[]
    def add(id,name,cats,t,i,o,kind,prod=0,sc=(),**x): R.append({'id':id,'n':name,'c':cats,'t':t,'i':i,'o':o,'k':kind,**({'p':1} if prod else {}),**({'sc':sc} if sc else {}),**x})
    for n,r in d['recipe'].items():
        if r.get('parameter') or not r.get('results'): continue
        i=[[x['name'],x['amount']] for x in r.get('ingredients') or []]; o=[outp(x) for x in r['results']]
        if any(x[0] not in items for x in i+o): continue
        cats=r.get('categories') or ['crafting']
        kind='recycle' if cats==['recycling'] and n!='scrap-recycling' else 'barrel' if n.endswith('-barrel') and n!='barrel' else 'craft'
        name=(items[i[0][0]]['n']+' recycling') if kind=='recycle' and n.endswith('-recycling') else nm(n,'recipe-name') if n in names.get('recipe-name',{}) else items[n]['n'] if n in items else nm(n)
        add(n,name,cats,r.get('energy_required',0.5),i,o,kind,r.get('allow_productivity'),conds(r))
    for n,r in d['resource'].items():
        m=r['minable']; o=[outp(x) for x in m['results']] if m.get('results') else [[m['result'],m.get('count',1),m.get('count',1)]]
        i=[[m['required_fluid'],m['fluid_amount']/10]] if m.get('required_fluid') else []   # engine: fluid_amount is per 10 mining operations
        add('mine:'+n,'Mine '+items[o[0][0]]['n'].lower() if not items[o[0][0]].get('f') else 'Pump '+items[o[0][0]]['n'].lower(),['mine:'+r.get('category','basic-solid')],m['mining_time'],i,o,'mine',1)
    fl={}
    PL={}
    for n,p in {**d['planet'],**d.get('surface',{})}.items():
        g=p.get('map_gen_settings') or {}; s=g.get('autoplace_settings') or {}
        ents=set((s.get('entity') or {}).get('settings') or {})|set(g.get('autoplace_controls') or {})
        tiles=set((s.get('tile') or {}).get('settings') or {})
        props={k:v.get('default_value') for k,v in d['surface-property'].items()}; props.update(p.get('surface_properties') or {})
        src=['mine:'+e for e in d['resource'] if e in ents]+sorted({'pump:'+d['tile'][t]['fluid'] for t in tiles if d['tile'].get(t,{}).get('fluid')})
        PL[n]={'n':n.replace('-',' ').capitalize(),'props':props,'src':src}
    for f in sorted({t['fluid'] for t in d['tile'].values() if t.get('fluid')}):
        s=d['offshore-pump']['offshore-pump']['pumping_speed']*60; add('pump:'+f,'Pump '+items[f]['n'].lower(),['pump'],1,[],[[f,s,s]],'mine')
    PL['nauvis']['src']+=['gather:wood','gather:raw-fish']
    for w in('wood','raw-fish'): add('gather:'+w,'Gather '+items[w]['n'].lower(),[],0,[],[[w,1,1]],'gather')
    if 'space-platform' in PL:
        for c,p in d['asteroid-chunk'].items():
            if c in items and not p.get('parameter'): add('gather:'+c,'Collect '+items[c]['n'].lower(),[],0,[],[[c,1,1]],'gather'); PL['space-platform']['src'].append('gather:'+c)
    for seed,p in d['item'].items():
        if p.get('plant_result'):
            pl=d['plant'][p['plant_result']]; sc=conds(pl) or [['pressure',2000,2000]]
            add('farm:'+p['plant_result'],'Grow '+nm(p['plant_result'],'entity-name').lower(),['farm'],pl['growth_ticks']/60,[[seed,1]],[outp(x) for x in pl['minable']['results']],'farm',0,sc)
    for t in ITEM:
        for n,p in d.get(t,{}).items():
            if p.get('spoil_result'): add('spoil:'+n,items[n]['n']+' spoiling',[],p['spoil_ticks']/60,[[n,1]],[[p['spoil_result'],1,1]],'spoil')
            if p.get('burnt_result'): add('burn:'+n,'Burn '+items[n]['n'].lower()+' in reactor',['reactor'],kw(p['fuel_value'])/kw(d['reactor']['nuclear-reactor']['consumption']),[[n,1]],[[p['burnt_result'],1,1]],'burn')
            if p.get('rocket_launch_products'): add('launch:'+n,'Launch '+items[n]['n'].lower(),[],0,[[n,1],['rocket-part',d['rocket-silo']['rocket-silo']['rocket_parts_required']]],[outp(x) for x in p['rocket_launch_products']],'launch')
    add('boil:steam','Boil steam',['boil'],1,[['water',60/ (10 if mode in('base','sa') else 1)]],[['steam',60,60]],'boil')
    M={}
    def mach(n,p,cats,speed,e=None,**x):
        es=p.get('energy_source') or {'type':'void'}; rc=p.get('effect_receiver') or {}
        k=kw(e or p.get('energy_usage','0W')); el=es['type']=='electric'
        M[n]={'n':nm(n,'entity-name','item-name'),'s':speed,'c':cats,'m':p.get('module_slots',0),'kw':k,**({'dr':kw(es['drain']) if 'drain' in es else k/30} if el else {}),
          **({'fuel':es.get('fuel_categories') or ['chemical'],'fe':es.get('effectivity',1)} if es['type']=='burner' else {}),
          **({'bp':rc['base_effect']['productivity']} if rc.get('base_effect',{}).get('productivity') else {}),
          **({'nb':1} if rc.get('uses_beacon_effects') is False else {}),**({'ae':p['allowed_effects']} if 'allowed_effects' in p else {}),
          **({'sc':conds(p)} if conds(p) else {}),**({'fr':p['fixed_recipe']} if p.get('fixed_recipe') else {}),**x}
    for t in('assembling-machine','furnace','rocket-silo'):
        for n,p in d[t].items(): mach(n,p,p['crafting_categories'],p['crafting_speed'])
    for n,p in d['mining-drill'].items(): mach(n,p,['mine:'+c for c in p['resource_categories']],p['mining_speed'],mine=1)
    mach('offshore-pump',d['offshore-pump']['offshore-pump'],['pump'],1,'0W')
    M['offshore-pump'].update(kw=0,dr=0); 
    b=d['boiler']['boiler']; mach('boiler',b,['boil'],1,b['energy_consumption'])
    r=d['reactor']['nuclear-reactor']; mach('nuclear-reactor',r,['reactor'],1); M['nuclear-reactor'].pop('fuel',None); M['nuclear-reactor']['kw']=0
    if 'agricultural-tower' in d:
        a=d['agricultural-tower']['agricultural-tower']; mach('agricultural-tower',a,['farm'],(2*a['radius']+1)**2-1)   # plots around the tower
    fuels=[[n,kw(p['fuel_value'])/1e3,p.get('fuel_categories') or ['chemical']] for t in ITEM for n,p in d.get(t,{}).items() if p.get('fuel_value')]
    bc=d['beacon']['beacon']
    res={n:[[e['recipe'],e['change']] for e in t['effects'] if e['type']=='change-recipe-productivity'] for n,t in d['technology'].items() if t.get('effects')}
    return {'items':items,'recipes':R,'machines':M,'planets':PL,'fuels':fuels,
      'modules':{n:{'n':nm(n,'item-name'),'cat':p['category'],'e':p['effect']} for n,p in d['module'].items() if not p.get('parameter')},
      'beacon':{'slots':bc['module_slots'],'eff':bc['distribution_effectivity'],'effq':bc.get('distribution_effectivity_bonus_per_quality_level',0),'profile':bc['profile'][:30],'kw':kw(bc['energy_usage']),'ae':bc['allowed_effects']},
      'belts':sorted([[nm(n,'entity-name'),b['speed']*480] for n,b in d['transport-belt'].items()],key=lambda x:x[1]),
      'quality':sorted([[n.capitalize(),q['level']] for n,q in d['quality'].items() if n!='quality-unknown'],key=lambda x:x[1]),
      'research':{n:v for n,v in res.items() if v}}
# ---- layout: how big each building is and what it reaches. Tiles and 16 directions, 0 north and 4 east, for a building facing north ----
# Which types turn is engine behaviour the prototypes do not state; the rest follows from pipes, a drop point or a shape that is not square
TURNS={'transport-belt','underground-belt','splitter','lane-splitter','loader','linked-belt','inserter','arithmetic-combinator','decider-combinator','selector-combinator','constant-combinator','display-panel','power-switch','train-stop','gate','asteroid-collector','rail-ramp','ammo-turret','electric-turret','artillery-turret'}
MOVES={'car','spider-vehicle','locomotive','cargo-wagon','infinity-cargo-wagon','fluid-wagon','artillery-wagon','construction-robot','logistic-robot'}
FLOW={'input':'in','output':'out','input-output':'both','none':'both'}
num=lambda v:int(v) if v==int(v) else v
def pipe(c):
    at=[[num(x) for x in p] for p in ([c['position']] if 'position' in c else c['positions'])]; x,y=at[0]
    assert len(at)==1 or at==[[x,y],[-y,x],[-x,-y],[y,-x]], c   # four positions are one per facing, and so far always the first one turned
    return {'at':at[0],'d':c['direction'],'f':FLOW[c.get('flow_direction','input-output')],**({'u':c['max_underground_distance']} if c.get('connection_type')=='underground' else {}),
      **({'alt':[*map(num,c['alt_position']),c['alt_direction']]} if 'alt_position' in c else {}),**({'cat':sorted([c['connection_category']] if isinstance(c['connection_category'],str) else c['connection_category'])} if 'connection_category' in c else {})}
def layout(d):
    masks=[]; B={}
    for n,p in sorted(d['layout'].items()):
        t=p['type']; (x1,y1),(x2,y2)=p['collision_box'][:2]; w=p.get('tile_width') or max(1,math.ceil(round(x2-x1,6))); h=p.get('tile_height') or max(1,math.ceil(round(y2-y1,6)))
        mask=sorted((p.get('collision_mask') or d['masks'].get(t) or {'layers':{}}).get('layers') or {}); mask in masks or masks.append(mask)
        pipes=[]
        for k,v in sorted(p.items()):
            if k.endswith(('fluid_box','fluid_boxes')):
                for b in v if isinstance(v,list) else [v]:
                    if b.get('pipe_connections'): pipes.append({**({'k':FLOW[b['production_type']]} if b.get('production_type','none')!='none' else {}),**({'fl':b['filter']} if b.get('filter') else {}),'c':[pipe(c) for c in b['pipe_connections']]})
        fl=p.get('flags') or []; es=p.get('energy_source') or p.get('burner') or {}; e=es.get('type','void')
        turn=0 if t in MOVES else 1 if 'not-rotatable' in fl or t in('pipe','infinity-pipe') else 16 if 'building-direction-16-way' in fl else 8 if 'building-direction-8-way' in fl else 4 if t in TURNS or pipes or w!=h or p.get('has_direction') or p.get('vector_to_place_result') else 1
        items=[] if p['items']==[n] else [n] if n in p['items'] and t!='straight-rail' else p['items'][:1]
        B[n]={'n':nm(n,'entity-name','item-name'),'t':t,'w':w,'h':h,'b':[num(v) for v in (x1,y1,x2,y2)],'c':masks.index(mask),'d':turn,**({'i':items[0]} if items and items[0]!=n else {}),**({'x':1} if p.get('hidden') else {}),
          **({'e':e} if e!='void' else {}),**({'g':1} if e=='electric' and ('output' in es.get('usage_priority','') or es.get('usage_priority')=='solar') else {}),**({'fuel':sorted(es.get('fuel_categories') or ['chemical'])} if e=='burner' else {}),
          **({'m':p['module_slots']} if p.get('module_slots') else {}),**({'ae':sorted(p['allowed_effects'] if isinstance(p['allowed_effects'],list) else [p['allowed_effects']])} if p.get('module_slots') and p.get('allowed_effects') else {}),**({'mc':sorted(p['allowed_module_categories'])} if p.get('allowed_module_categories') else {}),
          **({'pick':[num(v) for v in p['pickup_position']],'drop':[num(v) for v in p['insert_position']]} if t=='inserter' else {}),
          # How fast an inserter turns, whether it has the larger hand, what that adds, and how high it piles things on a belt
          **({'rot':p['rotation_speed'],**({'bulk':1} if p.get('bulk') else {}),**({'hand':p['stack_size_bonus']} if p.get('stack_size_bonus') else {}),**({'pile':1} if p.get('max_belt_stack_size',1)>1 else {})} if t=='inserter' else {}),
          **({'pile':1} if p.get('drops_full_belt_stacks') else {}),**({'look':p['researching_speed']} if t=='lab' else {}),
          **({'s':num(p['speed']*480)} if t in('transport-belt','underground-belt','splitter','lane-splitter','loader','linked-belt') else {}),**({'reach':p['max_distance']} if t=='underground-belt' else {}),
          **({'wire':num(p['maximum_wire_distance'])} if t=='electric-pole' else {}),**({'area':num(p['supply_area_distance'])} if t in('electric-pole','beacon') else {}),
          **({'area':num(p['resource_searching_radius'])} if t=='mining-drill' else {}),**({'area':num(p['radius'])} if t=='agricultural-tower' else {}),
          **({'drop':[num(v) for v in p['vector_to_place_result']]} if any(p.get('vector_to_place_result') or []) else {}),
          **({'pipes':pipes} if pipes else {}),**({'po':1} if p.get('fluid_boxes_off_when_no_fluid_recipe') else {}),
          # What may be put straight over it, and what the upgrade planner makes of it
          **({'over':p['fast_replaceable_group']} if p.get('fast_replaceable_group') else {}),**({'up':p['next_upgrade']} if p.get('next_upgrade') else {}),**({'fn':p['filter_count']} if p.get('filter_count') else {})}
    return {'masks':masks,'buildings':B}
RAW={'base':json.load(open(basef)),'sa':json.load(open(saf))}
D={m:build(RAW[m],m) for m in RAW}
# The dumps list things in a new order every run. A recipe file that says the same is left as it is, so git shows only real changes
def same(v): return {k:same(x) for k,x in sorted(v.items())} if isinstance(v,dict) else [same(x) for x in v] if isinstance(v,list) and any(isinstance(x,(int,float)) for x in v) else sorted((same(x) for x in v),key=lambda x:json.dumps(x)) if isinstance(v,list) else v
for m in D:
    f=os.path.join(out,m+'.json'); new={'version':version,**D[m]}
    if os.path.isfile(f) and same(json.load(open(f,encoding='utf8')))==same(json.loads(json.dumps(new))): print(m,'recipes unchanged, file left alone')
    else: json.dump(new,open(f,'w',encoding='utf8'),separators=(',',':'))
    L=layout(RAW[m]); json.dump({'version':version,**L},open(os.path.join(out,'layout-'+m+'.json'),'w',encoding='utf8',newline='\n'),separators=(',',':')); print(m,'layout',len(L['buildings']),'buildings',len(L['masks']),'masks')
for m in('base','sa'): print(m,{k:len(v) for k,v in D[m].items()},{k:sum(r['k']==k for r in D[m]['recipes']) for k in sorted({r['k'] for r in D[m]['recipes']})})
