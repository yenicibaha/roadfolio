import json,struct,sys,numpy as np
b=open(sys.argv[1],"rb").read(); n=struct.unpack("<I",b[12:16])[0]; j=json.loads(b[20:20+n]); d=b[28+n:]
T={5126:np.float32,5123:np.uint16,5125:np.uint32}; C={"SCALAR":1,"VEC2":2,"VEC3":3}
def get(i):
    a=j["accessors"][i]; v=j["bufferViews"][a["bufferView"]]; o=v.get("byteOffset",0)+a.get("byteOffset",0); return np.frombuffer(d,T[a["componentType"]],a["count"]*C[a["type"]],o).reshape(a["count"],-1)
out=bytearray(); V=[]; A=[]
def put(x,t,ct,norm=False,mm=False,stride=None,target=34962):
    while len(out)%4: out.append(0)
    raw=x.tobytes(); V.append({"buffer":0,"byteOffset":len(out),"byteLength":len(raw),"target":target,**({"byteStride":stride} if stride else {})}); out.extend(raw)
    k={"SCALAR":1,"VEC2":2,"VEC3":3}[t]; a={"bufferView":len(V)-1,"componentType":ct,"count":len(x),"type":t}
    if norm: a["normalized"]=True
    if mm: a["min"]=[int(q) for q in x[:,:k].min(0)]; a["max"]=[int(q) for q in x[:,:k].max(0)]
    A.append(a); return len(A)-1
for node in j["nodes"]:
    if "mesh" not in node: continue
    m=j["meshes"][node["mesh"]]; P=[get(p["attributes"]["POSITION"]) for p in m["primitives"]]; lo=np.min([p.min(0) for p in P],0); hi=np.max([p.max(0) for p in P],0); c=(lo+hi)/2; h=float((hi-lo).max()/2)
    assert not any(k in node for k in ("translation","rotation","scale")),node
    node["translation"]=[float(x) for x in c]; node["scale"]=[h]*3
    for p,pos in zip(m["primitives"],P):
        name=j["materials"][p["material"]]["name"]; nor=get(p["attributes"]["NORMAL"]); uv=get(p["attributes"]["TEXCOORD_0"]) if "TEXCOORD_0" in p["attributes"] and name=="trim" else None; idx=get(p["indices"])[:,0].astype(np.int64)
        q=np.zeros((len(pos),4),np.int16); q[:,:3]=np.round((pos-c)/h*32767); k=np.zeros((len(pos),4),np.int8); k[:,:3]=np.round(nor*127); u=np.round(np.clip(uv if uv is not None else np.zeros((len(pos),2)),0,1)*65535).astype(np.uint16)
        _,first,inv=np.unique(np.hstack([q,k.astype(np.int16),u.astype(np.int32)]),axis=0,return_index=True,return_inverse=True); idx=inv.reshape(-1)[idx]; tri=idx.reshape(-1,3); tri=tri[(tri[:,0]!=tri[:,1])&(tri[:,1]!=tri[:,2])&(tri[:,0]!=tri[:,2])]; idx=tri.reshape(-1)
        at={"POSITION":put(q[first],"VEC3",5122,True,True,8),"NORMAL":put(k[first],"VEC3",5120,True,False,4)}
        if uv is not None: at["TEXCOORD_0"]=put(u[first],"VEC2",5123,True)
        small=len(first)<65536; p["attributes"]=at; p["indices"]=put(idx.astype(np.uint16 if small else np.uint32).reshape(-1,1),"SCALAR",5123 if small else 5125,target=34963)
j["materials"]=[{"name":m["name"]} for m in j["materials"]]; j["asset"]={"version":"2.0","generator":"roadfolio","copyright":"Beetle by aleksey.matveenko (sketchfab.com), CC BY 4.0, rebuilt: smoother body, new wheels, lamps, glass and trim"}
j["accessors"]=A; j["bufferViews"]=V
while len(out)%4: out.append(0)
j["buffers"]=[{"byteLength":len(out)}]; j["extensionsUsed"]=j["extensionsRequired"]=["KHR_mesh_quantization"]
t=json.dumps(j,separators=(",",":")).encode(); t+=b" "*(-len(t)%4); open(sys.argv[2],"wb").write(struct.pack("<4sIIII",b"glTF",2,28+len(t)+len(out),len(t),0x4E4F534A)+t+struct.pack("<II",len(out),0x004E4942)+out); print("packed",28+len(t)+len(out))
