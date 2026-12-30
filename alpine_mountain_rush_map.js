/**
 * Apex Rush 3D — Alpine Mountain Rush
 * Procedural Three.js map module.
 *
 * Integration:
 *   import { createAlpineMountainRush } from "./alpine_mountain_rush_map.js";
 *   const map = createAlpineMountainRush(THREE);
 *   scene.add(map.group);
 *
 * Returns:
 *   group       - all map meshes
 *   trackCurve  - CatmullRomCurve3 centerline
 *   trackPoints - centerline control points
 *   roadWidth   - road width in world units
 *   getTrackPoint(t) - point on track, t in [0, 1]
 *
 * This is a procedural starter map made from Three.js geometry/materials.
 * It does not require downloaded 3D assets or image textures.
 */

export function createAlpineMountainRush(THREE) {
  const group = new THREE.Group();
  group.name = "Alpine Mountain Rush";

  const roadWidth = 18;
  const halfRoad = roadWidth / 2;
  const points = [
    [-125, 2, 190], [-85, 3, 155], [-45, 5, 125], [5, 8, 112],
    [55, 12, 125], [95, 17, 155], [112, 22, 205], [90, 27, 250],
    [45, 31, 275], [-5, 34, 265], [-48, 38, 230], [-72, 42, 185],
    [-55, 46, 140], [-10, 50, 115], [40, 54, 92], [78, 58, 55],
    [70, 61, 5], [28, 64, -28], [-25, 68, -22], [-68, 72, 12],
    [-105, 75, 55], [-112, 79, 105], [-85, 83, 145], [-35, 87, 160],
    [15, 91, 145], [55, 95, 105], [62, 99, 55], [30, 103, 15],
    [-15, 107, 0], [-55, 111, 25], [-70, 115, 70]
  ].map(([x,y,z]) => new THREE.Vector3(x,y,z));

  const trackCurve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.18);
  const samples = 420;
  const frames = trackCurve.computeFrenetFrames(samples, false);

  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x30343a, roughness: 0.92, metalness: 0.02
  });
  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0x777b80, roughness: 1
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xffd21f, roughness: 0.75, emissive: 0x241900
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4ed });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd52b25 });
  const barrierMat = new THREE.MeshStandardMaterial({
    color: 0xd9dce0, roughness: 0.7, metalness: 0.18
  });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x626a70, roughness: 1 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xe9f2f6, roughness: 1 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x164b37, roughness: 1 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x60452f });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x168cae, roughness: 0.22, metalness: 0.28,
    transparent: true, opacity: 0.88
  });
  const tunnelMat = new THREE.MeshStandardMaterial({
    color: 0x35383d, roughness: 0.9, side: THREE.DoubleSide
  });

  function addMesh(geometry, material, x=0, y=0, z=0, parent=group) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x,y,z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // Build a smooth road ribbon following the centerline.
  const roadVertices = [];
  const roadIndices = [];
  const shoulderVertices = [];
  for (let i=0; i<=samples; i++) {
    const t = i/samples;
    const p = trackCurve.getPointAt(t);
    const tangent = trackCurve.getTangentAt(t).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0,1,0)).normalize();
    if (side.lengthSq() < 0.001) side.set(1,0,0);
    for (const s of [-halfRoad, halfRoad]) {
      const v = p.clone().addScaledVector(side, s);
      roadVertices.push(v.x, v.y, v.z);
    }
    for (const s of [-halfRoad-2.2, halfRoad+2.2]) {
      const v = p.clone().addScaledVector(side, s);
      v.y -= 0.12;
      shoulderVertices.push(v.x, v.y, v.z);
    }
    if (i<samples) {
      const a=i*2, b=a+1, c=a+2, d=a+3;
      roadIndices.push(a,c,b,b,c,d);
    }
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute("position", new THREE.Float32BufferAttribute(roadVertices,3));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();
  const road = addMesh(roadGeo, asphaltMat);
  road.name = "Driveable asphalt road";
  road.userData.isDriveableRoad = true;

  const shoulderGeo = new THREE.BufferGeometry();
  shoulderGeo.setAttribute("position", new THREE.Float32BufferAttribute(shoulderVertices,3));
  const shoulderIndices=[];
  for(let i=0;i<samples;i++){
    const a=i*2,b=a+1,c=a+2,d=a+3;
    shoulderIndices.push(a,c,b,b,c,d);
  }
  shoulderGeo.setIndex(shoulderIndices);
  shoulderGeo.computeVertexNormals();
  addMesh(shoulderGeo, shoulderMat);

  // Dashed centerline, edge lines, and red-white roadside barrier blocks.
  function placeOnTrack(t, lateral=0, height=0) {
    const p=trackCurve.getPointAt(Math.max(0,Math.min(1,t)));
    const tangent=trackCurve.getTangentAt(Math.max(0,Math.min(1,t))).normalize();
    const side=new THREE.Vector3().crossVectors(tangent,new THREE.Vector3(0,1,0)).normalize();
    if(side.lengthSq()<0.001) side.set(1,0,0);
    return p.addScaledVector(side,lateral).add(new THREE.Vector3(0,height,0));
  }
  function addStrip(t0,t1,lateral,width,material,height=0.13){
    const verts=[];
    for(let i=0;i<=Math.max(2,Math.ceil((t1-t0)*samples));i++){
      const t=t0+(t1-t0)*i/Math.max(2,Math.ceil((t1-t0)*samples));
      for(const sign of [-1,1]){
        const p=placeOnTrack(t,lateral+sign*width/2,height);
        verts.push(p.x,p.y,p.z);
      }
    }
    const idx=[];
    for(let i=0;i<verts.length/6-1;i++){
      const a=i*2; idx.push(a,a+2,a+1,a+1,a+2,a+3);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));
    geo.setIndex(idx); geo.computeVertexNormals();
    addMesh(geo,material);
  }
  addStrip(0,1,-halfRoad+0.65,0.28,yellowMat,0.16);
  addStrip(0,1, halfRoad-0.65,0.28,yellowMat,0.16);
  for(let t=0.015;t<0.99;t+=0.035) addStrip(t,Math.min(t+0.018,1),0,0.22,whiteMat,0.17);

  for(let t=0.012;t<0.985;t+=0.012){
    for(const side of [-1,1]){
      const p=placeOnTrack(t,side*(halfRoad+1.35),1.05);
      const block=addMesh(new THREE.BoxGeometry(2.8,1.25,1.0),
        (Math.floor(t*1000)%2===0)?redMat:barrierMat,p.x,p.y,p.z);
      block.rotation.y=Math.atan2(
        trackCurve.getTangentAt(t).x,trackCurve.getTangentAt(t).z
      );
      block.userData.isBarrier=true;
    }
  }

  // Mountain terrain platforms and distant snowy peaks.
  addMesh(new THREE.PlaneGeometry(900,900), new THREE.MeshStandardMaterial({
    color:0x53684d, roughness:1
  }), 0,-5,40).rotation.x=-Math.PI/2;

  function mountain(x,z,r,h, snow=true){
    const geo=new THREE.ConeGeometry(r,h,7,2);
    const m=addMesh(geo,rockMat,x,h/2-3,z);
    m.rotation.y=(x+z)*0.013;
    if(snow){
      const cap=addMesh(new THREE.ConeGeometry(r*0.42,h*0.34,7,1),snowMat,
        x,h*0.83-3,z);
      cap.rotation.y=m.rotation.y;
    }
  }
  [
    [-230,-70,90,170],[-170,250,105,210],[220,240,115,230],
    [245,-120,95,190],[-250,80,100,205],[160,390,120,245],
    [-330,360,130,260],[330,80,115,220]
  ].forEach(a=>mountain(...a,true));

  // Pine trees placed around the route.
  function tree(x,y,z,scale=1){
    const trunk=addMesh(new THREE.CylinderGeometry(0.35*scale,0.55*scale,3.2*scale,6),
      trunkMat,x,y+1.6*scale,z);
    for(let k=0;k<3;k++){
      const cone=addMesh(new THREE.ConeGeometry((2.0-k*0.38)*scale,3.0*scale,7),
        pineMat,x,y+(3.0+k*1.55)*scale,z);
      cone.rotation.y=(x+z+k)*0.03;
    }
  }
  for(let i=0;i<175;i++){
    const t=(i*0.61803398875)%1;
    const side=(i%2===0?-1:1);
    const lateral=side*(halfRoad+14+(i%6)*5);
    const p=placeOnTrack(t,lateral,-1);
    tree(p.x,p.y,p.z,0.7+(i%5)*0.13);
  }

  // Gorge river and waterfall feature below the bridge.
  const river=addMesh(new THREE.PlaneGeometry(190,28),waterMat,-5,-1.8,255);
  river.rotation.x=-Math.PI/2;
  const waterfall=addMesh(new THREE.PlaneGeometry(12,38),waterMat,122,15,185);
  waterfall.rotation.y=0.35;

  // Bridge deck near the upper section of the track.
  const bridge=addMesh(new THREE.BoxGeometry(72,2.2,24),
    new THREE.MeshStandardMaterial({color:0x747a80,roughness:0.8}),-4,32,267);
  bridge.name="Alpine gorge bridge";
  for(const x of [-35,27]){
    addMesh(new THREE.BoxGeometry(3,34,3),rockMat,x,15,267);
  }

  // Tunnel portal: dark arch-like entrance positioned beside upper road section.
  const tunnelCenter=trackCurve.getPointAt(0.49);
  const tunnelDir=trackCurve.getTangentAt(0.49);
  const tunnel=addMesh(new THREE.CylinderGeometry(12,12,30,24,1,true),
    tunnelMat,tunnelCenter.x,tunnelCenter.y+5,tunnelCenter.z);
  tunnel.rotation.z=Math.PI/2;
  tunnel.rotation.y=Math.atan2(tunnelDir.x,tunnelDir.z);
  tunnel.scale.set(1,1.35,1);
  tunnel.name="Mountain tunnel portal";
  for(let i=0;i<8;i++){
    const light=addMesh(new THREE.SphereGeometry(0.45,8,6),
      new THREE.MeshStandardMaterial({color:0xffc66b,emissive:0xff8a22,emissiveIntensity:1.4}),
      tunnelCenter.x+(i-3.5)*3,tunnelCenter.y+10,tunnelCenter.z-10);
  }

  // Checkpoint gates at regular intervals.
  const gateMat=new THREE.MeshStandardMaterial({
    color:0xffc928,emissive:0x4b2600,roughness:0.45
  });
  const checkpointTs=[0.02,0.25,0.5,0.75,0.98];
  checkpointTs.forEach((t,index)=>{
    const p=placeOnTrack(t,0,0);
    const tangent=trackCurve.getTangentAt(t);
    const gate=addMesh(new THREE.TorusGeometry(11.5,0.38,8,32),gateMat,
      p.x,p.y+11.5,p.z);
    gate.rotation.y=Math.atan2(tangent.x,tangent.z);
    gate.name=`Checkpoint ${index+1}`;
    gate.userData.checkpointIndex=index;
  });

  // Start / finish stripe across the road.
  const startT=0.015;
  const startP=placeOnTrack(startT,0,0.22);
  const startLine=addMesh(new THREE.BoxGeometry(roadWidth,0.12,2.2),
    whiteMat,startP.x,startP.y,startP.z);
  startLine.name="Start Finish Line";

  // Direction boards at several sharp turns.
  for(const t of [0.19,0.34,0.58,0.78,0.9]){
    const p=placeOnTrack(t,halfRoad+3,3);
    const board=addMesh(new THREE.BoxGeometry(4.2,2.7,0.35),yellowMat,p.x,p.y,p.z);
    board.rotation.y=Math.atan2(trackCurve.getTangentAt(t).x,trackCurve.getTangentAt(t).z);
    board.name="Sharp turn warning sign";
  }

  // Ambient decorative rocks along the route.
  for(let i=0;i<95;i++){
    const t=(i*0.38196601125)%1;
    const side=i%2?1:-1;
    const p=placeOnTrack(t,side*(halfRoad+8+(i%4)*2),-0.4);
    const rock=addMesh(new THREE.DodecahedronGeometry(1.2+(i%4)*0.45,0),
      rockMat,p.x,p.y,p.z);
    rock.scale.y=0.65;
    rock.rotation.set(i*0.2,i*0.7,i*0.11);
  }

  group.userData.mapName="Alpine Mountain Rush";
  group.userData.isRacingMap=true;

  return {
    group,
    trackCurve,
    trackPoints: points,
    roadWidth,
    getTrackPoint: (t)=>trackCurve.getPointAt(Math.max(0,Math.min(1,t))),
    getTrackTangent: (t)=>trackCurve.getTangentAt(Math.max(0,Math.min(1,t))),
    checkpoints: checkpointTs,
    startFinishT: startT
  };
}
