"""Compare le port JS aux valeurs de l'implémentation officielle (PyTorch, float64).
usage: python tools/test_fsrs.py chemin/fsrs_v7.py"""
import sys,types,random,json,subprocess,torch,pathlib
torch.set_default_dtype(torch.float64)
class Cfg: s_min=1e-4; device="cpu"; sched_penalties=False
class V6(torch.nn.Module):
    def __init__(s,c): super().__init__(); s.config=c
    def init_d(s,r): return s.w[4]-torch.exp(s.w[5]*(r-1))+1
    def linear_damping(s,dd,d): return dd*(10-d)/9
class Clip:
    def __init__(s,*a): pass
def mod(n,**k):
    m=types.ModuleType(n); m.__dict__.update(k); sys.modules[n]=m
mod("config",Config=Cfg); mod("models"); mod("models.fsrs_v6",FSRS6=V6,FSRS6ParameterClipper=Clip); mod("models.fsrs_v7_interval_penalty",fsrs7_interval_growth_penalty=None)
ns={}; exec(compile(open(sys.argv[1],encoding="utf8").read(),"v7","exec"),ns)
f=ns["FSRS7"](Cfg()); f.w=torch.nn.Parameter(torch.tensor(ns["FSRS7"].init_w))
random.seed(7); seqs=[[[0 if i==0 else 10**random.uniform(-3.5,2.5),random.choice([1,2,3,3,3,4])] for i in range(12)] for _ in range(1500)]
with torch.no_grad():
    o,_=f.forward(torch.tensor(seqs).transpose(0,1)); o=o.transpose(0,1); R=f.forgetting_curve(torch.full(o.shape[:2],3.7),o[...,0],o[...,1],o[...,2])
js="""import {step,recall,interval} from %s;import fs from 'fs';
const q=JSON.parse(fs.readFileSync(0));console.log(JSON.stringify(q.map(s=>{let m=null;return s.map(([t,g])=>{m=step(m,t,g);return [m.s,m.ss,m.d,recall(3.7,m),recall(interval(m,.9),m)]})})))"""%json.dumps((pathlib.Path(__file__).parent.parent/"site/assets/fsrs.js").resolve().as_uri())
r=subprocess.run(["node","--input-type=module","-e",js],input=json.dumps(seqs),capture_output=True,text=True)
if r.returncode: sys.exit(r.stderr)
J=torch.tensor(json.loads(r.stdout))
for i,n in enumerate(["S long","S court","D","R(3.7j)"]):
    ref=o[...,i] if i<3 else R; print(n,"ecart relatif max",float(((J[...,i]-ref)/ref).abs().max()))
print("R a l'intervalle calcule:",float(J[...,4].min()),float(J[...,4].max()))
