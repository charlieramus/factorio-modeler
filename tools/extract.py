import sys, os, re, json, time
from lupa import lua52
root, mode, out = sys.argv[1:4]
t=time.time()
infos={}
for m in os.listdir(root):
    p=os.path.join(root,m,'info.json')
    if os.path.isfile(p): infos[m]=json.load(open(p,encoding='utf8'))
want={'base':['core','base'],'sa':['core','base','elevated-rails','quality','recycler','space-age']}[mode]
def deps(m):
    return [d.lstrip('+~ ').split()[0] for d in infos.get(m,{}).get('dependencies',[]) if d[0] not in '?!(']
def depth(m): return 0 if m=='core' else 1+max([depth(d) for d in deps(m) if d in want] or [0])
order=sorted(want,key=lambda m:(depth(m),m))
print('order',order)
L=lua52.LuaRuntime(unpack_returned_tuples=True, register_eval=False, register_builtins=False)
missing=[]
def find(name,mod,cur):
    n=name.replace('\\','/')
    if n.endswith('.lua'): n=n[:-4]
    if n.startswith('__'):
        m,rest=n[2:].split('__',1); c=[(m,rest.lstrip('/.'))]
    else:
        c=[(mod,n),('core','lualib/'+n)]
        if cur: c.insert(1,(cur[0],os.path.dirname(cur[1])+'/'+n))
    for m,r in [x for x in c if x[0]]:
        for v in (r, r.replace('.','/')):
            p=os.path.normpath(os.path.join(root,m,v+'.lua'))
            if os.path.abspath(p).startswith(os.path.abspath(root)) and os.path.isfile(p): return m,v,open(p,encoding='utf8').read()
    missing.append(name); return None,None,None
g=L.globals()
g.py_find=lambda n,mod,cm,cf: find(n,mod,(cm,cf) if cm else None)
g.py_log=lambda s: None
g.py_mods=L.table_from({m:infos[m]['version'] if 'version' in infos[m] else '2.1.28' for m in want if m!='core'})
flags=[k for i in infos.values() for k in i if k.endswith('_required')]
g.py_flags=L.table_from({k[:-9]:(mode=='sa') for k in flags})
L.execute(r'''
local find,plog=py_find,py_log; mods=py_mods; feature_flags=py_flags
py_find,py_log,py_mods,py_flags=nil,nil,nil,nil
os,io,debug,package,python=nil,nil,{getinfo=debug.getinfo,traceback=debug.traceback},{loaded={}},nil
log=plog; print=plog; localised_print=plog
function table_size(t) local n=0 for _ in pairs(t) do n=n+1 end return n end
settings={startup={},global={},player={}}
local function auto(path) return setmetatable({},{__index=function(t,k) local v=auto(path.."."..tostring(k)); rawset(t,k,v); return v end}) end
defines=auto("defines")
local d={"north","northnortheast","northeast","eastnortheast","east","eastsoutheast","southeast","southsoutheast","south","southsouthwest","southwest","westsouthwest","west","westnorthwest","northwest","northnorthwest"}
defines.direction={} for i,n in ipairs(d) do defines.direction[n]=i-1 end
defines.constant={default_icon_size=64}
defines.prototypes={entity={},equipment={},item={}}
for _,t in ipairs{"item","ammo","capsule","gun","module","tool","armor","repair-tool","rail-planner","item-with-entity-data","item-with-label","item-with-inventory","item-with-tags","selection-tool","blueprint","blueprint-book","upgrade-item","deconstruction-item","copy-paste-tool","spidertron-remote","space-platform-starter-pack"} do defines.prototypes.item[t]=0 end
-- Factorio's pairs() is insertion ordered; reproduce that for prototype tables via the order seen by data:extend
local rawpairs,seq,count=pairs,setmetatable({},{__mode="k"}),0
function note_order(p) if not seq[p] then count=count+1; seq[p]=count end end
function pairs(t)
  if data and data.raw then local mine=false
    for _,v in rawpairs(data.raw) do if v==t then mine=true break end end
    if mine then local ks={} for k in rawpairs(t) do ks[#ks+1]=k end
      table.sort(ks,function(a,b) local x,y=seq[t[a]] or 1e9,seq[t[b]] or 1e9; if x~=y then return x<y end return a<b end)
      local i=0; return function() i=i+1; local k=ks[i]; if k~=nil then return k,t[k] end end end
  end
  return rawpairs(t)
end
local cur_mod,cm,cf; local loaded={}
function require(name)
  local m,f,src=find(name,cur_mod,cm,cf)
  if not m and name:find("graphics[/.]") then return {width=64,height=64,shift={0,0},scale=0.5,line_length=1,sprite_count=1,frame_count=1,direction_count=1,lines_per_file=1,file_count=1} end
  if not m and name:find("/sound/") then return {type="ambient-sound",name="stub-"..name,track_type="interlude",sound={}} end
  if not m and name:find("menu%-simulations") then menu_simulations=auto("menu"); return menu_simulations end
  if not m then error("module not found: "..name.." from "..tostring(cm).."/"..tostring(cf)) end
  local key=m.."/"..f
  if loaded[key]~=nil then return loaded[key] end
  local fn,e=load(src,"@"..key); if not fn then error(e) end
  local om,of=cm,cf; cm,cf=m,f
  local r=fn(name); cm,cf=om,of
  if r==nil then r=true end
  loaded[key]=r; return r
end
function run_stage(mod,stage)
  cur_mod=mod; cm,cf=nil,nil; loaded={}
  local m,f,src=find("__"..mod.."__/"..stage,mod,nil,nil)
  if m then cm,cf=m,f; local fn,e=load(src,"@"..m.."/"..f); if not fn then error(e) end
    local ok,err=xpcall(fn,debug.traceback); if not ok then error(err,0) end; return true end
end
''')
L.execute('cur=nil; require("__core__/lualib/dataloader"); local ex=data.extend; data.extend=function(a,b) local r=ex(a,b); for _,e in ipairs(b or a) do note_order(e) end return r end')
g=L.globals()
for st in ('data','data-updates','data-final-fixes'):
    for m in order:
        if g.run_stage(m,st): print('ran',m,st)
