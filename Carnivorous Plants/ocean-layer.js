// A separate, permanently blue swimming layer reached through the lower-map rim.
class OceanLayer {
    constructor(scene,camera,market) {
        this.scene=scene;this.camera=camera;this.market=market;this.active=false;
        this.keys=new Set();this.speed=8;this.buoyancy=0;this.cooldownUntil=0;
        const greenhouse=market.botanicals.greenhouses[0];
        this.referenceGreenhouseArea=(greenhouse?.width||20)*(greenhouse?.depth||15);
        this.topY=-52;this.bottomY=-75;this.radius=Math.sqrt(this.referenceGreenhouseArea*10/Math.PI);
        this.portalRadius=2.3;this.returnKeyHeld=false;this.sharkPush=null;this.sharkNoticeUntil=0;
        this.center=new THREE.Vector3(market.root.position.x,0,market.root.position.z);
        this.tunnelDirection=new THREE.Vector3(Math.SQRT1_2,0,Math.SQRT1_2);
        this.tunnelEntrance=market.root.position.clone().addScaledVector(this.tunnelDirection,market.radius-9);
        this.root=new THREE.Group();this.root.name='Ocean swimming layer';scene.add(this.root);this.root.visible=false;
        this.savedVisibility=new Map();
        this.hud=document.createElement('div');this.hud.className='ocean-controls';this.hud.hidden=true;
        this.hud.setAttribute('role','status');document.getElementById('simulator-display').append(this.hud);
        this.rockMaterial=new THREE.MeshStandardMaterial({color:0x4c626d,roughness:.98,flatShading:true});
        this.buildTunnel();this.buildOcean();this.life=new OceanLife(this);
    }

    stone(parent,position,scale,seed) {
        const mesh=new THREE.Mesh(new THREE.IcosahedronGeometry(1,1),this.rockMaterial);
        mesh.position.copy(position);mesh.scale.copy(scale);mesh.rotation.set(seed*.37,seed*.91,seed*.23);parent.add(mesh);return mesh;
    }

    buildTunnel() {
        const group=new THREE.Group();group.name='Rock-rimmed ocean tunnel';
        group.position.copy(this.tunnelEntrance).sub(this.market.root.position);
        group.rotation.y=Math.atan2(-this.tunnelDirection.x,-this.tunnelDirection.z);this.market.root.add(group);
        this.tunnel=group;
        const black=new THREE.MeshBasicMaterial({color:0x010206,fog:false,side:THREE.DoubleSide});
        // The entrance is a dark, walk-in arch. Nothing solid spans its opening.
        const shape=new THREE.Shape();shape.moveTo(-2,0);shape.lineTo(-2,2.4);
        shape.absarc(0,2.4,2,Math.PI,0,true);shape.lineTo(2,0);shape.closePath();
        const opening=new THREE.Mesh(new THREE.ShapeGeometry(shape),black);opening.position.z=-1.1;group.add(opening);
        for(let row=0;row<4;row++)for(let i=0;i<=14;i++) {
            const angle=i/14*Math.PI;
            this.stone(group,new THREE.Vector3(Math.cos(angle)*2.45,2.35+Math.sin(angle)*2.45,-row*1.65),
                new THREE.Vector3(.64+.09*Math.sin(i*2),.70,.9),i+row*17);
        }
        for(const side of [-1,1])for(let row=0;row<4;row++)for(let y=0;y<3;y++)
            this.stone(group,new THREE.Vector3(side*2.45,.4+y*.85,-row*1.65),new THREE.Vector3(.65,.65,.95),row*5+y);
        const floor=new THREE.Mesh(new THREE.BoxGeometry(4.4,.15,10),this.rockMaterial);floor.position.set(0,.015,-3);group.add(floor);
        const local=group.position;
        const heading=new THREE.Vector3(-this.tunnelDirection.z,0,this.tunnelDirection.x);
        for(const side of [-1,1]) {
            const p=local.clone().addScaledVector(heading,side*2.55);
            this.market.colliders.push(new THREE.Box3(p.clone().add(new THREE.Vector3(-.45,0,-.45)),p.clone().add(new THREE.Vector3(.45,4.5,.45))));
        }
        this.market.sign('OCEAN • WALK INTO THE TUNNEL',local.x,5.9,local.z,8,'#aee9ff','#071c27');
    }

