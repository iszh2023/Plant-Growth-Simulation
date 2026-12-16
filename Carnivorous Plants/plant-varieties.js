// Botanical references: NParks 'Miranda', California Carnivores 'St Gaya',
// Pearl River Exotics N. hamata, RHS Pinguicula, and Kew/Harvard Sarracenia flowers.
// Flowers are genus-specific: Nepenthes racemes, violet butterwort blooms,
// white flytrap clusters, and nodding Sarracenia flowers, not sunflower heads.
class PlantVarieties {
    constructor(garden) {
        this.garden = garden;
        this.labels = { dionaea: 'Venus flytrap', nepenthes: 'Nepenthes', sarracenia: 'Sarracenia',
            gaya: "Nepenthes St Gaya", miranda: 'Nepenthes Miranda', hamata: 'Nepenthes hamata',
            pinguicula: 'Butterwort', drosera: 'Cape sundew', purpurea:'Sarracenia purpurea',
            cephalotus:'Cephalotus follicularis',darlingtonia:'Darlingtonia californica' };
        const material = (color, roughness = 0.65) => new THREE.MeshStandardMaterial({
            color, roughness, side: THREE.DoubleSide
        });
        this.materials = { butter: material(0xa5c96a, 0.38), edge: material(0xc0919a, 0.4),
            dew: material(0xe2f1dd, 0.08), purple: material(0x9e5bc5), throat: material(0xe6d8ed),
            white: material(0xf4eee1), burgundy: material(0x853449), bronze: material(0x935849),
            black: material(0x161415, 0.35), redRim: material(0x962b42, 0.35),
            green: material(0x648747), pollen: material(0xb2ba79),
            tentacle: material(0xa62f45,0.4), sundewLeaf: material(0x75a541,0.5), sundewPink:material(0xd868aa),
            sundewDew: new THREE.MeshStandardMaterial({color:0xe1fcf4,emissive:0x153329,
                roughness:0.08,metalness:0.18}) };
        this.styles = {};
        for (const species of ['gaya', 'miranda', 'hamata']) {
            this.styles[species] = { size: species === 'miranda' ? 2 : 1,
                body: new THREE.MeshStandardMaterial({ map: this.pitcherTexture(species), roughness: 0.5,
                    side: THREE.DoubleSide }),
                rim: species === 'hamata' ? this.materials.black : this.materials.redRim };
        }
        const hook = new THREE.Shape();
        // Raised ribs arch above the rim, then hook inward into the pitcher mouth.
        hook.moveTo(0.018,-0.015);hook.lineTo(0.015,0.015);
        hook.quadraticCurveTo(-0.015,0.095,-0.05,0.085);
        hook.quadraticCurveTo(-0.105,0.085,-0.105,0.005);
        hook.lineTo(-0.10,-0.055);hook.lineTo(-0.08,0.005);
        hook.quadraticCurveTo(-0.075,0.055,-0.045,0.055);
        hook.quadraticCurveTo(-0.02,0.055,-0.012,0.005);
        hook.lineTo(-0.012,-0.015);hook.closePath();
        hook.closePath();
        this.hamataTooth = new THREE.ExtrudeGeometry(hook, { depth: 0.014, bevelEnabled: false, curveSegments: 6, steps: 1 });
        this.hamataTooth.translate(0, 0, -0.007);
    }

    size(species) { return this.styles[species] ? this.styles[species].size : 1; }

