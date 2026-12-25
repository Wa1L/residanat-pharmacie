"""content/*.txt + images -> data.json.   usage: python tools/build.py [--strict]
Format d'un fichier de cours :
  ? question {image}      + proposition juste      - proposition fausse :: pourquoi
  ! explication #page     @ recto {f:image recto} {b:image verso}      = verso"""
import re,json,random,hashlib,sys,pathlib
R=pathlib.Path(__file__).resolve().parent.parent; OUT=R if (R/"index.html").exists() else R/"site"
CONTENT=R/"content"; GROUPS=json.loads((CONTENT/"courses.json").read_text("utf8")); CRED=json.loads((CONTENT/"images.json").read_text("utf8"))
have={p.stem:p.name for p in (OUT/"img").glob("*.*")}; missing=set(); used=set(); err=[]
cap=lambda t:t[:1].upper()+t[1:]
hid=lambda c,t:c+"-"+hashlib.sha1(t.encode()).hexdigest()[:8]
def img(k):
    if not k: return None
    if k not in have: missing.add(k); return None
    used.add(k); return k
def take(s,pat):
    m=re.search(pat,s); return (re.sub(r"\s+"," ",s[:m.start()]+" "+s[m.end():]).strip(),m.group(1)) if m else (s.strip(),None)
def parse(cid):
    Q=[];K=[];cur=None
    for ln in (CONTENT/f"{cid}.txt").read_text("utf8").splitlines():
        if not ln.strip(): continue
        t,s=ln[0],ln[1:].strip()
        if t=="?" and ln[1]==" ":
            s,k=take(s,r"\{([a-z_]+)\}"); cur=dict(id=hid(cid,s),q=s,img=img(k),p=[]); Q.append(cur)
        elif t in "+-" and cur and "p" in cur:
            a,_,w=s.partition(" :: "); cur["p"].append([a.strip(),int(t=="+"),cap(w.strip())])
        elif t=="!":
            m=re.search(r"\s*#(\d+)\s*$",s); cur["e"]=s[:m.start()] if m else s; cur["pg"]=int(m.group(1)) if m else 0
        elif t=="@":
            s,b=take(s,r"\{b:([a-z_]+)\}"); s,f=take(s,r"\{f:([a-z_]+)\}")
            if f and f not in have: missing.add("f:"+f)
            cur=dict(id=hid(cid,s+(f or "")),f=s,b="",fi=img(f),bi=img(b)); K.append(cur)
        elif t=="=": cur["b"]=s
        elif cur is not None and "b" in cur: cur["b"]+="\n"+ln.strip()
        else: err.append(f"{cid}: ligne inconnue {ln[:60]}")
    if len(Q)!=20: err.append(f"{cid}: {len(Q)} QCM")
    for q in Q:
        n=sum(p[1] for p in q["p"])
        if len(q["p"])!=5 or not n: err.append(f"{cid}: {len(q['p'])} prop., {n} juste(s): {q['q'][:50]}")
        if not q.get("e"): err.append(f"{cid}: sans explication: {q['q'][:50]}")
        for p in q["p"]:
            if not p[1] and not p[2]: err.append(f"{cid}: faux sans raison: {p[0][:50]}")
        random.Random(q["id"]).shuffle(q["p"])
    for k in K:
        if not k["b"]: err.append(f"{cid}: carte vide {k['f'][:50]}")
    ids=[x["id"] for x in Q+K]
    if len(set(ids))!=len(ids): err.append(f"{cid}: identifiants en double")
    return Q,K
for part in GROUPS:
    for g in part["groups"]:
        for c in g["courses"]: c["qcm"],c["cards"]=parse(c["id"]); img(c["thumb"])
D=dict(parts=GROUPS,img={k:dict(src="img/"+have[k],**CRED.get(k,{})) for k in sorted(used)})
(OUT/"data.json").write_text(json.dumps(D,ensure_ascii=False,separators=(",",":")),"utf8")
A=[c for p in GROUPS for g in p["groups"] for c in g["courses"]]
print(len(A),"cours",sum(len(c["qcm"]) for c in A),"QCM",sum(len(c["cards"]) for c in A),"cartes",len(used),"images")
one=[sum(p[1] for p in q["p"]) for c in A for q in c["qcm"]]; print("QCM par nb de réponses justes",{n:one.count(n) for n in range(1,6)})
pos=[i for c in A for q in c["qcm"] for i,p in enumerate(q["p"]) if p[1]]; print("justes par position",[pos.count(i) for i in range(5)])
print("images manquantes:",sorted(missing)); print("images inutilisées:",sorted(set(have)-used)); print("ERREURS:",*err,sep="\n ")
if "--strict" in sys.argv and (err or missing): sys.exit(1)