def conv(v,seen=()):
    if lua52.lua_type(v)=='table':
        if id(v) in seen: return None
        ks=list(v.keys())
        if not ks: return []
        if all(isinstance(k,int) for k in ks) and sorted(ks)==list(range(1,len(ks)+1)): return [conv(v[i]) for i in range(1,len(ks)+1)]
        return {str(k):conv(v[k]) for k in ks}
    return v if isinstance(v,(int,float,str,bool,type(None))) else None
raw=g.data.raw
skip={'autoplace','factoriopedia_simulation','simulation','working_sound','open_sound','close_sound','inventory_move_sound','pick_sound','drop_sound','pictures','graphics_set','graphics_set_flipped'}
types=['recipe','item','fluid','module','tool','ammo','capsule','armor','gun','rail-planner','item-with-entity-data','repair-tool','space-platform-starter-pack','assembling-machine','furnace','rocket-silo','mining-drill','resource','beacon','lab','offshore-pump','boiler','reactor','fusion-reactor','fusion-generator','generator','agricultural-tower','plant','asteroid-collector','asteroid-chunk','transport-belt','inserter','quality','planet','surface','surface-property','technology','recipe-category','tile','module-category','item-subgroup','item-group','selection-tool','spidertron-remote']
def small(p): return {k:conv(p[k]) for k in p.keys() if k not in skip and not str(k).endswith(('sound','animation','picture','sprite','graphics_set'))}
o={}
for ty in types:
    if raw[ty] is not None: o[ty]={n:small(raw[ty][n]) for n in raw[ty].keys()}
# Every building a player can place, for the build view: anything an item places, the rails a rail item lays, and the old rails that blueprints from 1.1 hold
keep=['collision_box','collision_mask','tile_width','tile_height','flags','has_direction','hidden','energy_source','burner','module_slots','allowed_effects','allowed_module_categories','pickup_position','insert_position','speed','max_distance','maximum_wire_distance','supply_area_distance','resource_searching_radius','vector_to_place_result','radius','fluid_boxes_off_when_no_fluid_recipe','fast_replaceable_group','next_upgrade','filter_count','forced_symmetry','rotation_speed','bulk','stack_size_bonus','max_belt_stack_size','drops_full_belt_stacks','researching_speed']
def bare(v): return {k:bare(x) for k,x in v.items() if not re.search('picture|light|smoke|sound|visuali|sprite|pipe_covers',k)} if isinstance(v,dict) else [bare(x) for x in v] if isinstance(v,list) else v
placed={}
for ty in raw.keys():
    for n in raw[ty].keys():
        p=raw[ty][n]
        for e in ([p['place_result']] if p['place_result'] else [])+(conv(p['rails']) if ty=='rail-planner' and p['rails'] else []): placed.setdefault(e,set()).add(n)
for n in ('legacy-straight-rail','legacy-curved-rail'): placed.setdefault(n,set()).add('rail')
o['layout']={}
for ty in raw.keys():
    for n in raw[ty].keys():
        p=raw[ty][n]
        if n in placed and p['collision_box'] is not None: o['layout'][n]={'type':ty,'items':sorted(placed[n]),**{k:bare(conv(p[k])) for k in p.keys() if k in keep or 'fluid_box' in k}}
o['masks']=conv(raw['utility-constants']['default']['default_collision_masks'])
json.dump(o,open(out,'w'),indent=0)
print({k:len(v) for k,v in o.items()}); ng=sorted(set(x for x in missing if not re.search(r"graphics[/.]|menu-simulation|/sound/",x) and not any(x.endswith('/'+s) for s in ('data','data-updates','data-final-fixes')))); print('graphics stubs',sum(bool(re.search(r"graphics[/.]|menu-simulation|/sound/",x)) for x in missing),'other missing',ng)
print('secs',round(time.time()-t,1))
