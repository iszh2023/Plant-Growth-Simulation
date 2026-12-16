// Code-native reef models: tapered fish, ray-supported fins and travelling body waves.
// Shark silhouette reference: Monterey Bay Aquarium, blacktip reef shark.
// The contact shove is a game mechanic, not a depiction of normal shark behaviour.
class OceanLife {
    constructor(ocean,pool=null) {
        this.ocean=ocean;this.root=new THREE.Group();this.root.name='Living coral lagoon';ocean.root.add(this.root);
        this.pool=pool;this.time=0;this.seed=73321;this.fish=[];this.waterTime={value:0};
        this.buildReef();this.buildPlants();this.buildFish();
        if(!pool){
            this.shark=this.makeFish('shark',3.2,0);this.shark.model.name='Single roaming reef shark';
            this.shark.contactCooldown=0;this.shark.previousPosition=new THREE.Vector3();
            this.root.add(this.shark.model);
        }
        this.update(0);
    }
    random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
    material(color,extra={}){return new THREE.MeshStandardMaterial({color,roughness:.65,side:THREE.DoubleSide,...extra});}
    mesh(geometry,material,parent=this.root){const mesh=new THREE.Mesh(geometry,material);parent.add(mesh);return mesh;}
    floorPoint(radius=.83) {
        if(this.pool){
            const {minX,maxX,minZ,maxZ}=this.pool;
            return new THREE.Vector3(THREE.MathUtils.lerp(minX+1.9,maxX-1.9,this.random()),this.ocean.bottomY,
                THREE.MathUtils.lerp(minZ+1.9,maxZ-1.9,this.random()));
        }
        const a=this.random()*Math.PI*2,r=Math.sqrt(this.random())*this.ocean.radius*radius;
        return new THREE.Vector3(this.ocean.center.x+Math.cos(a)*r,this.ocean.bottomY,this.ocean.center.z+Math.sin(a)*r);
    }
    tube(parent,points,radius,material) {
        return this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),10,radius,6),material,parent);
    }
    buildReef() {
        this.reef=new THREE.Group();this.reef.name='Branching, plate and brain corals';this.root.add(this.reef);
        const colors=this.pool?[0xef766f,0xcf7dc9,0xf0bf70,0x6bc4b0,0xed9867]:[0xc98369,0xab8ba8,0xc9ba93,0x8dafa5,0xb5a487];
        const polyp=document.createElement('canvas');polyp.width=polyp.height=128;const ctx=polyp.getContext('2d');
        ctx.fillStyle='#a8a092';ctx.fillRect(0,0,128,128);
        for(let i=0;i<950;i++){ctx.fillStyle=i%3?'#dbd1b9':'#5b6557';ctx.beginPath();ctx.arc(this.random()*128,this.random()*128,.4+this.random(),0,Math.PI*2);ctx.fill();}
        const texture=new THREE.CanvasTexture(polyp);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
        const materials=colors.map(color=>this.material(color,{bumpMap:texture,bumpScale:.035}));
        const branch=(parent,from,direction,length,radius,depth,material)=>{
            const to=from.clone().addScaledVector(direction,length),middle=from.clone().lerp(to,.5).add(new THREE.Vector3(.07,.05,-.03));
            this.tube(parent,[from,middle,to],radius,material);
            const tip=this.mesh(new THREE.SphereGeometry(radius*1.05,7,5),material,parent);tip.position.copy(to);
            if(depth<=0)return;
            for(let i=0;i<3;i++) {
                const angle=i/3*Math.PI*2+this.random(),next=new THREE.Vector3(Math.cos(angle)*.65,.65+this.random()*.3,Math.sin(angle)*.65).normalize();
                branch(parent,to,next,length*(.55+this.random()*.12),radius*.57,depth-1,material);
            }
        };
        for(let i=0;i<(this.pool?21:54);i++) {
            const cluster=new THREE.Group(),p=this.floorPoint();cluster.position.copy(p);cluster.rotation.y=this.random()*Math.PI*2;this.reef.add(cluster);
            const material=materials[i%materials.length],size=(.6+this.random()*1.1)*(this.pool?.71:1);
            if(i%3===0) {
                for(let stem=0;stem<3;stem++)branch(cluster,new THREE.Vector3((stem-1)*.2,0,0),
                    new THREE.Vector3((stem-1)*.3,1,.1).normalize(),size,.085,this.pool?1:2,material);
            } else if(i%3===1) {
                const mound=this.mesh(new THREE.SphereGeometry(1,24,16,0,Math.PI*2,0,Math.PI/2),material,cluster);
                mound.scale.set(size,.65*size,size);
                // Meandering ridges follow the surface of the brain coral, not floating loops.
                for(let ridge=0;ridge<11;ridge++) {
                    const points=[];
                    for(let step=0;step<=35;step++) {
                        const a=step/35*Math.PI*2,latitude=.12+ridge/11*1.3+.035*Math.sin(a*9+ridge);
                        points.push(new THREE.Vector3(Math.sin(latitude)*Math.cos(a)*size*1.01,
                            Math.cos(latitude)*size*.66,Math.sin(latitude)*Math.sin(a)*size*1.01));
                    }
                    this.tube(cluster,points,.018,materials[(i+1)%materials.length]);
                }
            } else {
                for(let tier=0;tier<4;tier++) {
                    const positions=[0,.18+tier*.27,0],indices=[];
                    const width=size*(1-tier*.14);
                    for(let j=0;j<=48;j++) {
                        const a=j/48*Math.PI*2,r=width*(1+.09*Math.sin(a*7+tier));
                        positions.push(Math.cos(a)*r,.18+tier*.27+.07*Math.sin(a*5+tier),Math.sin(a)*r);
                        if(j<48)indices.push(0,j+1,j+2);
                    }
                    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();this.mesh(geometry,material,cluster);
                }
            }
        }
        // Coral is static: batch thousands of small branches into a handful of draws.
        this.ocean.market.botanicals.batchMeshes(this.reef);
    }
    buildPlants() {
        const positions=[],colors=[],weights=[],indices=[];
        const dark=new THREE.Color(0x2c6850),fresh=new THREE.Color(0x7f9c54);
        for(let patch=0;patch<(this.pool?28:115);patch++) {
            const base=this.floorPoint(.90),blades=patch%5===0?7:13;
            for(let blade=0;blade<blades;blade++) {
                const angle=this.random()*Math.PI*2,height=(.45+this.random()*(patch%5===0?2.8:1.15))*(this.pool?.5:1),width=(patch%5===0?.10:.035)+this.random()*.035;
                const origin=base.clone().add(new THREE.Vector3((this.random()-.5)*1.3,.005,(this.random()-.5)*1.3));
                const start=positions.length/3,bend=(this.random()-.5)*.55;
                for(let row=0;row<=9;row++)for(const side of [-1,1]) {
                    const t=row/9,w=width*Math.pow(Math.sin(Math.PI*(.05+t*.95)),.7),reach=bend*t*t;
                    positions.push(origin.x+Math.cos(angle)*w*side+Math.sin(angle)*reach,
                        origin.y+t*height,origin.z+Math.sin(angle)*w*side+Math.cos(angle)*reach);
                    const color=dark.clone().lerp(fresh,.25+t*.7);colors.push(color.r,color.g,color.b);weights.push(t*height);
                    if(row<9&&side===-1){const n=start+row*2;indices.push(n,n+2,n+1,n+1,n+2,n+3);}
                }
            }
        }
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
        geometry.setAttribute('bladeHeight',new THREE.Float32BufferAttribute(weights,1));geometry.setIndex(indices);geometry.computeVertexNormals();
        const material=this.material(0xffffff,{vertexColors:true,roughness:.48});
        material.onBeforeCompile=shader=>{
            shader.uniforms.waterTime=this.waterTime;
            shader.vertexShader='uniform float waterTime; attribute float bladeHeight;\n'+shader.vertexShader;
            shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
                '#include <begin_vertex>\ntransformed.x += sin(waterTime*.9 + position.z*.23 + position.x*.12)*bladeHeight*bladeHeight*.13;\ntransformed.z += cos(waterTime*.65 + position.x*.19)*bladeHeight*bladeHeight*.07;');
        };
        this.plants=this.mesh(geometry,material);this.plants.name='Rooted, current-swaying seagrass and macroalgae';
    }
    fishTexture(kind) {
        const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d');
        x.fillStyle=kind==='gold'?'#e8cb57':kind==='striped'?'#d38b56':'#80b6b8';x.fillRect(0,0,256,128);
        if(kind==='striped')for(const t of [.20,.49,.77]) {
            x.fillStyle='#343731';x.fillRect(t*256-3,0,17,128);x.fillStyle='#e7e2cd';x.fillRect(t*256,0,11,128);
        }
        if(kind==='gold'){x.fillStyle='#414b42';x.fillRect(210,0,14,128);}
        x.strokeStyle='rgba(244,239,208,.17)';x.lineWidth=.5;
        for(let row=0;row<16;row++)for(let col=0;col<28;col++){
            x.beginPath();x.arc(col*10+(row%2)*5,row*8,4,-Math.PI/2,Math.PI/2);x.stroke();
        }
        return new THREE.CanvasTexture(c);
    }
    fin(parent,points,color,tipColor=null) {
        const p=[],colors=[],base=new THREE.Color(color),tip=new THREE.Color(tipColor??color);
        for(let i=0;i<points.length;i++){p.push(...points[i]);const c=i===1?tip:base;colors.push(c.r,c.g,c.b);}
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
        const indices=[];for(let i=1;i<points.length-1;i++)indices.push(0,i,i+1);geometry.setIndex(indices);geometry.computeVertexNormals();
        return this.mesh(geometry,this.finMaterial,parent);
    }
    makeFish(kind,length,phase) {
        const shark=kind==='shark',model=new THREE.Group();model.name=shark?'reef-shark':'swimming-'+kind+'-reef-fish';
        const positions=[],uv=[],colors=[],indices=[],rows=30,segments=20;
        const top=new THREE.Color(shark?0x687f88:0xffffff),belly=new THREE.Color(shark?0xdce1d6:0xd5e0d0);
        const profile=shark?[.022,.04,.067,.095,.105,.095,.075,.050,.017]:[.018,.045,.13,.19,.22,.21,.17,.10,.009];
        for(let row=0;row<=rows;row++) {
            const t=row/rows,q=t*(profile.length-1),n=Math.min(profile.length-2,Math.floor(q)),r=THREE.MathUtils.lerp(profile[n],profile[n+1],q-n)*length;
            for(let j=0;j<=segments;j++) {
                const a=j/segments*Math.PI*2,skin=top.clone().lerp(belly,THREE.MathUtils.smoothstep(-Math.sin(a),-.1,.75));
                positions.push(Math.cos(a)*r*(shark?1:.45),Math.sin(a)*r*(shark?.85:1.2),(t-.58)*length);
                colors.push(skin.r,skin.g,skin.b);uv.push(t,j/segments);
                if(row<rows&&j<segments){const k=row*(segments+1)+j;indices.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1);}
            }
        }
        // Close the snout and tail peduncle instead of leaving open tube ends.
        const nose=positions.length/3;positions.push(0,0,.42*length);colors.push(top.r,top.g,top.b);uv.push(1,.5);
        const tail=positions.length/3;positions.push(0,0,-.58*length);colors.push(top.r,top.g,top.b);uv.push(0,.5);
        for(let j=0;j<segments;j++){const last=rows*(segments+1);indices.push(nose,last+j,last+j+1,tail,j+1,j);}
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
        const body=this.mesh(geometry,this.bodyMaterials[kind],model);
        const L=length,F=shark?0x8b999b:kind==='gold'?0xc8ad48:kind==='striped'?0xbf8355:0x6b9f9f;
        const fin=(points,black=false)=>this.fin(model,points.map(p=>p.map(v=>v*L)),F,black?0x242f32:null);
        if(shark) {
            fin([[0,.075,.04],[0,.205,-.08],[0,.075,-.25]],true);
            fin([[0,.055,-.31],[0,.10,-.39],[0,.035,-.45]],true);
            fin([[0,.02,-.55],[0,.23,-.86],[0,.01,-.69],[0,-.14,-.79],[0,-.025,-.55]],true);
            for(const side of [-1,1]) {
                fin([[side*.07,-.03,.10],[side*.25,-.07,-.11],[side*.13,-.07,-.25]],true);
                fin([[side*.05,-.05,-.25],[side*.13,-.10,-.38],[side*.04,-.06,-.40]]);
            }
        } else {
            fin([[0,.10,.24],[0,.34,.02],[0,.26,-.31],[0,.09,-.49]]);
            fin([[0,-.10,.18],[0,-.27,-.04],[0,-.18,-.35],[0,-.08,-.44]]);
            fin([[0,0,-.55],[0,.25,-.87],[0,0,-.76],[0,-.25,-.87],[0,-.035,-.55]]);
            for(const side of [-1,1])fin([[side*.07,0,.17],[side*.20,-.12,-.01],[side*.07,-.09,-.12]]);
            const rays=[];
            for(let i=0;i<8;i++) {
                const t=i/7;
                rays.push(new THREE.Vector3(0,0,-.55*L),new THREE.Vector3(0,(t-.5)*.46*L,(-.79-Math.abs(t-.5)*.12)*L));
                rays.push(new THREE.Vector3(0,.10*L,(-.42+t*.57)*L),new THREE.Vector3(0,(.25+Math.sin(t*Math.PI)*.055)*L,(-.32+t*.34)*L));
            }
            model.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(rays),this.finRayMaterial));
        }
        const black=this.eyeMaterial;
        for(const side of [-1,1]) {
            const eye=this.mesh(this.eyeGeometry,black,model);eye.position.set(side*L*(shark?.045:.041),L*.025,L*.305);eye.scale.setScalar(L*(shark?.009:.014));eye.userData.rigid=true;
            const glint=this.mesh(this.eyeGeometry,this.glintMaterial,model);glint.position.copy(eye.position).add(new THREE.Vector3(side*L*.008,L*.004,L*.003));glint.scale.setScalar(L*.004);glint.userData.rigid=true;
            if(shark)for(let gill=0;gill<5;gill++) {
                const z=L*(.13-gill*.022),x=side*L*.083;
                const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([
                    new THREE.Vector3(x,L*.047,z),new THREE.Vector3(x+side*L*.008,0,z-L*.009),new THREE.Vector3(x,L*-.045,z-L*.008)]),this.detailMaterial);
                model.add(line);
            }
        }
        const mouth=new THREE.Line(new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-L*.024,-L*.023,L*.365),new THREE.Vector3(0,-L*.031,L*.378),new THREE.Vector3(L*.024,-L*.023,L*.365)]),this.detailMaterial);model.add(mouth);
        const lines=model.children.filter(node=>node.isLine);lines.forEach(line=>model.remove(line));
        // Keep the indexed skin: expanding it into triangles would multiply CPU
        // deformation work by six. Batch fins and eyes, which share materials.
        model.remove(body);this.ocean.market.botanicals.batchMeshes(model);model.add(body);lines.forEach(line=>model.add(line));
        const parts=[],rigid=[];
        model.traverse(node=>{
            if(node.userData.rigid){rigid.push({node,position:node.position.clone()});return;}
            if(node.material===this.eyeMaterial||node.material===this.glintMaterial) {
                rigid.push({node,position:node.position.clone(),z:L*.305});return;
            }
            if(!node.geometry?.attributes.position)return;
            const p=node.geometry.attributes.position,n=node.geometry.attributes.normal;
            parts.push({node,base:p.array.slice(),normals:n?.array.slice()});
            node.geometry.computeBoundingSphere();node.geometry.boundingSphere.radius+=L*.13;
        });
        return {model,length,phase,kind,parts,rigid};
    }
    buildFish() {
        this.finMaterial=this.material(0xffffff,{vertexColors:true,roughness:.45});
        this.bodyMaterials={shark:this.material(0xffffff,{vertexColors:true,roughness:.42})};
        for(const kind of ['blue','gold','striped'])this.bodyMaterials[kind]=this.material(0xffffff,{vertexColors:true,map:this.fishTexture(kind),roughness:.35});
        this.eyeMaterial=this.material(0x101918,{roughness:.12});this.glintMaterial=this.material(0xdbebdc,{roughness:.1});
        this.eyeGeometry=new THREE.SphereGeometry(1,10,8);this.detailMaterial=new THREE.LineBasicMaterial({color:0x344342});
        this.finRayMaterial=new THREE.LineBasicMaterial({color:0x65735b,transparent:true,opacity:.28});
        for(let i=0;i<(this.pool?27:54);i++) {
            const fish=this.makeFish(['blue','gold','striped'][i%3],.38+this.random()*.34,this.random()*Math.PI*2);
            fish.school=i%3;fish.offset=new THREE.Vector3((this.random()-.5)*5,(this.random()-.5)*2,(this.random()-.5)*5);
            fish.orbit=10+fish.school*4;this.fish.push(fish);this.root.add(fish.model);
        }
    }
    wave(fish) {
        const L=fish.length,frequency=fish.kind==='shark'?1.15:2.7,phase=this.time*frequency*Math.PI*2+fish.phase;
        const deform=z=>{
            const a=THREE.MathUtils.clamp((.42*L-z)/L,0,1.3);
            return Math.sin(phase-a*5.1)*a*a*L*(fish.kind==='shark'?.065:.10);
        };
        for(const part of fish.parts) {
            const p=part.node.geometry.attributes.position,n=part.node.geometry.attributes.normal;
            for(let i=0;i<p.count;i++) {
                const k=i*3,z=part.base[k+2],delta=deform(z),slope=(deform(z+.002)-deform(z-.002))/.004;
                p.setXYZ(i,part.base[k]+delta,part.base[k+1],z);
                if(n&&part.normals){const nx=part.normals[k],ny=part.normals[k+1],nz=part.normals[k+2]-slope*nx,length=Math.hypot(nx,ny,nz)||1;n.setXYZ(i,nx/length,ny/length,nz/length);}
            }
            p.needsUpdate=true;if(n)n.needsUpdate=true;
        }
        for(const part of fish.rigid){part.node.position.copy(part.position);part.node.position.x+=deform(part.z??part.position.z);}
    }
    update(dt) {
        this.time+=Math.max(0,dt);this.waterTime.value=this.time;
        const c=this.ocean.center,bottom=this.ocean.bottomY;
        for(const fish of this.fish) {
            const a=this.time*(.12+fish.school*.017)+fish.phase*.14,r=fish.orbit;
            if(this.pool){
                const sx=(this.pool.maxX-this.pool.minX)*(.20+fish.school*.045),sz=(this.pool.maxZ-this.pool.minZ)*(.18+fish.school*.044);
                fish.model.position.set(c.x+Math.cos(a)*sx+fish.offset.x*.54,
                    bottom+.72+fish.school*.56+fish.offset.y*.32+Math.sin(a*1.7)*.21,
                    c.z+Math.sin(a)*sz+fish.offset.z*.54);
                fish.model.lookAt(fish.model.position.clone().add(new THREE.Vector3(-Math.sin(a)*sx,.10*Math.cos(a*1.7),Math.cos(a)*sz)));
                const wave=Math.sin(this.time*7+fish.phase);
                fish.model.rotateZ(wave*.11);fish.model.scale.x=1+wave*.12;
            }else{
                fish.model.position.set(c.x+Math.cos(a)*r+fish.offset.x,bottom+4+fish.school*4+fish.offset.y+Math.sin(a*1.7)*.7,
                    c.z+Math.sin(a)*r*.85+fish.offset.z);
                fish.model.lookAt(fish.model.position.clone().add(new THREE.Vector3(-Math.sin(a),Math.cos(a*1.7)*.07,Math.cos(a)*.85)));
                this.wave(fish);
            }
        }
        if(this.shark) {
            const a=this.time*.14,r=this.ocean.radius*.58;
            this.shark.previousPosition.copy(this.shark.model.position);
            this.shark.model.position.set(c.x+Math.cos(a)*r,bottom+9+Math.sin(a*1.3)*2,c.z+Math.sin(a)*r*.82);
            this.shark.model.lookAt(this.shark.model.position.clone().add(new THREE.Vector3(-Math.sin(a),Math.cos(a*1.3)*.13,Math.cos(a)*.82)));
            this.wave(this.shark);
        }
    }
    touchesShark(position) {
        const shark=this.shark;
        if(position.distanceTo(shark.model.position)>shark.length+1)return false;
        shark.model.updateWorldMatrix(true,false);
        const local=shark.model.worldToLocal(position.clone()),closest=new THREE.Vector3(),triangle=new THREE.Triangle();
        // Narrow phase uses the animated skin and fins, not a large invisible danger box.
        for(const part of shark.parts) {
            if(!part.node.isMesh)continue;
            const geometry=part.node.geometry,p=geometry.attributes.position,index=geometry.index;
            for(let i=0;i<(index?index.count:p.count);i+=3) {
                const at=j=>index?index.getX(i+j):i+j;
                triangle.a.fromBufferAttribute(p,at(0));triangle.b.fromBufferAttribute(p,at(1));triangle.c.fromBufferAttribute(p,at(2));
                triangle.closestPointToPoint(local,closest);if(closest.distanceToSquared(local)<.45*.45)return true;
            }
        }
        return false;
    }
}
