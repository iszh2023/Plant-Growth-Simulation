// The lower nursery and the rear stair share world coordinates with the surface map.
class BackupGreenhouse {
    static rearOpening=5.4;
    static topX=-7.72;
    static bottomX=-18.05;
    static topZ=-32.5;
    static landingZ=-33.43;
    static bottomZ=-65.5;

    static centerAt(z) {
        return THREE.MathUtils.lerp(this.topX,this.bottomX,(this.topZ-z)/(this.topZ-this.bottomZ));
    }

    elevationAt(z) {
        const {landingZ,bottomZ}=BackupGreenhouse;
        return this.floor*THREE.MathUtils.clamp((landingZ-z)/(landingZ-bottomZ),0,1);
    }

    constructor(market) {
        this.market=market;this.floor=market.root.position.y;
        const {x,z,width,depth}=NurseryLayout.overflow;
        Object.assign(this,{x,z,width,depth,front:z+depth/2});
        this.center=new THREE.Vector3(this.x,this.floor,this.z);
        this.stairs=new THREE.Group();this.stairs.name='Staircase from main greenhouse';market.scene.add(this.stairs);
        this.room=new THREE.Group();this.room.name='Underground backup greenhouse';market.root.add(this.room);
        this.arrival=new THREE.Vector3(BackupGreenhouse.bottomX,this.floor+2,-69.3);
        this.materials={
            frame:new THREE.MeshStandardMaterial({color:0x33564e,roughness:.53,metalness:.44}),
            glass:new THREE.MeshStandardMaterial({color:0x8ac4a9,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide}),
            stone:new THREE.MeshStandardMaterial({color:0xb1b4a6,roughness:.92}),
            tread:new THREE.MeshStandardMaterial({color:0x919990,roughness:.89}),
            light:new THREE.MeshStandardMaterial({color:0xfff6da,emissive:0xfff1c0,emissiveIntensity:1.1,roughness:.45}),
            edge:new THREE.MeshStandardMaterial({color:0xdac279,roughness:.74}),
            wood:market.botanicals.materials.wood
        };
        this.materials.glass.userData.breakableGlass=true;
        this.makeStair();this.makeRoom();
    }

