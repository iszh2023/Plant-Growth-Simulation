// The city and park surround the original 100 × 100 garden.
class SurfaceCity {
    constructor(scene,garden) {
        this.garden=garden;
        this.inner=50;
        this.originalBoundary=Math.sqrt(60000)/2;
        this.boundary=Math.sqrt(120000)/2;
        this.root=new THREE.Group();this.root.name='City around the greenhouse district';scene.add(this.root);
        this.boxGeometry=new THREE.BoxGeometry(1,1,1);
        this.paneGeometry=new THREE.PlaneGeometry(1,1);
        this.viewMatrix=new THREE.Matrix4();this.frustum=new THREE.Frustum();this.chunks=[];
        this.crownGeometry=new THREE.IcosahedronGeometry(1,1);
        this.crowns=[];
        this.instances=new Map();this.impactObjects=new WeakMap();this.impactBatches=[];
        this.materials={};
        const colors={ground:0x5f665b, road:0x363d43, walk:0xb4aea1, curb:0x767977, stripe:0xf4ead2,
            grass:0x60774b, tree:0x4a6542, treeLight:0x72814b, bark:0x695343, rail:0x283937,
            trim:0x40484a, glass:0x385665, light:0xe0b783, roof:0x56585b, red:0x95594a,
            stone:0xb4a590, cream:0xc6b694, blue:0x677d84, brick:0x92746a, ivy:0x758273,
            warmTrim:0xcebea1, coolTrim:0x8da4a4, shop:0x8e5d42, water:0x73a7ab, concrete:0x85827a};
        for(const [name,color] of Object.entries(colors))this.materials[name]=new THREE.MeshStandardMaterial({
            color,roughness:name==='glass'?.35:.85,emissive:name==='light'?0x80603e:0,emissiveIntensity:.48
        });
        this.materials.window=this.windowMaterial(false);
        this.materials.litWindow=this.windowMaterial(true);
        this.buildings=new CityBuildings(this);
        this.makeDistricts();
        this.makeExpansion();
        this.airport=new CityAirport(this);
        this.meadow=new MeadowHousing(this);
        this.adventure=new AdventurePark(this);
        this.makeFence();
        this.flush();
    }