    pitcherTexture(species) {
        const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 512;
        const ctx = canvas.getContext('2d'), gradient = ctx.createLinearGradient(0, 0, 0, 512);
        gradient.addColorStop(0, species === 'hamata' ? '#82985a' : '#e2c785');
        gradient.addColorStop(0.5, species === 'gaya' ? '#b1ad67' : '#b9bd74');
        gradient.addColorStop(1, species === 'hamata' ? '#53664a' : '#8f9b53');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, 256, 512);
        let seed = 47231;
        const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
        ctx.fillStyle = species === 'hamata' ? '#251c2c' : '#94233b';
        for (let i = 0; i < 370; i++) {
            const x = random() * 256, y = random() * 512, radius = 1.4 + random() * 3.8;
            ctx.beginPath(); ctx.ellipse(x, y, radius, radius * (1.3 + random()), random() * 0.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = species === 'hamata' ? 'rgba(38,22,40,.45)' : 'rgba(142,38,49,.25)';
        for (let i = 0; i < 25; i++) {
            ctx.beginPath(); ctx.moveTo(i * 11, 0); ctx.bezierCurveTo(i * 11 - 4, 150, i * 11 + 5, 350, i * 11, 512); ctx.stroke();
        }
        return new THREE.CanvasTexture(canvas);
    }

    butterwortLeaf(index, lengthOverride = null) {
        if(this.garden.botanical)return this.garden.botanical.butterwortLeaf(index,lengthOverride);
        const group = new THREE.Group();
        group.rotation.y = index * 2.39996;
        const length = lengthOverride === null ? 0.38 + index % 3 * 0.08 : lengthOverride;
        const leaf = this.garden.mesh(new THREE.SphereGeometry(1, 12, 6), this.materials.edge,
            group, 0, 0.045, length * 0.45);
        leaf.scale.set(length * 0.38, 0.045, length * 0.53);
        const inner = this.garden.mesh(new THREE.SphereGeometry(1, 12, 6), this.materials.butter,
            group, 0, 0.06, length * 0.43);
        inner.scale.set(length * 0.34, 0.037, length * 0.49);
        for (let i = 0; i < 2; i++) {
            this.garden.mesh(new THREE.SphereGeometry(0.012, 5, 4), this.materials.dew, group,
                (i ? 1 : -1) * length * 0.13, 0.095, length * (0.35 + i * 0.2));
        }
        this.garden.batchMeshes(group);
        group.userData.feedingPoint=new THREE.Vector3(0,0.115,length*0.48);
        return group;
    }

    butterwort() {
        if(this.garden.botanical)return this.garden.botanical.butterwort();
        const plant = new THREE.Group(); plant.name = 'pinguicula-butterwort';
        for (let i = 0; i < 9; i++) plant.add(this.butterwortLeaf(i));
        return plant;
    }

    // Cape sundew: strap leaves on green petioles, red glands and glistening mucilage.
    // https://animals.sandiegozoo.org/plants/sundew
    sundewLeaf(index,length=0.7) {
        const root=new THREE.Group();root.rotation.y=index*2.39996;
        root.name='dew-covered-sundew-leaf';
        this.garden.beam(root,new THREE.Vector3(0,0.025,0),new THREE.Vector3(0,0.09,0.22),
            0.018,this.materials.sundewLeaf);
        const joints=[],step=length/6;
        let parent=root;
        for(let i=0;i<6;i++) {
            const joint=new THREE.Group();joint.position.set(0,i===0?0.09:0,i===0?0.22:step);
            parent.add(joint);joints.push(joint);parent=joint;
            const width=0.048+Math.sin((i+0.5)/6*Math.PI)*0.018;
            const startWidth=0.048+Math.sin(i/6*Math.PI)*0.018;
            const endWidth=i===5?0.018:0.048+Math.sin((i+1)/6*Math.PI)*0.018;
            // Continuous, slightly ridged strap, not a string of round leaflets.
            const blade=new THREE.BufferGeometry();
            blade.setAttribute('position',new THREE.Float32BufferAttribute([
                -startWidth,0,0, 0,0.009,0, startWidth,0,0,
                -endWidth,0,step, 0,0.009,step, endWidth,0,step
            ],3));
            blade.setIndex([0,3,1,1,3,4,1,4,2,2,4,5]);blade.computeVertexNormals();
            this.garden.mesh(blade,this.materials.sundewLeaf,joint);
            for(let hair=0;hair<5;hair++) {
                const side=hair%2?-1:1,z=step*(0.15+hair*0.17),x=hair===4?0:side*width*0.82;
                const tip=new THREE.Vector3(x+(hair===4?0:side*0.027),0.055+(hair%3)*0.012,z);
                this.garden.beam(joint,new THREE.Vector3(x,0.008,z),tip,0.004,this.materials.tentacle);
                this.garden.mesh(new THREE.SphereGeometry(0.012,6,4),this.materials.sundewDew,joint,tip.x,tip.y,tip.z);
            }
            this.garden.batchMeshes(joint);
        }
        const preyAnchor=new THREE.Group();joints[2].add(preyAnchor);preyAnchor.position.set(0,0.07,step*0.5);
        root.growthParts={curlJoints:joints,preyAnchor};root.userData.sundewLength=length;
        return root;
    }

    sundew() {
        const plant=new THREE.Group();plant.name='drosera-capensis-sundew';
        for(let i=0;i<7;i++) {
            const leaf=this.sundewLeaf(i,0.62+(i%3)*0.055);
            this.garden.batchMeshes(leaf);delete leaf.growthParts;plant.add(leaf);
        }
        return plant;
    }

    petal(parent, material, x, y, z, width, length, angle = 0) {
        const petal = this.garden.mesh(new THREE.SphereGeometry(1, 10, 6), material, parent, x, y, z);
        petal.scale.set(width, length, 0.018); petal.rotation.z = angle;
        return petal;
    }

    removeFlower(plant) {
        const flower=plant.flower;
        if(!flower)return;
        flower.root.parent?.remove(flower.root);
        flower.root.traverse(object=>{if(object.isMesh)object.geometry.dispose();});
        flower.witheredMaterials?.forEach(material=>material.dispose());
        plant.flower=null;
    }

    sproutFlower(plant, now) {
        this.removeFlower(plant);
        const species = plant.userData.growthSpecies, root = new THREE.Group(), bloom = new THREE.Group();
        root.name = species + '-flower-stalk';
        const height = species === 'pinguicula' ? 0.95 : species === 'drosera' ? 1.55 : species === 'dionaea' ? 1.25 :
            species === 'darlingtonia' ? 1.8 : species === 'cephalotus' ? 1.1 : species === 'purpurea' ? 1.3 : species === 'sarracenia' ? 1.9 : .8;
        this.garden.beam(root, new THREE.Vector3(), new THREE.Vector3(0.035, height, 0),
            0.012, this.materials.green);
        if(species==='darlingtonia')for(let i=0;i<9;i++) {
            const bract=this.garden.leaf(.075,.014,.015,root);
            bract.position.set(.035*i/10,height*(.15+i*.08),0);bract.rotation.set(-.7,i*2.4,0);
        }
        bloom.position.set(0.035, height, 0); root.add(bloom);
        if(this.garden.exotics.isSpecies(species)) {
            this.garden.exotics.bloom(species,bloom);
        } else if(['cephalotus','darlingtonia'].includes(species)) {
            this.garden.temperate.bloom(species,bloom);
        } else if(species==='pinguicula'&&this.garden.botanical) {
            this.garden.botanical.butterwortBloom(bloom);
        } else if (species === 'pinguicula') {
            // A spurred, five-lobed violet flower, with two upper and three lower lobes.
            const lobes = [[-0.09,0.09,0.5],[0.09,0.09,-0.5],[-0.13,-0.07,-0.7],[0,-0.13,0],[0.13,-0.07,0.7]];
            for (const [x,y,a] of lobes) this.petal(bloom,this.materials.purple,x,y,0.09,0.075,0.105,a);
            this.petal(bloom,this.materials.throat,0,-0.01,0.11,0.045,0.06);
            this.garden.beam(bloom,new THREE.Vector3(0,0,0),new THREE.Vector3(0,-0.04,-0.2),0.025,this.materials.purple);
        } else if (species === 'drosera') {
            // Pink, five-petalled flowers held high above the sticky leaf rosette.
            this.garden.beam(bloom,new THREE.Vector3(0,-0.2,0),new THREE.Vector3(0.16,0.06,0),0.009,this.materials.green);
            for(let p=0;p<5;p++) {
                const a=p/5*Math.PI*2;
                this.petal(bloom,this.materials.sundewPink,Math.sin(a)*0.085,Math.cos(a)*0.085,0.02,0.065,0.09,-a);
            }
            this.garden.mesh(new THREE.SphereGeometry(0.035,8,5),this.materials.pollen,bloom,0,0,0.045);
            for(let i=0;i<3;i++)this.garden.mesh(new THREE.SphereGeometry(0.035-i*0.005,7,5),
                this.materials.green,bloom,0.11+i*0.05,0.03-i*0.045,0);
        } else if (species === 'dionaea') {
            for (let flower = 0; flower < 4; flower++) {
                const a = flower * 2.4, head = new THREE.Group();
                head.position.set(Math.sin(a)*0.15,flower%2*0.06,Math.cos(a)*0.15);
                head.rotation.x = -Math.PI/2; bloom.add(head);
                for (let p=0;p<5;p++) {
                    const angle=p/5*Math.PI*2;
                    this.petal(head,this.materials.white,Math.sin(angle)*0.07,Math.cos(angle)*0.07,0,0.045,0.075,-angle);
                }
                this.garden.mesh(new THREE.SphereGeometry(0.028,8,5),this.materials.pollen,head,0,0,0.015);
            }
        } else if (['sarracenia','purpurea'].includes(species)&&this.garden.botanical) {
            this.garden.botanical.sarraceniaBloom(bloom);
        } else if (species === 'sarracenia') {
            this.garden.beam(bloom,new THREE.Vector3(),new THREE.Vector3(0,-0.12,0.2),0.012,this.materials.green);
            for (let p=0;p<5;p++) {
                const angle=p/5*Math.PI*2;
                const petal=this.petal(bloom,this.materials.burgundy,Math.sin(angle)*0.12,-0.24,0.2+Math.cos(angle)*0.12,
                    0.09,0.19,Math.sin(angle)*0.3);
                petal.rotation.y=angle;
            }
            const umbrella=this.garden.mesh(new THREE.ConeGeometry(0.2,0.08,5),this.materials.green,bloom,0,-0.27,0.2);
            umbrella.rotation.z=Math.PI;
        } else {
            // Nepenthes have a slender raceme of tiny flowers, not a single large petalled head.
            this.garden.beam(bloom,new THREE.Vector3(0,-0.5,0),new THREE.Vector3(0,0.08,0),0.009,this.materials.bronze);
            for (let f=0;f<24;f++) {
                const a=f*2.39996,y=-0.48+f*0.023,reach=0.08+Math.sin(f/24*Math.PI)*0.06;
                const end=new THREE.Vector3(Math.sin(a)*reach,y,Math.cos(a)*reach);
                this.garden.beam(bloom,new THREE.Vector3(0,y-0.025,0),end,0.005,this.materials.bronze);
                for (let p=0;p<4;p++) {
                    const angle=p/4*Math.PI*2;
                    this.petal(bloom,this.materials.burgundy,end.x+Math.sin(angle)*0.025,end.y+Math.cos(angle)*0.025,
                        end.z,0.018,0.025,-angle);
                }
                this.garden.mesh(new THREE.SphereGeometry(0.015,6,4),this.materials.pollen,bloom,end.x,end.y,end.z+0.015);
            }
        }
        // Each flower owns its materials from the start. Batching must preserve these
        // references so visible petals, including mature flowers, fade every frame.
        const clones=new Map(),colors=new Map();
        root.traverse(object=>{
            if(!object.isMesh)return;
            if(!clones.has(object.material)) {
                const copy=object.material.clone();clones.set(object.material,copy);colors.set(copy,copy.color.clone());
            }
            object.material=clones.get(object.material);
        });
        plant.add(root);
        plant.flower = { root, bloom, startedAt: now, bloomAt: now+5000, blackAt: now+15000,
            tipOffset: new THREE.Vector3(0.035,height,0), done: false, seedReady: false,
            witheredMaterials:new Set(clones.values()),colors };
        plant.userData.flowerType = this.garden.exotics.isSpecies(species)?species+'-inflorescence':species === 'cephalotus' ? 'six-sepal-no-petals' : species === 'darlingtonia' ? 'nodding-green-maroon-lantern' : species === 'pinguicula' ? 'violet-spurred' : species === 'dionaea' ?
            'white-five-petal-cluster' : species === 'drosera' ? 'pink-five-petal-sundew' :
                ['sarracenia','purpurea'].includes(species) ? 'nodding-five-sepal-umbrella' : 'nepenthes-raceme';
        this.updateFlower(plant,now);
    }

    updateFlower(plant, now) {
        const flower=plant.flower;
        if (!flower) return;
        const wiltAt=flower.blackAt+60000;
        if(now>=wiltAt) {
            flower.seedReady=false;flower.wilted=true;
            flower.root.rotation.z=THREE.MathUtils.smoothstep(now,wiltAt,wiltAt+5000)*1.25;
            flower.root.scale.y=Math.max(.08,1-(now-wiltAt)/8000);
            if(now>=wiltAt+8000)this.removeFlower(plant);
            return;
        }
        if(!flower.done) {
            const t=THREE.MathUtils.clamp((now-flower.startedAt)/5000,0,1);
            flower.root.scale.y=0.02+0.98*t;
            flower.bloom.scale.setScalar(0.04+0.96*THREE.MathUtils.smoothstep(t,0.4,1));
            if(t===1){
                const oldGeometry=new Set();
                flower.root.traverse(o=>{if(o.isMesh)oldGeometry.add(o.geometry);});
                this.garden.batchMeshes(flower.root);
                oldGeometry.forEach(geometry=>geometry.dispose());flower.done=true;
            }
        }
        const fade=THREE.MathUtils.smoothstep(now,flower.bloomAt,flower.blackAt);
        const black=new THREE.Color(0x100d12);
        for(const [material,original] of flower.colors) {
            if(fade===1)material.color.copy(black);
            else material.color.lerpColors(original,black,fade);
            material.roughness=0.65+fade*0.3;
        }
        flower.root.userData.witherProgress=fade;
        if(now>=flower.blackAt) {
            flower.seedReady=true;flower.root.name='black-seed-ready-flower';
        }
    }
}