    buildOcean() {
        const roof=new THREE.Mesh(new THREE.CylinderGeometry(this.radius,this.radius,2,72),this.rockMaterial);
        roof.name='Ocean solid rock surface';roof.position.set(this.center.x,this.topY+1,this.center.z);this.root.add(roof);
        // Continuous backing closes every seam; overlapping boulders supply the surface detail.
        this.wall=new THREE.Mesh(new THREE.CylinderGeometry(this.radius+.15,this.radius+.15,this.topY-this.bottomY,128,1,true),
            new THREE.MeshStandardMaterial({color:0x52646a,roughness:1,side:THREE.BackSide}));
        this.wall.name='Continuous sealed circular rock wall';this.wall.position.set(this.center.x,(this.topY+this.bottomY)/2,this.center.z);this.root.add(this.wall);
        const rockGeometry=new THREE.IcosahedronGeometry(1,1),poses=[],pose=new THREE.Object3D();
        let seed=8331;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
        for(let z=-this.radius;z<=this.radius;z+=1.7)for(let x=-this.radius;x<=this.radius;x+=1.7) {
            const r=Math.hypot(x,z);if(r>this.radius+.5||r<this.portalRadius+.6)continue;
            pose.position.set(this.center.x+x+(random()-.5)*.3,this.topY+.05-random()*.15,this.center.z+z+(random()-.5)*.3);
            pose.scale.set(1.35+random()*.4,.5+random()*.3,1.35+random()*.4);pose.rotation.set(0,random()*6.28,0);
            pose.updateMatrix();poses.push(pose.matrix.clone());
        }
        const around=Math.ceil(2*Math.PI*this.radius/1.65),rows=Math.ceil((this.topY-this.bottomY)/1.45);
        for(let row=0;row<=rows;row++)for(let i=0;i<around;i++) {
            const a=(i+(row%2)*.5)/around*Math.PI*2;
            pose.position.set(this.center.x+Math.cos(a)*(this.radius+.2),this.bottomY+row*1.45,this.center.z+Math.sin(a)*(this.radius+.2));
            pose.scale.set(1.2+random()*.25,1.05+random()*.25,1.25+random()*.25);pose.rotation.set(random()*.3,a,random()*.2);
            pose.updateMatrix();poses.push(pose.matrix.clone());
        }
        this.rocks=new THREE.InstancedMesh(rockGeometry,this.rockMaterial,poses.length);this.rocks.name='Densely overlapping roof and wall rocks';
        poses.forEach((matrix,i)=>this.rocks.setMatrixAt(i,matrix));this.root.add(this.rocks);
        const sandCanvas=document.createElement('canvas');sandCanvas.width=sandCanvas.height=256;
        const sand=sandCanvas.getContext('2d');sand.fillStyle='#d5bc83';sand.fillRect(0,0,256,256);
        for(let i=0;i<18000;i++){sand.fillStyle=i%3?'rgba(251,232,179,.25)':'rgba(104,84,48,.2)';sand.fillRect(random()*256,random()*256,1,1);}
        for(let y=0;y<256;y+=17){sand.strokeStyle='rgba(115,89,49,.09)';sand.beginPath();for(let x=0;x<=256;x+=4){const py=y+Math.sin(x*.025+y)*3;if(x)sand.lineTo(x,py);else sand.moveTo(x,py);}sand.stroke();}
        const sandTexture=new THREE.CanvasTexture(sandCanvas);sandTexture.wrapS=sandTexture.wrapT=THREE.RepeatWrapping;sandTexture.repeat.set(15,15);
        this.floor=new THREE.Mesh(new THREE.CircleGeometry(this.radius+.2,128),new THREE.MeshStandardMaterial({color:0xb0a185,map:sandTexture,bumpMap:sandTexture,bumpScale:.025,roughness:1}));
        this.floor.name='Flat tan sand seabed';this.floor.rotation.x=-Math.PI/2;this.floor.position.set(this.center.x,this.bottomY,this.center.z);this.root.add(this.floor);
        const particles=[];for(let i=0;i<400;i++) {
            const a=random()*Math.PI*2,r=Math.sqrt(random())*this.radius;
            particles.push(this.center.x+Math.cos(a)*r,this.bottomY+random()*(this.topY-this.bottomY),this.center.z+Math.sin(a)*r);
        }
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(particles,3));
        this.particles=new THREE.Points(geometry,new THREE.PointsMaterial({color:0x77cfee,size:.055,transparent:true,opacity:.35,depthWrite:false}));this.root.add(this.particles);
        this.returnPoint=new THREE.Vector3(this.center.x,this.topY-1.1,this.center.z);
        this.portal=new THREE.Group();this.portal.name='White roof return portal';this.portal.position.copy(this.returnPoint);this.root.add(this.portal);
        const white=new THREE.MeshBasicMaterial({color:0xffffff,fog:false,side:THREE.DoubleSide});
        this.portalCircle=new THREE.Mesh(new THREE.CircleGeometry(this.portalRadius,80),white);this.portalCircle.rotation.x=Math.PI/2;this.portal.add(this.portalCircle);
        const rim=new THREE.Mesh(new THREE.TorusGeometry(this.portalRadius,.09,10,80),white);rim.rotation.x=Math.PI/2;this.portal.add(rim);
        const haloCanvas=document.createElement('canvas');haloCanvas.width=haloCanvas.height=128;const h=haloCanvas.getContext('2d'),gradient=h.createRadialGradient(64,64,24,64,64,64);
        gradient.addColorStop(0,'rgba(231,248,255,.65)');gradient.addColorStop(1,'rgba(231,248,255,0)');h.fillStyle=gradient;h.fillRect(0,0,128,128);
        const halo=new THREE.Mesh(new THREE.PlaneGeometry(8,8),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(haloCanvas),transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false}));halo.rotation.x=Math.PI/2;halo.position.y=-.02;this.portal.add(halo);
    }

    canEnter(position,below,falling,now=performance.now()) {
        return !this.active&&below&&!falling&&now>=this.cooldownUntil&&
            Math.abs(position.y-this.tunnelEntrance.y-2)<2&&Math.hypot(position.x-this.tunnelEntrance.x,position.z-this.tunnelEntrance.z)<1.8;
    }

    enter(now=performance.now()) {
        if(this.market.hasUnpaidPlant())return false;
        if(this.market.seedSystem?.isComplimentaryHeld())return false;
        this.active=true;this.keys.clear();this.buoyancy=0;this.sharkPush=null;this.sharkNoticeUntil=0;this.root.visible=true;
        this.life.shark.contactCooldown=this.life.time+3;
        this.camera.position.set(this.center.x,this.topY-6,this.center.z+11);
        this.camera.lookAt(this.center.x+4,this.bottomY+7,this.center.z-5);
        this.cooldownUntil=now+1200;this.hud.hidden=false;this.isolate();return true;
    }

    exit(now=performance.now()) {
        if(!this.active)return;
        this.active=false;this.keys.clear();this.buoyancy=0;this.sharkPush=null;this.root.visible=false;this.hud.hidden=true;
        for(const [node,visible] of this.savedVisibility)if(node.parent===this.scene)node.visible=visible;
        this.savedVisibility.clear();
        this.camera.position.copy(this.tunnelEntrance).addScaledVector(this.tunnelDirection,-5);this.camera.position.y=this.market.root.position.y+2;
        this.camera.lookAt(this.tunnelEntrance.clone().addScaledVector(this.tunnelDirection,-20).setY(this.camera.position.y));
        this.cooldownUntil=now+2500;
    }

    interact(now=performance.now()) {
        if(this.active&&now>=this.cooldownUntil&&this.camera.position.distanceTo(this.returnPoint)<4.5){this.exit(now);return true;}
        return false;
    }

    keyDown(event) {
        if(event.code==='Space') {
            event.preventDefault();
            if(!event.repeat){this.returnKeyHeld=true;this.exit();}
            return;
        }
        if(['Space','ControlLeft','ControlRight','KeyC','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code))event.preventDefault();
        this.keys.add(event.code);
    }

    move(dt,locked,roomBoxes=[]) {
        if(!this.active)return;
        this.life.update(dt);
        if(!locked)return;
        if(this.sharkPush) {
            const push=this.sharkPush;push.elapsed=Math.min(push.duration,push.elapsed+dt);
            const t=THREE.MathUtils.smoothstep(push.elapsed,0,push.duration);
            this.camera.position.lerpVectors(push.from,push.to,t);
            this.keys.clear();this.buoyancy=0;
            if(push.elapsed>=push.duration)this.sharkPush=null;
            return;
        }
        OceanLayer.swimStep(this,dt,false,roomBoxes);
        this.camera.position.y=THREE.MathUtils.clamp(this.camera.position.y,this.bottomY+1.5,this.topY-1.7);
        const dx=this.camera.position.x-this.center.x,dz=this.camera.position.z-this.center.z,r=Math.hypot(dx,dz);
        if(r>this.radius-2){this.camera.position.x=this.center.x+dx/r*(this.radius-2);this.camera.position.z=this.center.z+dz/r*(this.radius-2);}
        if(this.checkReturnPortal())return;
        if(this.life.time>=this.life.shark.contactCooldown&&this.life.touchesShark(this.camera.position)) {
            this.sharkPush={from:this.camera.position.clone(),to:this.camera.position.clone().setY(this.bottomY+1.5),elapsed:0,duration:1.35};
            this.life.shark.contactCooldown=this.life.time+8;this.sharkNoticeUntil=this.life.time+4;
            this.keys.clear();this.buoyancy=0;
        }
    }

    static swimStep(swimmer,dt,rise=false,roomBoxes=[]){
        const previous=roomBoxes.length?swimmer.camera.position.clone():null;
        const forward=swimmer.camera.getWorldDirection(new THREE.Vector3()),right=new THREE.Vector3(1,0,0).applyQuaternion(swimmer.camera.quaternion);
        const down=swimmer.keys.has('KeyC');
        const direction=new THREE.Vector3();
        if(swimmer.keys.has('KeyW')||swimmer.keys.has('ArrowUp'))direction.add(forward);
        if(swimmer.keys.has('KeyS')||swimmer.keys.has('ArrowDown'))direction.sub(forward);
        if(swimmer.keys.has('KeyD')||swimmer.keys.has('ArrowRight'))direction.add(right);
        if(swimmer.keys.has('KeyA')||swimmer.keys.has('ArrowLeft'))direction.sub(right);
        if(down)direction.y--;
        if(rise)direction.y++;
        if(direction.lengthSq()>0){swimmer.camera.position.addScaledVector(direction.normalize(),swimmer.speed*dt);swimmer.buoyancy=0;}
        else {swimmer.buoyancy=Math.min(.18,swimmer.buoyancy+dt*.04);swimmer.camera.position.y+=swimmer.buoyancy*dt;}
        if(previous)WorldCollision.resolveMovement(previous,swimmer.camera.position,roomBoxes,[],.38,1.5);
    }

    checkReturnPortal(now=performance.now()) {
        if(!this.active||now<this.cooldownUntil)return false;
        if(this.camera.position.y>=this.topY-2.05&&Math.hypot(this.camera.position.x-this.returnPoint.x,this.camera.position.z-this.returnPoint.z)<this.portalRadius-.15) {
            this.exit(now);return true;
        }
        return false;
    }

    isolate() {
        if(!this.active)return;
        for(const node of this.scene.children) {
            if(node===this.root||node===this.camera||node.isLight)continue;
            if(!this.savedVisibility.has(node))this.savedVisibility.set(node,node.visible);
            node.visible=false;
        }
        this.root.visible=true;
    }

    applyWaterAtmosphere() {
        this.scene.background.setHex(0x286f83);this.scene.fog.color.setHex(0x387e8e);this.scene.fog.near=7;this.scene.fog.far=62;
    }

    updateEnvironment() {
        this.hud.hidden=!this.active;
        if(!this.active) {
            const near=Math.abs(this.camera.position.y-this.tunnelEntrance.y-2)<3&&this.camera.position.distanceTo(this.tunnelEntrance)<22;
            this.hud.hidden=!near;
            if(near)this.hud.textContent='ROCK TUNNEL · Walk into the black arch to discover the ocean below';
            return;
        }
        this.applyWaterAtmosphere();
        const depth=Math.max(0,this.topY-this.camera.position.y-1.7);
        const driving=this.market.city?.neighborhood?.driving.driving;
        const text=driving?'OCEAN · Look + WASD to hover · White roof portal returns to the lake · Depth '+depth.toFixed(1)+' m':
            (this.life.time<this.sharkNoticeUntil?'SHARK BUMP · Pushed to the sand — swim away when the shove ends · ':'OCEAN · ')+
            'Look + W: swim · Space: tunnel entrance · White roof circle: swim in to return · Depth '+depth.toFixed(1)+' m';
        if(this.hud.textContent!==text)this.hud.textContent=text;
        const status=document.getElementById('atmosphere-status'),statusText='OCEAN · FREE SWIMMING · F: FLASHLIGHT '+(this.flashlightEnabled?'ON':'OFF');
        if(status.textContent!==statusText)status.textContent=statusText;
        const location=document.getElementById('current-location');if(location.textContent!=='Ocean')location.textContent='Ocean';
        for(const id of ['lake-popup','greenhouse-prompt','market-hud','market-prompt','market-dialogue','bug-status','tiger-status']) {
            const element=document.getElementById(id);if(element)element.hidden=true;
        }
        const light=document.getElementById('env-light');if(light.textContent!=='Blue underwater light')light.textContent='Blue underwater light';
        this.isolate();
    }
}
