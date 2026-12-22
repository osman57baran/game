// CarConcept.gltf -> 3 LOD GLB. Parçalar malzemeye göre birleştirilir, tekerlek/direksiyon ayrı kalır.
import {NodeIO,Document,PropertyType} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplify,flatten,join,prune,dedup,quantize,unpartition,clearNodeTransform} from '@gltf-transform/functions';
import {MeshoptSimplifier} from 'meshoptimizer';
await MeshoptSimplifier.ready;
const [,,src,out]=process.argv;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const DROP=/Wiper|Pedal|License|Floormats|Engine$|SteeringEmblem/;
for(const [lod,cfg] of Object.entries({hi:{r:.62,e:.0004},mid:{r:.2,e:.004},low:{r:.045,e:.03}})){
  const d=await io.read(src),root=d.getRoot();
  root.listExtensionsUsed().filter(e=>/variants|transmission|iridescence/.test(e.extensionName)).forEach(e=>e.dispose());
  for(const m of root.listMaterials()){
    if(m.getEmissiveTexture()&&m.getName()!=='Dashboard'){m.setEmissiveTexture(null);m.setEmissiveFactor([0,0,0]);}
    if(/Interior|Panel Sides/.test(m.getName())&&lod!=='hi')m.setNormalTexture(null);
    if(lod==='low'){m.setNormalTexture(null);m.setMetallicRoughnessTexture(null);if(!/Tire/.test(m.getName()))m.setBaseColorTexture(null);}
    if(lod!=='hi'&&/Dash/.test(m.getName()))m.setEmissiveTexture(null);
    if(!m.getName())m.setName('Trim');
  }
  for(const n of root.listNodes()){
    if(DROP.test(n.getName())&&n.getMesh())n.dispose();
    else if(lod==='low'&&/^Interior(Seats|Steer|Door|Dash|Mid|Pillar|Cage|Rear)|Disc|BrakePad|Gasket|Handle|HoodInterior/.test(n.getName())&&n.getMesh()&&!/SeatsFrame1|DashMid/.test(n.getName()))n.setMesh(null);
  }
  // gruplar: her primitive dünya koordinatına (tekerlekte: teker merkezine) çevrilip malzemeye göre toplanır
  const groups={};const mul=(m,v,w)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12]*w,m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13]*w,m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]*w];
  const centers={};
  const visit=(n,grp)=>{
    const nm=n.getName();
    if(/^Wheel(Front|Rear)[LR]$/.test(nm)){grp=nm;centers[grp]=n.getWorldTranslation();}
    if(/^InteriorSteeringCylinder|^InteriorSteeringWheel/.test(nm)){grp='Steering';if(/Cylinder/.test(nm)){centers[grp]=n.getWorldTranslation();}}
    let g2=grp;if(/Caliper|BrakePad/.test(nm)&&grp!=='Body')g2=grp+'_Cal';
    if(g2!==grp)centers[g2]=centers[grp];
    const mesh=n.getMesh();
    if(mesh){const W=n.getWorldMatrix(),c=centers[g2]||[0,0,0],flip=false;
      for(const p of mesh.listPrimitives()){const mat=p.getMaterial(),key=mat.getName();
        const G=(groups[g2]??={}),b=(G[key]??={mat,pos:[],nor:[],uv:[],uv1:[],idx:[]});
        const P=p.getAttribute('POSITION'),N=p.getAttribute('NORMAL'),U=p.getAttribute('TEXCOORD_0'),U1=p.getAttribute('TEXCOORD_1'),I=p.getIndices();
        const base=b.pos.length/3,t=[];
        let ry=0;if(/^WheelFront/.test(g2)){const a=mul(W,[1,0,0],0);ry=Math.atan2(a[2],a[0]);if(Math.abs(ry)>Math.PI/2)ry+=Math.PI;}const cr=Math.cos(ry),sr=Math.sin(ry),rot=([x,y,z])=>[x*cr+z*sr,y,-x*sr+z*cr]; // modelde kırık duran ön tekerleri düzelt
        for(let i=0;i<P.getCount();i++){
          P.getElement(i,t);const q=mul(W,t,1);b.pos.push(...rot([q[0]-c[0],q[1]-c[1],q[2]-c[2]]));
          N.getElement(i,t);const k=mul(W,t,0),l=Math.hypot(...k)||1;b.nor.push(...rot([k[0]/l,k[1]/l,k[2]/l]));
          if(U){U.getElement(i,t);b.uv.push(t[0],t[1]);}else b.uv.push(0,0);
          if(U1){U1.getElement(i,t);b.uv1.push(t[0],t[1]);}else b.uv1.push(0,0);
        }
        for(let i=0;i<I.getCount();i++)b.idx.push(base+I.getScalar(i));
      }}
    n.listChildren().forEach(c=>visit(c,grp));
  };
  root.getDefaultScene()?0:root.setDefaultScene(root.listScenes()[0]);
  root.getDefaultScene().listChildren().forEach(n=>visit(n,'Body'));
  root.listNodes().forEach(n=>n.dispose());root.listMeshes().forEach(m=>m.dispose());
  const buf=root.listBuffers()[0],sc=root.getDefaultScene();
  for(const [g,mats] of Object.entries(groups)){
    const node=d.createNode(g).setTranslation(centers[g]||[0,0,0]),mesh=d.createMesh(g);
    for(const b of Object.values(mats)){
      const A=(t,a)=>d.createAccessor().setType(t).setArray(new Float32Array(a)).setBuffer(buf);
      mesh.addPrimitive(d.createPrimitive().setMaterial(b.mat).setIndices(d.createAccessor().setType('SCALAR').setArray(new Uint32Array(b.idx)).setBuffer(buf))
       .setAttribute('POSITION',A('VEC3',b.pos)).setAttribute('NORMAL',A('VEC3',b.nor)).setAttribute('TEXCOORD_0',A('VEC2',b.uv)).setAttribute('TEXCOORD_1',A('VEC2',b.uv1)));
    }
    node.setMesh(mesh);sc.addChild(node);
  }
  await d.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:cfg.r,error:cfg.e,lockBorder:false}),prune({keepAttributes:true}),dedup(),quantize({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:12}),unpartition());
  await io.write(`${out}/car_${lod}.glb`,d);
  let t=0,dc=0;root.listMeshes().forEach(m=>m.listPrimitives().forEach(p=>{t+=p.getIndices().getCount()/3;dc++}));
  console.log(lod,'tris',t,'draws',dc,Object.fromEntries(Object.entries(centers).map(([k,v])=>[k,v.map(x=>+x.toFixed(3))])));
}