    windowMaterial(lit) {
        const canvas=document.createElement('canvas');canvas.width=64;canvas.height=128;
        const ctx=canvas.getContext('2d');ctx.scale(1,128/92);
        ctx.fillStyle='#494c4a';ctx.fillRect(0,0,64,92);
        const shade=ctx.createLinearGradient(0,0,64,92);
        shade.addColorStop(0,lit?'#ffdd9c':'#73959e');shade.addColorStop(.7,lit?'#cda968':'#384f60');
        shade.addColorStop(1,lit?'#b38c59':'#293d4a');
        ctx.fillStyle=shade;ctx.fillRect(4,4,56,82);
        ctx.fillStyle=lit?'#9f7b59':'#4a626a';ctx.fillRect(4,49,56,3);ctx.fillRect(31,4,2,82);
        ctx.fillStyle='#a79e8d';ctx.fillRect(0,87,64,5);
        return new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(canvas),roughness:.7,
            emissive:lit?0x816037:0x142a36,emissiveIntensity:.33});
    }

    piece(material,x,y,z,w,h,d,rotation=null) {
        const key=Math.floor(x/30)+','+Math.floor(z/30);
        if(!this.instances.has(key))this.instances.set(key,new Map());
        const chunk=this.instances.get(key),batch=chunk.get(material)||[];
        const piece=[x,y,z,w,h,d,rotation];
        piece.prop=this.impactProp;
        batch.push(piece);chunk.set(material,batch);
        return piece;
    }

    box(material,x,y,z,w,h,d,solid=false) {
        const piece=this.piece(material,x,y,z,w,h,d);
        if(solid)piece.collider=this.garden.collider(x,y,z,w,h,d);
        return piece;
    }

    withProp(label,build) {
        const previous=this.impactProp;
        this.impactProp={label,parts:[]};
        try { return build(); }
        finally { this.impactProp=previous; }
    }

    registerImpactObject(root,label,colliders=[],onLand=null) {
        this.impactObjects.set(root,{label,root,colliders,onLand});
    }

    registerGlassBatch(mesh,matrices,blockers,glassProperty){
        if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
        const bounds=new THREE.Box3(),impactParts=matrices.map((matrix,index)=>{
            const partBounds=mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
            bounds.union(partBounds);
            return {mesh,index,matrix,bounds:partBounds,glass:true,blocker:blockers[index],glassProperty};
        });
        this.impactBatches.push({bounds,impactParts});
    }

    flush() {
        const pose=new THREE.Object3D(),lower=new THREE.Vector3(),upper=new THREE.Vector3();
        const unitBounds=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5));
        const furniture=/^(oak|cedar|darkWood|linen|blueFabric|oliveFabric|porcelain|ceramic|clay|receptionLeather)$/i;
        for(const [name,material] of Object.entries(this.materials))
            if(/glass|window|frosted/i.test(name))material.userData.breakableGlass=true;
        for(const collection of this.instances.values()) {
            const group=new THREE.Group(),bounds=new THREE.Box3(),impactParts=[];this.root.add(group);
            group.name='City block geometry';
            for(const [name,boxes] of collection) {
                const plane=name==='window'||name==='litWindow';
                const mesh=new THREE.InstancedMesh(plane?this.paneGeometry:this.boxGeometry,this.materials[name],boxes.length);
                mesh.name='City '+name;mesh.receiveShadow=true;mesh.frustumCulled=false;
                const glass=Boolean(mesh.material.userData.breakableGlass);
                boxes.forEach((record,i)=>{
                    const [x,y,z,w,h,d,rotation]=record;
                    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.y=rotation??0;
                    pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
                    const dx=w/2,dz=plane?w/2:d/2;
                    bounds.expandByPoint(lower.set(x-dx,y-h/2,z-dz));
                    bounds.expandByPoint(upper.set(x+dx,y+h/2,z+dz));
                    const prop=record.prop;
                    if(glass||prop||furniture.test(name)&&h<=2.1&&Math.max(w,d)<=5.5&&(h>.22||Math.min(w,d)>.26)){
                        const matrix=pose.matrix.clone(),hitBounds=unitBounds.clone();
                        if(plane){hitBounds.min.z=-.015;hitBounds.max.z=.015;}
                        hitBounds.applyMatrix4(matrix).expandByScalar(.015);
                        bounds.union(hitBounds);
                        const part={mesh,index:i,matrix,bounds:hitBounds,collider:record.securityBoundary?null:record.collider,
                            blocker:record.securityBoundary?record.collider:null,prop,glass,glassProperty:record.glassProperty};
                        prop?.parts.push(part);
                        impactParts.push(part);
                    }
                });
                group.add(mesh);
            }
            this.chunks.push({group,bounds,impactParts});
        }
        for(const color of ['tree','treeLight']){
            const shapes=this.crowns.filter(crown=>crown.color===color);
            const foliage=new THREE.InstancedMesh(this.crownGeometry,this.materials[color],shapes.length);
            foliage.name='City park tree canopies';foliage.receiveShadow=true;
            shapes.forEach(({x,y,z,sx,sy,sz,angle},i)=>{
                pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.y=angle;
                pose.updateMatrix();foliage.setMatrixAt(i,pose.matrix);
            });
            this.root.add(foliage);
        }
        this.instances.clear();this.crowns.length=0;
    }

    sign(label,x,y,z,rotation,width=4) {
        const canvas=document.createElement('canvas');canvas.width=512;canvas.height=112;
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='#1b3437';ctx.fillRect(0,0,512,112);
        ctx.strokeStyle='#d5b883';ctx.lineWidth=4;ctx.strokeRect(7,7,498,98);
        ctx.fillStyle='#f1ebd7';ctx.font='bold 36px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(label,256,56,465);
        const sign=new THREE.Mesh(new THREE.PlaneGeometry(width,width*.22),new THREE.MeshStandardMaterial({
            map:new THREE.CanvasTexture(canvas),side:THREE.DoubleSide,roughness:.74
        }));
        sign.position.set(x,y,z);sign.rotation.y=rotation;this.root.add(sign);
    }

    makeDistricts() {
        const b=this.boundary,ring=(material,y,height)=>{
            for(const side of [-1,1]){
                this.box(material,side*(50+b)/2,y,0,b-50,height,100);
                this.box(material,0,y,side*(50+b)/2,2*b,height,b-50);
            }
        };
        ring('ground',-.19,.36);
        ring('road',-.055,.10);
        const old=this.originalBoundary,grid=[-old,-98,-74,-50,-25,0,25,50,74,98,old];
        for(let row=0;row<grid.length-1;row++)for(let col=0;col<grid.length-1;col++) {
            const left=grid[col],right=grid[col+1],back=grid[row],front=grid[row+1];
            const x=(left+right)/2,z=(back+front)/2;
            if(Math.abs(x)<50&&Math.abs(z)<50)continue;
            const w=right-left-6,d=front-back-6,i=row*10+col;
            this.box('curb',x,.058,z,w-.1,.116,d-.1);
            this.box('walk',x,.069,z,w-.4,.138,d-.4);
            const lot={row,col,x,z,w,d,left,right,back,front};
            const developed=this.buildings.buildLot(lot);
            if(!developed&&(i%8===2||(col===7&&(row===4||row===5))))this.park(x,z,w,d);
            else if(!developed) {
                const height=5+((i*47+row*13)%23);
                if(i%3===1) {
                    this.building(x-w*.225,z,w*.40,d-4,height,i);
                    this.building(x+w*.225,z,w*.40,d-4,height*.63,i+11);
                } else this.building(x,z,w-4,d-4,height,i);
            }
            this.lamp(left+3.75,back+3.75);
            this.lamp(right-3.75,front-3.75);
            // Stop markings before intersections and leave the corners for crossings.
            if(col<9&&(Math.abs(right)>50||Math.abs(z)>50))for(let t=6;t<front-back-5;t+=4)
                this.box('stripe',right,.008,back+t,.085,.017,1.65);
            if(row<9&&(Math.abs(front)>50||Math.abs(x)>50))for(let t=6;t<right-left-5;t+=4)
                this.box('stripe',left+t,.008,front,1.65,.017,.085);
            if(i%3===0)for(let t=-2;t<=2;t++)
                this.box('stripe',right+t*.86,.01,front-4,.43,.02,1.45);
        }
        this.box('walk',52,.03,0,6,.065,4.6);
        this.sign('GREENHOUSE DISTRICT',53,3.25,0,Math.PI/2,6.2);
        this.sign('MARKET STREET',70,2.9,3.8,Math.PI/2,3.8);
        this.sign('FOUNDRY PARK',69,2.6,9,Math.PI,3.6);
        this.fountain(62,12.5);
        this.sign('RIVERSIDE AVENUE',-75,3.4,-7,-Math.PI/2,4.4);
        this.sign('LANTERN SQUARE',0,3.4,76,0,4.4);
    }

    makeExpansion() {
        const inner=this.originalBoundary,outer=this.boundary;
        const mid=(inner+outer)/2,span=outer-inner;
        for(const sign of [-1,1]){
            this.box('road',sign*mid,-.02,0,span-.17,.065,inner*2);
            this.box('road',0,-.02,sign*mid,outer*2, .065,span-.17);
            for(let z=-97;z<=98;z+=24.5){
                this.box('walk',sign*(inner+18),.071,z,31,.138,18.7);
                if(z%3===0)this.park(sign*(inner+18),z,29,18);
                else this.building(sign*(inner+18),z,23,14,7+((z*z)%9),22+z+98);
                this.lamp(sign*(inner+4.7),z-5.5);
            }
            for(let x=-146;x<=147;x+=24){
                if(x===-122||x===-98)continue;
                this.lamp(x,inner+5.4);
                this.box('walk',x,.075,mid+4,19,.15,32);
                if((x+146)%3===0)this.park(x,mid+4,18,30);
                else this.building(x,mid+4,13.8,23.5,7+((x*x)%12),x+150);
            }
        }
    }

    building(x,z,w,d,h,i) {
        h=Math.max(4.3,h);
        const color=['red','stone','cream','blue','brick','ivy'][i%6];
        this.buildings.lobby(x,z,w,d,i);
        this.box(color,x,(h+3.28)/2,z,w,h-3.28,d,true);
        this.box('roof',x,h+.14,z,w+.3,.28,d+.3,true);
        this.box('roof',x-w*.21,h+.62,z+d*.18,2.4,1.12,2.1,true);
        this.box('trim',x,2.8,z+d/2+.38,Math.min(w*.75,7),.18,.88);
        const trim=i%4===1?'coolTrim':'warmTrim';
        for(let y=4.35;y<h-.48;y+=2.45){
            this.box(trim,x,y-.86,z,w+.07,.075,d+.07);
            for(const side of [-1,1]){
                for(let u=-w/2+1.2;u<w/2-.72;u+=2.05){
                    const band=Math.round(y*8+u*7+i)%7===0?'litWindow':'window';
                    this.piece(band,x+u,y,z+side*(d/2+.02),1.11,1.34,1,side===1?0:Math.PI);
                }
                for(let u=-d/2+1.2;u<d/2-.72;u+=2.05){
                    const band=Math.round(y*8+u*7+i)%7===0?'litWindow':'window';
                    this.piece(band,x+side*(w/2+.02),y,z+u,1.11,1.34,1,side*Math.PI/2);
                }
            }
        }
        if(i%4===0){
            for(const side of [-1,1])this.box('glass',x+side*w*.25,1.23,z+d/2+.072,w*.30,1.85,.055);
            this.box(i%8===0?'shop':'ivy',x,2.83,z+d/2+.40,w*.84,.25,1.05);
            for(let u=-w*.37;u<w*.42;u+=.42)this.box('cream',x+u,2.69,z+d/2+.92,.20,.15,.04);
        }
    }

    park(x,z,w,d) {
        this.box('grass',x,.148,z,w-1.8,.04,d-1.8);
        this.box('walk',x,.18,z,1.8,.04,d-1.7);
        this.box('walk',x,.18,z,w-1.7,.04,1.8);
        for(const sx of [-1,1])for(const sz of [-1,1]) {
            const tx=x+sx*w*.29,tz=z+sz*d*.27;
            this.box('bark',tx,.88,tz,.24,1.55,.24,true);
            for(let i=0;i<5;i++)this.crowns.push({
                x:tx+Math.sin(i*2.4)*.60,y:2.47+(i%3)*.34,z:tz+Math.cos(i*2.4)*.58,
                sx:.88+i*.08,sy:1.13-i*.10,sz:.89+i*.035,color:i===4?'treeLight':'tree',angle:i*.77
            });
            this.box('concrete',tx,.17,tz,1.23,.12,1.25);
            this.box('rail',x+sx*2.4,.34,tz,1.75,.36,.49);
            this.box('bark',x+sx*2.4,.55,tz,1.93,.10,.55);
        }
    }

    fountain(x,z) {
        const fountain=new THREE.Group();this.root.add(fountain);
        const mesh=(material,radius,height,y)=>{
            const object=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,28),this.materials[material]);
            object.position.set(x,y,z);fountain.add(object);return object;
        };
        mesh('concrete',2.02,.25,.265);
        mesh('water',1.83,.045,.411);
        mesh('cream',.35,.76,.78);
        mesh('concrete',.73,.15,1.21);
        mesh('water',.56,.035,1.30);
        const collider=this.garden.collider(x,.22,z,3.45,.44,3.45);
        this.registerImpactObject(fountain,'Fountain',[collider]);
    }

    lamp(x,z) {
        this.box('rail',x,1.6,z,.095,3,.095);
        this.box('light',x,3.08,z,.40,.29,.38);
        this.box('rail',x,3.28,z,.44,.085,.42);
    }

    makeFence() {
        this.fenceColliders=[];
        const span=(alongX,constant,from,to)=>{
            const length=to-from,mid=(from+to)/2;
            const panel=(u,y,w,h,d,solid=false)=>alongX?
                this.box('rail',u,y,constant,w,h,d,solid):this.box('rail',constant,y,u,d,h,w,solid);
            this.fenceColliders.push(alongX?this.garden.collider(mid,1.15,constant,length,2.3,.12):
                this.garden.collider(constant,1.15,mid,.12,2.3,length));
            for(const y of [.34,1.64,2.13])panel(mid,y,length,.095,.10);
            for(let i=0;i<=Math.round(length/.52);i++) {
                const u=from+i*length/Math.round(length/.52);
                panel(u,1.14,.055,2.27,.065);
            }
            for(let i=0;i<=Math.ceil(length/5);i++) {
                const u=from+i*length/Math.ceil(length/5);
                panel(u,1.23,.18,2.45,.18);
                panel(u,2.48,.24,.08,.24);
            }
        };
        for(const side of [-50,50])span(true,side,-50,50);
        span(false,-50,-50,50);span(false,50,-50,-2.35);span(false,50,2.35,50);
        this.gate=new THREE.Group();this.gate.name='East garden gate';this.gate.position.set(50,0,-2.35);this.root.add(this.gate);
        for(const y of [.35,1.64,2.13])this.gatePart(0,y,2.35,.12,.10,4.7);
        for(let i=0;i<=12;i++)this.gatePart(0,1.14,.08+i*.38,.062,2.28,.062);
        this.gatePart(.09,1.17,4.4,.22,.12,.27);
        this.gateBox=new THREE.Box3();this.garden.colliders.push(this.gateBox);this.fenceColliders.push(this.gateBox);
        this.gateOpen=false;this.gateAngle=0;this.update(0);
    }

    gatePart(x,y,z,w,h,d) {
        const mesh=new THREE.Mesh(this.boxGeometry,this.materials.rail);
        mesh.position.set(x,y,z);mesh.scale.set(w,h,d);this.gate.add(mesh);
    }

    update(dt,camera=null) {
        if(camera){
            camera.updateMatrixWorld(true);
            this.viewMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
            this.frustum.setFromProjectionMatrix(this.viewMatrix);
            for(const {group,bounds} of this.chunks)group.visible=this.frustum.intersectsBox(bounds);
        }
        const target=this.gateOpen?Math.PI/2:0;
        this.gateAngle=THREE.MathUtils.clamp(target,this.gateAngle-dt*2.1,this.gateAngle+dt*2.1);
        if(this.gate.rotation.y===this.gateAngle&&!this.gateBox.isEmpty())return;
        this.gate.rotation.y=this.gateAngle;this.gate.updateMatrixWorld(true);
        this.gateBox.setFromObject(this.gate);
    }
}
