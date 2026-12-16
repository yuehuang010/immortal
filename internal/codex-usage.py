"""Where Codex tokens went, per job and kind of work, from its own logs.
python3 internal/codex-usage.py [YYYY-MM-DD] [project folder name]   (defaults: today, immortal)
The step kinds are guesses from the commands run. The shared percentage belongs to the whole account, not one project."""
import sys
import json,glob,os,collections as C,datetime as d
lt=lambda x:d.datetime.fromisoformat(x.replace('Z','+00:00')).astimezone().strftime('%H:%M')
allpct=[]
def kind(s,names):
    if 'image_gen' in s or 'imagegen' in s and 'SKILL' not in s: return 'paint'
    if 'view_image' in s or 'ImageView' in s: return 'look at images'
    if 'shots/request' in s or 'shots/ready' in s: return 'wait/capture'
    if 'apply_patch' in s or 'writeFileSync' in s or "cat >" in s or 'cat>' in s: return 'write code'
    if 'sharp' in s: return 'process art'
    if 'tsc' in s or 'vite build' in s or 'npm run' in s: return 'check'
    if names=={'wait'}: return 'waiting'
    if s: return 'read/search'
    return 'report/think'
day=(sys.argv[1] if len(sys.argv)>1 else d.date.today().isoformat()).replace('-','/'); project=sys.argv[2] if len(sys.argv)>2 else 'immortal'
for f in sorted(glob.glob(os.path.expanduser(f'~/.codex/sessions/{day}/*.jsonl'))):
    rows=[json.loads(l) for l in open(f)]; cwd=rows[0]['payload'].get('cwd','').replace(os.path.expanduser('~/source/'),'')
    turns=C.OrderedDict(); cur=None; s='';names=set()
    for r in rows:
        p=r.get('payload') or {}; t=p.get('type')
        if t=='task_started': cur=turns.setdefault(p['turn_id'],dict(st=r['timestamp'],u=C.Counter(),n=0,act=C.defaultdict(C.Counter),items=C.Counter(),ext=C.Counter(),mx=0,pct=[],wk=[],msg='',model='',tl=[])); s='';names=set()
        if cur is None: continue
        cur['en']=r['timestamp']
        if t=='item_completed':
            it=p['item']; cur['items'][it['type']]+=1
            if it['type']=='UserMessage' and not cur['msg']: cur['msg']=it['content'][0].get('text','')[:60].replace('\n',' ')
            if it['type'] in('Extension','McpToolCall'): cur['ext'][json.dumps({k:v for k,v in it.items() if k in('name','tool','server','extension','kind','namespace')})[:120]]+=1
        if t in('custom_tool_call','function_call'): s+=str(p.get('input') or p.get('arguments')); names.add(p['name'])
        if r['type']=='token_usage_record':
            u=p['usage']; cur['n']+=1; cur['model']=p['model']; cur['mx']=max(cur['mx'],u['input_tokens'])
            k=kind(s,names); a=cur['act'][k]
            for q in('input_tokens','cached_input_tokens','output_tokens','reasoning_output_tokens'): cur['u'][q]+=u[q]; a[q]+=u[q]
            a['n']+=1; s='';names=set()
        if t=='token_count' and (p.get('rate_limits')or{}).get('primary'):
            cur['pct'].append(p['rate_limits']['primary']['used_percent']); cur['wk'].append(p['rate_limits']['secondary']['used_percent']); allpct.append((r['timestamp'],cwd,cur['pct'][-1],cur['wk'][-1]))
    for c in turns.values():
        u=c['u']; print(f"\n{lt(c['st'])}-{lt(c['en'])} [{cwd}] {c['model']} {c['msg']!r}\n  steps {c['n']} total {u['input_tokens']+u['output_tokens']:,} in {u['input_tokens']:,} cached {u['cached_input_tokens']:,} fresh {u['input_tokens']-u['cached_input_tokens']:,} out {u['output_tokens']:,} (reason {u['reasoning_output_tokens']:,}) biggest ctx {c['mx']:,} pct {c['pct'][:1]}->{c['pct'][-1:]} wk {c['wk'][:1]}->{c['wk'][-1:]}")
        print('  items',dict(c['items']),dict(c['ext']))
        if cwd==project:
            for k,a in sorted(c['act'].items(),key=lambda x:-(x[1]['input_tokens']-x[1]['cached_input_tokens']+x[1]['output_tokens'])): print(f"   {k:16} steps {a['n']:3} fresh {a['input_tokens']-a['cached_input_tokens']:>8,} out {a['output_tokens']:>7,} cached {a['cached_input_tokens']:>10,}")
allpct.sort(); last=None
print('\n5h% timeline')
by=C.Counter(); lw=None; wkby=C.Counter(); line=[]
for t,c,q,w in allpct:
    if last is not None and q>last: by[c]+=q-last; line.append(f"{lt(t)} {c[:8]} {q:.0f}")
    if lw is not None and w>lw: wkby[c]+=w-lw
    last=q if last is None else max(last,q); lw=w if lw is None else max(lw,w)
print(' | '.join(line))
if allpct: print('first',allpct[0],'5h rise seen by',dict(by),'week',dict(wkby))
