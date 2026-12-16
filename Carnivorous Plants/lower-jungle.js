// A local, misty rainforest across the lower plaza from the two stores.
class LowerJungle {
    constructor(scene, botanicals, market) {
        this.botanicals = botanicals;
        this.market = market;
        this.root = new THREE.Group();
        this.root.name = 'Lower Tropical Jungle';
        this.root.position.copy(market.root.position);
        scene.add(this.root);
        this.areaMultiplier = 3;
        this.expansion = Math.sqrt(this.areaMultiplier);
        this.radii = new THREE.Vector2(42 * this.expansion, 30 * this.expansion);
        // Near the north-east rocky rim: a short, clear walk to the ocean tunnel.
        this.center = new THREE.Vector2(24,83);
        this.southEdge=this.center.y-this.radii.y;
        this.mist = [];
        this.shoots = [];
        this.leafShoots=[];this.lastGrowthMeshUpdate=0;
        this.pitcherPlants = [];
        this.butterworts = [];
        this.sundews = [];
        this.detailChunks = [];
        this.trunks = [];
        this.counts = { trees: 0, ferns: 0, aroids: 0, bananas: 0, bamboo: 0, flowers: 0 };
        this.seed = 241103;
        this.startedAt = performance.now();
        const material = color => new THREE.MeshStandardMaterial({
            color, roughness: 0.85, side: THREE.DoubleSide
        });
        this.materials = {
            bark: material(0x514536), moss: material(0x284b2b), trail: material(0x665a40),
            deep: material(0x204f32), leaf: material(0x397d3d), fresh: material(0x75a94c),
            bamboo: material(0x78934d), flower: material(0xd96849), yellow: material(0xe5b44d)
        };
        for(const key of ['deep','leaf','fresh'])this.materials[key].map=botanicals.botanical.leafTexture;
        const barkCanvas=document.createElement('canvas');barkCanvas.width=128;barkCanvas.height=512;
        const bark=barkCanvas.getContext('2d');bark.fillStyle='#aca28d';bark.fillRect(0,0,128,512);
        for(let i=0;i<170;i++) {
            const x=this.random()*128,y=this.random()*512;
            bark.strokeStyle=i%3?'rgba(46,39,30,.35)':'rgba(218,208,179,.35)';bark.lineWidth=.5+this.random()*2;
            bark.beginPath();bark.moveTo(x,y);bark.bezierCurveTo(x-3,y+20,x+4,y+45,x+this.random()*3,y+70);bark.stroke();
        }
        this.materials.bark.map=new THREE.CanvasTexture(barkCanvas);
        this.materials.bark.bumpMap=this.materials.bark.map;this.materials.bark.bumpScale=.025;
        // Reuse leaf geometry, and merge static vegetation in spatial patches for culling.
        const template = botanicals.leaf(1, 0.24, 0.12, new THREE.Group());
        this.leafGeometry = template.geometry;
        this.patches = new Map();
        this.buildFloor();
        this.buildVegetation();
        for (const patch of this.patches.values()) botanicals.batchMeshes(patch);
        this.buildUnderstory();
        this.buildPitchers();
        this.buildMist();
    }

    random() {
        this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
        return this.seed / 4294967296;
    }

    trailX(z) { return this.center.x+Math.sin((z-this.southEdge)*.12)*4; }

    regionDistance(x,z) {return Math.hypot((x-this.center.x)/this.radii.x,(z-this.center.y)/this.radii.y);}

    patchAt(x, z) {
        const key = Math.floor(x / 12) + ':' + Math.floor(z / 12);
        if (!this.patches.has(key)) {
            const group = new THREE.Group();
            group.name = 'jungle-vegetation-patch';
            group.userData.center = new THREE.Vector3(Math.floor(x/12)*12+6,0,Math.floor(z/12)*12+6);
            this.root.add(group);
            this.patches.set(key, group);
        }
        return this.patches.get(key);
    }

    mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
        return this.botanicals.mesh(geometry, material, parent, x, y, z);
    }

    leaf(parent, length, width, angle, tilt = 0, material = this.materials.leaf) {
        const leaf = this.mesh(this.leafGeometry, material, parent);
        leaf.scale.set(width / 0.24, length, length);
        leaf.rotation.set(tilt, angle, 0);
        return leaf;
    }

    point(clearance = 2) {
        let x, z;
        do {
            const angle = this.random() * Math.PI * 2, radius = Math.sqrt(this.random()) * 0.95;
            x = this.center.x+Math.cos(angle) * radius * this.radii.x;
            z = this.center.y + Math.sin(angle) * radius * this.radii.y;
        } while (Math.abs(x - this.trailX(z)) < clearance);
        return { x, z };
    }

    buildFloor() {
        const ground = this.mesh(new THREE.CircleGeometry(1, 80), this.materials.moss,
            this.root, this.center.x, 0.065, this.center.y);
        ground.name = 'jungle-moss-floor';
        ground.rotation.x = -Math.PI / 2;
        ground.scale.set(this.radii.x, this.radii.y, 1);
        // A continuous, winding trail stays clear of solid tree trunks.
        const positions = [], indices = [];
        for (let i = 0; i <= 72; i++) {
            const z = this.southEdge + i * (this.radii.y * 2 - 2) / 72, x = this.trailX(z);
            positions.push(x - 1.35, 0.08, z, x + 1.35, 0.08, z);
            if (i < 72) {
                const n = i * 2;
                indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
            }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        const trail = this.mesh(geometry, this.materials.trail, this.root);
        trail.name = 'jungle-winding-trail';
        const approach=this.mesh(new THREE.PlaneGeometry(2.7,Math.hypot(this.center.x,this.southEdge-12)),
            this.materials.trail,this.root,this.center.x/2,.081,(this.southEdge+12)/2);
        approach.rotation.set(-Math.PI/2,0,-Math.atan2(this.center.x,this.southEdge-12));
    }

    fern(parent, size = 1, fronds = 5) {
        const group = new THREE.Group();
        parent.add(group);
        for (let i = 0; i < fronds; i++) {
            const frond = new THREE.Group();
            frond.rotation.y = i / fronds * Math.PI * 2;
            group.add(frond);
            for (let j = 0; j < 13; j++) {
                const t = j / 13, y = Math.sin(t * Math.PI) * size * 0.5;
                const length = (0.07 + Math.sin(t * Math.PI) * 0.32) * size;
                for (const side of [-1, 1]) {
                    const leaflet = this.leaf(frond, length, length * 0.14,
                        side * 1.05, 0, j % 3 ? this.materials.leaf : this.materials.fresh);
                    leaflet.position.set(0, y + 0.15, t * size * 1.3);
                }
            }
            this.botanicals.beam(frond, new THREE.Vector3(0, 0.05, 0),
                new THREE.Vector3(0, size * 0.33, size * 1.12), 0.012 * size, this.materials.fresh);
        }
        return group;
    }

    growingFern(size=1,fronds=3) {
        const root=new THREE.Group(),records=[],length=size*1.3;
        for(let f=0;f<fronds;f++) {
            const frond=new THREE.Group();frond.rotation.y=f/fronds*Math.PI*2;root.add(frond);
            this.botanicals.beam(frond,new THREE.Vector3(0,.03,0),new THREE.Vector3(0,.03,length),.009*size,this.materials.fresh);
            for(let i=1;i<15;i++) {
                const t=i/15,l=(.055+Math.sin(t*Math.PI)*.28)*size;
                for(const side of [-1,1]) {
                    const pinna=this.leaf(frond,l,l*.12,side*1.13,-.06,this.materials.leaf);
                    pinna.position.set(0,.03,t*length);
                }
            }
            this.botanicals.batchMeshes(frond);
            records.push({group:frond,length,delay:f*6,parts:frond.children.map(mesh=>({mesh,
                positions:mesh.geometry.attributes.position.array.slice(),normals:mesh.geometry.attributes.normal.array.slice()}))});
        }
        return {root,records};
    }

    unfurlFern(record,progress) {
        const samples=[],angles=[],steps=64,extension=.24+.76*THREE.MathUtils.smoothstep(progress,0,1);
        let y=.04,z=0;
        for(let i=0;i<=steps;i++) {
            const t=i/steps,angle=-.90+1.45*t-(1-progress)*7.3*t*t;
            if(i){y-=Math.sin(angle)*record.length*extension/steps;z+=Math.cos(angle)*record.length*extension/steps;}
            samples.push(new THREE.Vector2(y,z));angles.push(angle);
        }
        for(const part of record.parts) {
            const p=part.mesh.geometry.attributes.position,n=part.mesh.geometry.attributes.normal;
            for(let i=0;i<p.count;i++) {
                const index=i*3,t=THREE.MathUtils.clamp(part.positions[index+2]/record.length,0,1),sample=t*steps,j=Math.min(steps-1,Math.floor(sample)),blend=sample-j;
                const centerY=THREE.MathUtils.lerp(samples[j].x,samples[j+1].x,blend),centerZ=THREE.MathUtils.lerp(samples[j].y,samples[j+1].y,blend);
                const angle=THREE.MathUtils.lerp(angles[j],angles[j+1],blend);
                const width=.05+.95*THREE.MathUtils.smoothstep(progress,t*.35,.35+t*.6),offY=part.positions[index+1]-.03;
                p.setXYZ(i,part.positions[index]*width,centerY+offY*Math.cos(angle),centerZ+offY*Math.sin(angle));
                const ny=part.normals[index+1],nz=part.normals[index+2];
                n.setXYZ(i,part.normals[index],ny*Math.cos(angle)-nz*Math.sin(angle),ny*Math.sin(angle)+nz*Math.cos(angle));
            }
            p.needsUpdate=true;n.needsUpdate=true;part.mesh.geometry.computeBoundingSphere();
        }
    }

    tree(x, z, index) {
        const group = new THREE.Group();
        group.position.set(x, 0.07, z);
        this.patchAt(x, z).add(group);
        const height = 4.7 + this.random() * 2.6, radius = 0.22 + this.random() * 0.24;
        this.mesh(new THREE.CylinderGeometry(radius * 0.6, radius, height, 12),
            this.materials.bark, group, 0, height / 2, 0);
        for (let i = 0; i < 5; i++) {
            const angle = i / 5 * Math.PI * 2;
            this.botanicals.beam(group, new THREE.Vector3(0, 0.65, 0),
                new THREE.Vector3(Math.cos(angle) * 1.1, 0, Math.sin(angle) * 1.1),
                0.12, this.materials.bark);
        }
        if (index % 3 === 0) {
            const crown = this.fern(group, 2.5, 8);
            crown.position.y = height;
        } else {
            for (let i = 0; i < 10; i++) {
                const leaf = this.leaf(group, 2.2 + this.random(), 0.5 + this.random() * 0.3,
                    i * 2.39996, -0.08 + this.random() * 0.2, this.materials.deep);
                leaf.position.y = height - i % 3 * 0.25;
            }
        }
        if (index % 2 === 0) {
            for (let v = 0; v < 2; v++) {
                const points = [];
                for (let j = 0; j <= 20; j++) {
                    const t = j / 20;
                    points.push(new THREE.Vector3(Math.sin(t * 5 + v) * 0.55,
                        height * (1 - t) + 0.35, Math.cos(t * 5 + v) * 0.55));
                }
                this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 28, 0.035, 4),
                    this.materials.moss, group);
                for (let j = 2; j < points.length; j += 3) {
                    const leaf = this.leaf(group, 0.45, 0.17, j * 2.4, -0.4);
                    leaf.position.copy(points[j]);
                }
            }
        }
        const collider = new THREE.Box3(new THREE.Vector3(x - radius, 0, z - radius),
            new THREE.Vector3(x + radius, height, z + radius));
        this.market.colliders.push(collider);
        this.trunks.push({ x, z, radius, collider });
        this.counts.trees++;
    }

    broadleaf(x, z, banana = false, parent = null) {
        const group = new THREE.Group();
        group.position.set(x, 0.08, z);
        (parent || this.patchAt(x, z)).add(group);
        const height = banana ? 1.5 + this.random() * 1.5 : 0.4 + this.random() * 0.5;
        this.mesh(new THREE.CylinderGeometry(0.045, 0.1, height, 5), this.materials.fresh,
            group, 0, height / 2, 0);
        for (let i = 0; i < 6; i++) {
            const angle = i * 2.39996, length = banana ? 1.6 + this.random() : 0.9 + this.random() * 0.7;
            const leaf = this.leaf(group, length, banana ? 0.36 : 0.45, angle, -0.25,
                i % 2 ? this.materials.leaf : this.materials.fresh);
            leaf.position.y = height - i * height * 0.07;
            if (!banana) {
                // Fingered side blades create split, aroid-like foliage.
                for (let finger = 0; finger < 3; finger++) {
                    for (const side of [-1, 1]) {
                        const blade = this.leaf(group, length * 0.55, 0.1,
                            angle + side * (0.7 + finger * 0.25), -0.18);
                        blade.position.set(Math.sin(angle) * finger * 0.16,
                            leaf.position.y + 0.03, Math.cos(angle) * finger * 0.16);
                    }
                }
            }
        }
        if (!parent) this.counts[banana ? 'bananas' : 'aroids']++;
        return group;
    }

    buildVegetation() {
        for (let i = 0; i < 216; i++) {
            const p = this.point(3.1);
            this.tree(p.x, p.z, i);
        }
        for (let i = 0; i < 108; i++) {
            const p = this.point(3), group = this.patchAt(p.x, p.z);
            for (let j = 0; j < 4; j++) {
                const x = p.x + this.random() * 0.7, z = p.z + this.random() * 0.7;
                const height = 2.6 + this.random() * 2.8;
                this.mesh(new THREE.CylinderGeometry(0.045, 0.07, height, 5), this.materials.bamboo,
                    group, x, height / 2, z);
                for (let node = 1; node < height; node += 0.65) {
                    this.mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.055, 5),
                        this.materials.deep, group, x, node, z);
                    const leaf = this.leaf(group, 0.65, 0.07, node * 3, -0.1);
                    leaf.position.set(x, node + 0.1, z);
                }
            }
            this.counts.bamboo++;
        }
        for (let i = 0; i < 216; i++) {
            const p = this.point(1.8), group = this.patchAt(p.x, p.z);
            this.botanicals.beam(group, new THREE.Vector3(p.x, 0.05, p.z),
                new THREE.Vector3(p.x, 0.9, p.z), 0.025, this.materials.fresh);
            for (let j = 0; j < 4; j++) {
                const bloom = this.mesh(new THREE.ConeGeometry(0.15, 0.35, 5),
                    j % 2 ? this.materials.flower : this.materials.yellow,
                    group, p.x + (j % 2 ? 0.1 : -0.1), 0.65 + j * 0.13, p.z);
                bloom.rotation.z = j % 2 ? -0.6 : 0.6;
            }
            this.counts.flowers++;
        }
        // New fern crowns visibly unfurl, alongside the growing wild Nepenthes.
        for (let i = 0; i < 36; i++) {
            const z = this.southEdge+4 + i * (this.radii.y * 2 - 9) / 36, x = this.trailX(z) + (i % 2 ? -2.6 : 2.6);
            const fern=this.growingFern(.8+this.random()*.2,3),shoot=fern.root;this.root.add(shoot);
            shoot.position.set(x,.08,z);shoot.rotation.y=i*2.39996;
            this.shoots.push({mesh:shoot,records:fern.records,delay:i*2.5,duration:60+this.random()*25,done:false});
        }
        for(let i=0;i<28;i++) {
            const z=this.southEdge+6+i*(this.radii.y*2-14)/28,x=this.trailX(z)+(i%2?3.6:-3.6),root=new THREE.Group();root.position.set(x,.08,z);this.root.add(root);
            const height=i%3===0?.9:.45,stem=this.mesh(new THREE.CylinderGeometry(.014,.035,height,8),this.materials.fresh,root,0,height/2,0);
            const blade=this.botanicals.botanical.blade(root,i%3===0?1.3:.8,i%3===0?.22:.26,
                {arch:.07,material:this.materials.fresh});blade.position.y=height;blade.rotation.y=i*2.39996;
            this.leafShoots.push({root,stem,blade,height,delay:i*3.2,positions:blade.geometry.attributes.position.array.slice()});
        }
    }

    buildUnderstory() {
        // Hundreds of repeated plants use instancing instead of thousands of draw calls.
        for (const [kind, count] of [['ferns',450],['aroids',222],['bananas',111]]) {
            const parent = new THREE.Group();
            const prototype = kind === 'ferns' ? this.fern(parent,1,5) : this.broadleaf(0,0,kind==='bananas',parent);
            this.botanicals.batchMeshes(prototype);
            const transforms = [];
            for (let i=0;i<count;i++) {
                const p=this.point(kind==='ferns'?1.8:2.2),pose=new THREE.Object3D();
                pose.position.set(p.x,0.08,p.z);
                pose.rotation.y=this.random()*Math.PI*2;
                pose.scale.setScalar(0.65+this.random()*0.7);
                pose.updateMatrix();transforms.push(pose.matrix.clone());
            }
            const chunks=new Map();
            for(const matrix of transforms) {
                const x=Math.floor(matrix.elements[12]/16)*16+8,z=Math.floor(matrix.elements[14]/16)*16+8;
                const key=x+':'+z;
                if(!chunks.has(key))chunks.set(key,{x,z,matrices:[]});
                const local=matrix.clone();local.elements[12]-=x;local.elements[14]-=z;
                chunks.get(key).matrices.push(local);
            }
            const parts=prototype.children.map(part=>{
                const geometry=part.geometry.clone();
                geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,2,0),16);
                return {geometry,material:part.material};
            });
            for(const chunk of chunks.values()) {
                const group=new THREE.Group();group.position.set(chunk.x,0,chunk.z);this.root.add(group);
                for(const part of parts) {
                    const instances=new THREE.InstancedMesh(part.geometry,part.material,chunk.matrices.length);
                    instances.name='jungle-instanced-'+kind;
                    chunk.matrices.forEach((matrix,index)=>instances.setMatrixAt(index,matrix));
                    instances.instanceMatrix.needsUpdate=true;
                    instances.castShadow=true;instances.receiveShadow=true;group.add(instances);
                }
                this.detailChunks.push({group,x:chunk.x,z:chunk.z});
            }
            this.counts[kind]=count;
        }
    }

    buildPitchers() {
        // Wild tropical pitchers only: no pots, Venus flytraps or Sarracenia in this biome.
        const sites=[[6,29],[-7,36],[8,44],[-8,51],[7,62],[-10,69],[21,48],[-24,55],[17,69]]
            .map(([x,z])=>[x+this.center.x,z+this.southEdge-19]);
        while(sites.length<60){const p=this.point(2.4);sites.push([p.x,p.z]);}
        for (let i=0;i<sites.length;i++) {
            let [x,z]=sites[i];
            if(!this.clearPlantSite(x,z,0.9)) {
                const p=this.freePlantPoint(0.9);x=p.x;z=p.z;
            }
            const species=['nepenthes','gaya','miranda','hamata'][i%4];
            const plant = this.botanicals.createLivingPlant(species);
            plant.name = 'wild-tropical-nepenthes';
            plant.position.set(x, 0.1, z);
            plant.scale.setScalar(1.3 + this.random() * 0.5);
            plant.rotation.y = this.random() * Math.PI * 2;
            this.root.add(plant);
            this.pitcherPlants.push(plant);
        }
        for(let i=0;i<64;i++) {
            const p=this.freePlantPoint(0.55),plant=this.botanicals.createLivingPlant('pinguicula');
            plant.name='wild-butterwort';plant.position.set(p.x,0.1,p.z);
            plant.scale.setScalar(1+this.random()*0.6);this.root.add(plant);this.butterworts.push(plant);
        }
        for(let i=0;i<32;i++) {
            const z=this.southEdge+12+i*9,p=i<6?{x:this.trailX(z)+(i%2?2.4:-2.4),z}:this.freePlantPoint(0.65);
            const plant=this.botanicals.createLivingPlant('drosera');
            plant.name='wild-cape-sundew';plant.position.set(p.x,0.1,p.z);
            plant.scale.setScalar(0.95+this.random()*0.4);this.root.add(plant);this.sundews.push(plant);
        }
    }

    clearPlantSite(x,z,clearance) {
        return !this.trunks.some(t=>Math.hypot(t.x-x,t.z-z)<t.radius+clearance);
    }

    freePlantPoint(clearance) {
        for(let i=0;i<100;i++) {
            const p=this.point(2);
            if(this.clearPlantSite(p.x,p.z,clearance))return p;
        }
        return {x:this.trailX(this.center.y)+2.4,z:this.center.y};
    }

    buildMist() {
        for (let i = 0; i < 220; i++) {
            const angle = this.random() * Math.PI * 2, radius = Math.sqrt(this.random()) * 0.8;
            const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
                map: this.botanicals.mistTexture, color: 0xa0b5aa, transparent: true,
                opacity: 0.18, depthWrite: false
            }));
            const x = this.center.x+Math.cos(angle) * radius * this.radii.x;
            const z = this.center.y + Math.sin(angle) * radius * this.radii.y;
            sprite.name = 'local-jungle-mist';
            sprite.userData = { x, z, y: 0.8 + this.random() * 6.5, phase: i * 2.39996 };
            sprite.scale.set(16 + this.random() * 5, 5 + this.random() * 3, 1);
            this.root.add(sprite);
            this.mist.push(sprite);
        }
    }

    fogAmount(position) {
        const y = position.y - this.root.position.y;
        if (y < -0.5 || y > 58) return 0;
        const x = (position.x - this.root.position.x - this.center.x) / this.radii.x;
        const z = (position.z - this.root.position.z - this.center.y) / this.radii.y;
        const depth = THREE.MathUtils.clamp((1 - Math.hypot(x, z)) / 0.15, 0, 1);
        return depth * depth * (3 - 2 * depth) * (1-THREE.MathUtils.smoothstep(y,30,58));
    }

    update(visible = true, cameraPosition = null) {
        this.root.visible = visible;
        if(cameraPosition) {
            const local=cameraPosition.clone().sub(this.root.position);
            const distance=this.fogAmount(cameraPosition)>0.1?32:70;
            for(const patch of this.patches.values()) {
                patch.visible=patch.userData.center.distanceToSquared(local)<distance*distance;
            }
            for(const chunk of this.detailChunks) {
                chunk.group.visible=Math.hypot(chunk.x-local.x,chunk.z-local.z)<distance;
            }
            // Fine detail beyond the dense fog cannot be seen; don't spend draw calls on it.
            for(const plant of [...this.pitcherPlants,...this.butterworts,...this.sundews]) {
                plant.visible=plant.position.distanceToSquared(local)<24*24;
            }
        }
        const time = (performance.now() - this.startedAt) / 1000;
        for (const sprite of this.mist) {
            const { x, y, z, phase } = sprite.userData;
            sprite.position.set(x + Math.sin(time * 0.12 + phase) * 1.8,
                y + Math.sin(time * 0.2 + phase) * 0.3, z + Math.cos(time * 0.1 + phase) * 1.8);
            sprite.material.opacity = 0.16 + Math.sin(time * 0.3 + phase) * 0.04;
            sprite.material.rotation = Math.sin(time * 0.07 + phase) * 0.25;
        }
        const updateGrowth=performance.now()-this.lastGrowthMeshUpdate>=220;
        if(updateGrowth)this.lastGrowthMeshUpdate=performance.now();
        for (const shoot of this.shoots) {
            const nearby=!cameraPosition||shoot.mesh.getWorldPosition(new THREE.Vector3()).distanceToSquared(cameraPosition)<28*28;
            shoot.mesh.visible=visible&&nearby;if(!nearby||!visible||!updateGrowth||shoot.done)continue;
            let done=true;
            for(const record of shoot.records) {
                const growth=THREE.MathUtils.clamp((time+14-shoot.delay-record.delay)/shoot.duration,0,1);
                this.unfurlFern(record,growth);if(growth<1)done=false;
            }
            if(done){this.botanicals.batchMeshes(shoot.mesh);shoot.done=true;shoot.records=[];}
        }
        for(const shoot of this.leafShoots) {
            const nearby=!cameraPosition||shoot.root.getWorldPosition(new THREE.Vector3()).distanceToSquared(cameraPosition)<28*28;
            shoot.root.visible=visible&&nearby;if(!nearby||!visible||!updateGrowth||shoot.done)continue;
            const growth=THREE.MathUtils.clamp((time+10-shoot.delay)/90,0,1),opening=THREE.MathUtils.smoothstep(growth,.3,1);
            shoot.stem.scale.y=.35+.65*growth;shoot.stem.position.y=shoot.height*shoot.stem.scale.y/2;
            shoot.blade.position.y=shoot.height*shoot.stem.scale.y;shoot.blade.rotation.x=-(1-opening)*.9;
            const p=shoot.blade.geometry.attributes.position,fold=(1-opening)*1.4;
            for(let i=0;i<p.count;i++) {
                const x=shoot.positions[i*3];p.setXYZ(i,x*Math.cos(fold),shoot.positions[i*3+1]+Math.abs(x)*Math.sin(fold),
                    shoot.positions[i*3+2]*(.35+.65*growth));
            }
            p.needsUpdate=true;shoot.blade.geometry.computeVertexNormals();shoot.blade.material=growth===1?this.materials.leaf:this.materials.fresh;
            if(growth===1)shoot.done=true;
        }
    }
}