    piece(parent,name,x,y,z,w,h,d) {
        const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),this.materials[name]);
        mesh.position.set(x,y,z);parent.add(mesh);return mesh;
    }

    solid(x,y,z,w,h,d,alsoSurface=false) {
        const {market}=this,point=new THREE.Vector3(x,y,z).sub(market.root.position);
        const size=new THREE.Vector3(w,h,d);
        const collider=new THREE.Box3().setFromCenterAndSize(point,size);
        market.colliders.push(collider);
        if(alsoSurface)market.botanicals.collider(x,y,z,w,h,d);
        return collider;
    }

    makeStair() {
        const {topX,bottomX,topZ,bottomZ,rearOpening}=BackupGreenhouse,w=rearOpening;
        const run=Math.hypot(topZ-bottomZ,topX-bottomX),yaw=Math.atan2(topX-bottomX,topZ-bottomZ);
        const center=progress=>{
            const z=THREE.MathUtils.lerp(topZ,bottomZ,progress);
            return new THREE.Vector3(BackupGreenhouse.centerAt(z),this.elevationAt(z),z);
        };
        const sideOffset=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
        const count=98,step=run/count,rise=-this.floor/count;
        const tread=new THREE.InstancedMesh(new THREE.BoxGeometry(w,.17,step+.022),this.materials.tread,count);
        const noses=new THREE.InstancedMesh(new THREE.BoxGeometry(w,.024,.044),this.materials.edge,count);
        const pose=new THREE.Object3D();
        pose.rotation.y=yaw;
        for(let i=0;i<count;i++){
            pose.position.copy(center((i+.5)/count));pose.position.y-=rise/2+.087;
            pose.updateMatrix();tread.setMatrixAt(i,pose.matrix);
            pose.position.y+=.091;pose.position.x+=Math.sin(yaw)*step*.44;pose.position.z+=Math.cos(yaw)*step*.44;
            pose.updateMatrix();noses.setMatrixAt(i,pose.matrix);
        }
        const inclination=Math.atan2(-this.floor,run),length=Math.hypot(run,this.floor);
        const middle=center(.5);
        const lane=this.piece(this.stairs,'tread',middle.x,middle.y-.08,middle.z,3.12,.16,length-.43);
        lane.rotation.set(-inclination,yaw,0,'YXZ');
        for(const side of [-1,1]){
            const edge=middle.clone().addScaledVector(sideOffset,side*1.51);
            this.piece(this.stairs,'edge',edge.x,edge.y+.008,edge.z,.066,.022,length-.49).rotation.copy(lane.rotation);
        }
        for(const side of [-1,1]){
            const edge=t=>center(t).addScaledVector(sideOffset,side*(w/2+.13));
            const mid=edge(.5);
            const wall=this.piece(this.stairs,'stone',mid.x,mid.y-.64,mid.z,.23,2.45,length+.4);
            wall.rotation.set(-inclination,yaw,0,'YXZ');
            const rail=this.piece(this.stairs,'frame',mid.x,mid.y+1.03,mid.z,.10,.085,length+.3);
            rail.rotation.copy(wall.rotation);
            for(let i=0;i<=17;i++){
                const post=edge(i/17);
                this.piece(this.stairs,'frame',post.x,post.y+.59,post.z,.10,1.18,.10);
                if(i%3===1){
                    const lamp=post.clone().addScaledVector(sideOffset,-side*.115);
                    this.piece(this.stairs,'light',lamp.x,lamp.y+.71,lamp.z,.065,.13,.42).rotation.y=yaw;
                }
            }
            for(let i=0;i<50;i++){
                const post=edge((i+.5)/50);
                this.solid(post.x,post.y-.44,post.z,.42,3.24,.7,true);
            }
        }
        const sign=this.market.sign('BACKUP GREENHOUSE • STAIRS',topX-this.market.root.position.x,20.84,topZ+.13,3.75);
        // The entrance sign belongs to the stair so it remains visible aboveground.
        this.stairs.attach(sign);
        this.market.botanicals.batchMeshes(this.stairs);
        this.stairs.add(tread,noses);
    }

    makeRoom() {
        const {market}=this,x=this.x-market.root.position.x,w=this.width,d=this.depth,z=this.z;
        const place=(name,px,y,pz,a,b,c)=>this.piece(this.room,name,x+px,y,pz,a,b,c);
        const panes=[];
        const pane=(px,y,pz,width,height,depth)=>{
            const mesh=place('glass',px,y,pz,width,height,depth);
            mesh.impactCollider=this.solid(this.x+px,this.floor+y,pz,width,height,depth);
            panes.push(mesh);
        };
        place('stone',0,.015,z,w,.07,d);
        const roofHeight=NurseryLayout.overflow.roofHeight;
        place('frame',0,roofHeight,z,w,.16,d);
        this.solid(this.x,this.floor+roofHeight,z,w,.16,d);
        for(const side of [-1,1]){
            place('stone',side*w/2,.60,z,.28,1.20,d);
            pane(side*w/2,3.94,z,.21,5.5,d);
            this.solid(this.x+side*w/2,this.floor+.60,z,.29,1.2,d);
            for(let pos=z-d/2;pos<=z+d/2+.02;pos+=5){
                place('frame',side*w/2,3.7,pos,.23,7.4,.20);
                place('frame',0,7.10,pos,w,.23,.21);
            }
        }
        for(const front of [false,true]){
            const pz=front?z+d/2:z-d/2,door=front?5.5:4.8;
            const opening=(front?BackupGreenhouse.bottomX:0)-this.x;
            for(const side of [-1,1]){
                const inner=opening+side*door/2,outer=side*w/2,width=Math.abs(outer-inner),px=(outer+inner)/2;
                place('stone',px,.59,pz,width,1.18,.25);
                pane(px,3.95,pz,width,5.56,.19);
                this.solid(this.x+px,this.floor+.59,pz,width,1.18,.25);
                place('frame',inner,3.82,pz,.2,7.62,.28);
            }
            place('frame',opening,5.42,pz,door,3.8,.22);
        }
        for(let i=0;i<9;i++){
            const pz=z-d/2+3+i*5.5;
            for(const px of [-13.2,-4.4,4.4,13.2]){
                place('frame',px,6.82,pz,6.3,.16,.36);
                place('light',px,6.70,pz,6.0,.085,.28);
                for(const side of [-1,1])place('frame',px+side*2.45,7.03,pz,.065,.40,.065);
            }
        }
        for(const side of [-1,1])for(let i=0;i<8;i++){
            place('edge',side*16.7,.09,z-20+i*5.8,.14,.025,5.2);
            place('frame',side*18.5,1.52,z-19+i*5.8,.29,.44,.34);
        }
        market.sign('BACKUP GREENHOUSE · GROW LIGHTS ON',BackupGreenhouse.bottomX-market.root.position.x,4.7,this.front-.12,8.5);
        for(const mesh of panes)this.room.remove(mesh);
        market.botanicals.batchMeshes(this.room);
        this.room.add(...panes);
    }

    stairFloor(point,eyeHeight) {
        const {topZ,bottomZ,rearOpening}=BackupGreenhouse;
        if(Math.abs(point.x-BackupGreenhouse.centerAt(point.z))>rearOpening/2+.13||point.z>topZ+.24||point.z<bottomZ-.24)return null;
        const floor=this.elevationAt(point.z);
        return point.y-eyeHeight>=floor-1.18&&point.y-eyeHeight<=floor+3.3?floor:null;
    }

    inside(point) {
        return point.y<this.floor+7.5&&point.y>this.floor-.45&&
            Math.abs(point.x)<this.width/2+.1&&Math.abs(point.z-this.z)<this.depth/2+.1;
    }
}
