function buildMap(THREE, cfg) {
  const group = new THREE.Group();
  group.name = cfg.name;
  const roadWidth = cfg.roadWidth || 20;
  const roadMat = new THREE.MeshStandardMaterial({color:cfg.road, roughness:0.92});
  const edgeMat = new THREE.MeshStandardMaterial({color:cfg.edge, roughness:0.85});
  const lineMat = new THREE.MeshStandardMaterial({color:cfg.line, emissive:cfg.lineGlow || 0x000000});
  const railMat = new THREE.MeshStandardMaterial({color:cfg.rail, metalness:0.25, roughness:0.65});
  const groundMat = new THREE.MeshStandardMaterial({color:cfg.ground, roughness:1});
  const rockMat = new THREE.MeshStandardMaterial({color:cfg.rock, roughness:1});
  const accentMat = new THREE.MeshStandardMaterial({color:cfg.accent, emissive:cfg.glow || 0x000000, emissiveIntensity:0.65});
  const waterMat = new THREE.MeshStandardMaterial({color:cfg.water || 0x237f9e, metalness:0.25, roughness:0.22});
  const points = cfg.points.map(p=>new THREE.Vector3(p[0],p[1],p[2]));
  const curve = new THREE.CatmullRomCurve3(points,false,"catmullrom",0.22);
  const N=620, verts=[], idx=[], shoulderVerts=[], shoulderIdx=[];
  const sideAt=t=>{
    const tan=curve.getTangentAt(t).normalize();
    let s=new THREE.Vector3().crossVectors(tan,new THREE.Vector3(0,1,0)).normalize();
    if(s.lengthSq()<0.001) s.set(1,0,0);
    return s;
  };
  const pointAt=(t,l=0,h=0)=>curve.getPointAt(Math.max(0,Math.min(1,t))).addScaledVector(sideAt(t),l).add(new THREE.Vector3(0,h,0));
  for(let i=0;i<=N;i++){
    const t=i/N,p=curve.getPointAt(t),s=sideAt(t);
    for(const l of [-roadWidth/2,roadWidth/2]){
      const v=p.clone().addScaledVector(s,l); verts.push(v.x,v.y,v.z);
    }
    for(const l of [-roadWidth/2-2.8,roadWidth/2+2.8]){
      const v=p.clone().addScaledVector(s,l); v.y-=0.18; shoulderVerts.push(v.x,v.y,v.z);
    }
    if(i<N){let a=2*i;idx.push(a,a+2,a+1,a+1,a+2,a+3);shoulderIdx.push(a,a+2,a+1,a+1,a+2,a+3);}
  }
  function mesh(g,m,x=0,y=0,z=0){
    const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;group.add(o);return o;
  }
  const roadG=new THREE.BufferGeometry();roadG.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));roadG.setIndex(idx);roadG.computeVertexNormals();
  const road=mesh(roadG,roadMat);road.name="Driveable race road";road.userData.isDriveableRoad=true;
  const shG=new THREE.BufferGeometry();shG.setAttribute("position",new THREE.Float32BufferAttribute(shoulderVerts,3));shG.setIndex(shoulderIdx);shG.computeVertexNormals();mesh(shG,edgeMat);
  function strip(t0,t1,l,w,mat,h=0.18){
    const v=[], steps=Math.max(2,Math.ceil((t1-t0)*N));
    for(let i=0;i<=steps;i++){const t=t0+(t1-t0)*i/steps;for(const sign of [-1,1]){const p=pointAt(t,l+sign*w/2,h);v.push(p.x,p.y,p.z);}}
    const ids=[];for(let i=0;i<steps;i++){let a=2*i;ids.push(a,a+2,a+1,a+1,a+2,a+3);}
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(v,3));g.setIndex(ids);g.computeVertexNormals();mesh(g,mat);
  }
  strip(0,1,-roadWidth/2+0.75,0.3,lineMat);strip(0,1,roadWidth/2-0.75,0.3,lineMat);
  for(let t=0.012;t<0.99;t+=0.028) strip(t,Math.min(1,t+0.014),0,0.24,lineMat,0.19);
  // Terrain base.
  const base=mesh(new THREE.PlaneGeometry(cfg.groundSize||1000,cfg.groundSize||1000),groundMat,0,cfg.groundY||-9,0);base.rotation.x=-Math.PI/2;
  // Large terrain formations distributed around the full circuit.
  for(let i=0;i<(cfg.formations||34);i++){
    const a=i*2.3999632297, r=cfg.radius||180, x=Math.cos(a)*(r+(i%5)*23), z=Math.sin(a)*(r+(i%7)*19);
    const h=cfg.formHeight*(0.65+(i%6)*0.14), rad=cfg.formRadius*(0.7+(i%4)*0.18);
    const f=mesh(new THREE.ConeGeometry(rad,h,cfg.formSides||7,2),i%3===0?accentMat:rockMat,x,h/2-7,z);
    f.rotation.y=a*0.7; f.rotation.z=Math.sin(a)*0.09;
    if(cfg.snowCaps && i%2===0) mesh(new THREE.ConeGeometry(rad*0.42,h*0.3,7,1),cfg.snowMat||new THREE.MeshStandardMaterial({color:0xf3f7fa}),x,h*0.84-7,z);
  }
  // Roadside guardrails and alternating hazard panels.
  const postG=new THREE.BoxGeometry(0.65,1.45,1.1);
  for(let t=0.008;t<0.995;t+=0.009){
    for(const s of [-1,1]){
      const p=pointAt(t,s*(roadWidth/2+1.65),1.0);
      const post=mesh(postG,(Math.floor(t*1000)%2)?railMat:accentMat,p.x,p.y,p.z);
      post.rotation.y=Math.atan2(curve.getTangentAt(t).x,curve.getTangentAt(t).z);
    }
  }
  // Landmark structures: huge arches over selected sections and elevated ramps.
  for(let j=0;j<(cfg.arches||3);j++){
    const t=0.14+j*0.72/Math.max(1,(cfg.arches||3)-1),p=pointAt(t,0,0),tan=curve.getTangentAt(t);
    const arch=mesh(new THREE.TorusGeometry(roadWidth*0.78,1.15,10,48),accentMat,p.x,p.y+roadWidth*0.75,p.z);
    arch.rotation.y=Math.atan2(tan.x,tan.z);arch.name="Grand race landmark arch";
  }
  // Decorative biome props.
  for(let i=0;i<(cfg.props||150);i++){
    const t=(i*0.61803398875)%1, s=i%2?1:-1, p=pointAt(t,s*(roadWidth/2+10+(i%8)*5),-1);
    if(cfg.propType==="palm"){
      mesh(new THREE.CylinderGeometry(0.45,0.7,6,7),cfg.trunkMat||rockMat,p.x,p.y+3,p.z);
      const crown=mesh(new THREE.ConeGeometry(4.4,2.1,8),accentMat,p.x,p.y+7,p.z);crown.rotation.x=0.3;
      for(let k=0;k<5;k++){const leaf=mesh(new THREE.BoxGeometry(0.35,0.2,5),accentMat,p.x,p.y+7,p.z);leaf.rotation.set(0.25,k*1.256,0.55);}
    } else if(cfg.propType==="crystal"){
      const c=mesh(new THREE.OctahedronGeometry(1.8+(i%4)*0.65),accentMat,p.x,p.y+1.4,p.z);c.rotation.set(i,i*0.7,0.3);
    } else if(cfg.propType==="cactus"){
      mesh(new THREE.CylinderGeometry(0.8,1,4.5,7),accentMat,p.x,p.y+2.2,p.z);
      mesh(new THREE.CylinderGeometry(0.45,0.5,2.4,7),accentMat,p.x+1,p.y+2.3,p.z).rotation.z=-0.8;
    } else {
      mesh(new THREE.CylinderGeometry(0.35,0.5,5,6),cfg.trunkMat||rockMat,p.x,p.y+2.5,p.z);
      for(let k=0;k<3;k++) mesh(new THREE.ConeGeometry(2.6-k*0.45,3.4,7),accentMat,p.x,p.y+4+k*1.4,p.z);
    }
  }
  // Water or lava ribbons, depending on biome.
  if(cfg.waterFeature){
    const w=mesh(new THREE.PlaneGeometry(cfg.waterFeature[0],cfg.waterFeature[1]),waterMat,...cfg.waterFeature.slice(2));
    w.rotation.x=-Math.PI/2;
  }
  // Start/finish strip and five checkpoint gates.
  const start=pointAt(0.012,0,0.24);
  const finish=mesh(new THREE.BoxGeometry(roadWidth,0.16,2.5),new THREE.MeshStandardMaterial({color:0xffffff}),start.x,start.y,start.z);
  finish.name="Start Finish Line";finish.userData.isFinishLine=true;
  const checkpoints=[0.02,0.24,0.49,0.74,0.98];
  checkpoints.forEach((t,i)=>{
    const p=pointAt(t,0,0),tan=curve.getTangentAt(t);
    const gate=mesh(new THREE.TorusGeometry(roadWidth*0.66,0.45,8,36),accentMat,p.x,p.y+roadWidth*0.7,p.z);
    gate.rotation.y=Math.atan2(tan.x,tan.z);gate.name=`Checkpoint ${i+1}`;gate.userData.checkpointIndex=i;
  });
  group.userData.mapName=cfg.name;group.userData.isRacingMap=true;
  return {group,trackCurve:curve,roadWidth,checkpoints,startFinishT:0.012,
    getTrackPoint:t=>curve.getPointAt(Math.max(0,Math.min(1,t))),
    getTrackTangent:t=>curve.getTangentAt(Math.max(0,Math.min(1,t)))};
}

export function createArcticGlacierGauntlet(THREE) {
  return buildMap(THREE, {
  name: "Arctic Glacier Gauntlet",
  road: 0x343c46,
  edge: 0xa5c5d4,
  line: 0x9df4ff,
  lineGlow: 0x174a5a,
  rail: 0xd7e6ee,
  ground: 0xc6dce5,
  rock: 0x718998,
  accent: 0x6eeaff,
  glow: 0xa5c79,
  water: 0x1e9ac4,
  formHeight: 115,
  formRadius: 51,
  radius: 245,
  groundSize: 1450,
  formations: 40,
  props: 170,
  propType: "crystal",
  arches: 4,
  snowCaps: true,
  waterFeature: [300,55,0,-6,235],
  points: [[-210,5,250],[-120,10,170],[-10,15,145],[105,21,180],[195,28,270],[145,35,370],[35,42,405],[-85,49,350],[-180,57,250],[-145,65,135],[-40,73,85],[85,81,115],[175,89,35],[155,97,-75],[55,105,-155],[-65,113,-130],[-170,121,-35],[-195,130,85],[-125,139,195],[-15,148,225],[100,157,175],[160,166,75],[95,175,-25],[-20,184,-55],[-125,193,10]]
});
}
