// The lower world's retail shop, customer service and shipping business.
class LowerMarket {
    constructor(scene, camera, botanicals, center, floorY, radius) {
        this.scene = scene;
        this.camera = camera;
        this.botanicals = botanicals;
        this.root = new THREE.Group();
        this.root.name = 'Lower Plant Market';
        this.root.position.set(center.x, floorY, center.z);
        scene.add(this.root);
        this.radius = radius;
        this.colliders = [];
        this.buildings = [];
        this.stock = [];
        this.inventory = { dionaea: 0, nepenthes: 0, sarracenia: 0, gaya: 0, miranda: 0, hamata: 0, pinguicula: 0, drosera: 0, purpurea:0,cephalotus:0,darlingtonia:0 };
        this.balanceCents = Math.round(Number(document.getElementById('money-amount').textContent) * 100) || 0;
        this.catalog = {
            dionaea: { name: 'Venus flytrap', price: 2500 },
            nepenthes: { name: 'Nepenthes pitcher', price: 5500 },
            sarracenia: { name: 'Sarracenia pitcher', price: 4000 },
            gaya: { name: 'St Gaya', price: 2500 }, miranda: { name: 'Miranda', price: 3000 },
            hamata: { name: 'Hamata', price: 20000 }, pinguicula: { name: 'Butterwort', price: 2000 },
            drosera: { name: 'Cape sundew', price: 1500 }, purpurea:{name:'Sarracenia purpurea',price:2500},
            cephalotus:{name:'Cephalotus',price:3500},darlingtonia:{name:'Darlingtonia',price:3500}
        };
        this.saleCaps={hamata:30000,gaya:7500,miranda:10000,drosera:4500,darlingtonia:10000,
            sarracenia:7500,purpurea:7500,dionaea:2500,nepenthes:5000};
        this.nurserySpecies=Object.keys(this.catalog);
        Object.assign(this.catalog,{fern:{name:'Tropical fern',price:1200},monstera:{name:'Monstera',price:1800},
            palm:{name:'Rainforest palm',price:3500},bromeliad:{name:'Bromeliad',price:2000}});
        for(const entry of Object.values(this.catalog))entry.buyPrice=Math.round(entry.price*.85*(window.nurseryDifficulty?.purchase||1)/100)*100;
        this.placedPots=[];this.plantingTables=[];this.overflowTables=[];
        this.held = null;
        this.nurseryStock=[];this.soldCount=0;this.seedOfferIndex=0;
        this.wasInsideBusiness=false;this.wasInsideShop=false;
        this.active = false;
        this.lastUpdate = performance.now();
        this.noticeUntil = 0;
        this.lastExitNotice = 0;
        this.hud = document.getElementById('market-hud');
        this.status = document.getElementById('market-status');
        this.prompt = document.getElementById('market-prompt');
        this.dialogue = document.getElementById('market-dialogue');
        // Extra floor area for twelve glass rooms and a clear entrance foyer.
        this.shop = this.createBuilding(-22, -44, 48, 62, 'ROOT & TRAP · BOTANICAL DEPARTMENT STORE', 0x59765c);
        const {x,z,width,depth}=NurseryLayout.workplace;
        this.workplace = this.createBuilding(x, z, width, depth, 'YOUR PLANT NURSERY', 0x577985, true);
        this.buildShop();
        this.buildWorkplace();
        this.backup=new BackupGreenhouse(this);
        this.buildOverflow();
        this.buildPlaza();
        this.updateWallet();
    }

    money(cents) { return Number((cents / 100).toFixed(2)) + ' coins'; }

    mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
        return this.botanicals.mesh(geometry, material, parent, x, y, z);
    }

    box(x, y, z, width, height, depth, material, solid = true, parent = this.root) {
        const mesh = this.mesh(new THREE.BoxGeometry(width, height, depth), material, parent, x, y, z);
        if(solid){
            mesh.impactCollider=new THREE.Box3(
                new THREE.Vector3(x-width/2,y-height/2,z-depth/2),
                new THREE.Vector3(x+width/2,y+height/2,z+depth/2)
            );
            this.colliders.push(mesh.impactCollider);
        }
        return mesh;
    }

    sign(text, x, y, z, width = 8, color = '#eaf3e4', background = '#203c32') {
        const canvas = document.createElement('canvas');
        canvas.width = 768; canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = background; ctx.fillRect(0, 0, 768, 128);
        ctx.strokeStyle = '#b4c8a7'; ctx.lineWidth = 5; ctx.strokeRect(4, 4, 760, 120);
        ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = 'bold 32px sans-serif';
        ctx.fillText(text, 384, 64, 730);
        // Mounted signs are real panels, not billboards that swivel toward the player.
        const sprite = new THREE.Mesh(new THREE.PlaneGeometry(width,width/6),new THREE.MeshStandardMaterial({
            map: new THREE.CanvasTexture(canvas), roughness:.8, side:THREE.DoubleSide
        }));
        sprite.position.set(x, y, z);
        this.root.add(sprite);
        return sprite;
    }

    createBuilding(x, z, width, depth, title, color, open = false) {
        const wall = new THREE.MeshStandardMaterial({ color: 0xc0c5b8, roughness: 0.82 });
        const trim = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
        const glass = new THREE.MeshStandardMaterial({
            color: 0x8ab7b5, transparent: true, opacity: 0.27, roughness: 0.11, metalness: .18,
            side: THREE.DoubleSide, depthWrite: false
        });
        glass.userData.breakableGlass=true;
        const {eaveHeight:height,roofRise:rise}=NurseryLayout.workplace;
        const front = z + depth / 2, doorWidth = 3.2, doorHeight = 3.5;
        for(const side of [-1,1]) {
            this.box(x+side*width/2,.55,z,.25,1.1,depth,wall);
            this.box(x+side*width/2,3.2,z,.18,4.2,depth,glass);
            for(let p=-depth/2;p<=depth/2+.01;p+=depth/6)this.box(x+side*width/2,2.8,z+p,.14,5.5,.14,trim,false);
        }
        this.box(x,.55,z-depth/2,width,1.1,.25,wall);
        this.box(x,3.2,z-depth/2,width,4.2,.18,glass);
        for(let p=-width/2;p<=width/2+.01;p+=width/8)this.box(x+p,2.8,z-depth/2,.14,5.5,.14,trim,false);
        const sideWidth = (width - doorWidth) / 2;
        for (const side of [-1, 1]) {
            const px = x + side * (doorWidth / 2 + sideWidth / 2);
            this.box(px, 0.5, front, sideWidth, 1, 0.25, trim);
            this.box(px, 2.6, front, sideWidth, 3.2, 0.18, glass);
            this.box(px, 4.85, front, sideWidth, 1.3, 0.25, trim);
        }
        this.box(x, doorHeight + (height - doorHeight) / 2, front,
            doorWidth, height - doorHeight, 0.25, trim);
        const slope=Math.atan2(rise,width/2);
        for(const side of [-1,1]) {
            const roof=this.box(x+side*width/4,height+rise/2,z,Math.hypot(width/2,rise)+.2,.12,depth+.5,glass,false);
            roof.rotation.z=-side*slope;
            this.box(x+side*width/2,5.45,z,.2,.2,depth+.4,trim,false);
        }
        for(const end of [-1,1]) {
            const gable=new THREE.Shape();gable.moveTo(-width/2,0);gable.lineTo(width/2,0);gable.lineTo(0,rise);gable.closePath();
            this.mesh(new THREE.ShapeGeometry(gable),glass,this.root,x,height,z+end*depth/2);
            this.box(x,5.43,z+end*depth/2,width,.16,.16,trim,false);
            this.colliders.push(new THREE.Box3(new THREE.Vector3(x-width/2,height,z+end*depth/2-.09),new THREE.Vector3(x+width/2,height+rise,z+end*depth/2+.09)));
        }
        for(let p=-depth/2;p<=depth/2+.01;p+=depth/8)for(const side of [-1,1])
            this.botanicals.beam(this.root,new THREE.Vector3(x+side*width/2,height,z+p),new THREE.Vector3(x,height+rise,z+p),.065,trim);
        this.box(x,height+rise,z,.13,.16,depth+.5,trim,false);
        for(let i=0;i<24;i++) {
            const left=-width/2+i*width/24,right=left+width/24;
            const low=height+rise*(1-Math.max(Math.abs(left),Math.abs(right))/(width/2));
            const high=height+rise*(1-Math.min(Math.abs(left),Math.abs(right))/(width/2));
            this.colliders.push(new THREE.Box3(new THREE.Vector3(x+left,low-.08,z-depth/2),new THREE.Vector3(x+right,high+.08,z+depth/2)));
        }
        const tiles=document.createElement('canvas');tiles.width=tiles.height=128;
        const tile=tiles.getContext('2d');tile.fillStyle='#c0c2b5';tile.fillRect(0,0,128,128);
        tile.strokeStyle='#929b90';tile.lineWidth=2;tile.strokeRect(1,1,126,126);
        for(let i=0;i<90;i++){tile.fillStyle='rgba(90,103,94,.08)';tile.fillRect(Math.random()*128,Math.random()*128,1,1);}
        const tileMap=new THREE.CanvasTexture(tiles);tileMap.wrapS=tileMap.wrapT=THREE.RepeatWrapping;tileMap.repeat.set(width/1.8,depth/1.8);
        const floor = this.box(x, 0.015, z, width, 0.03, depth,
            new THREE.MeshStandardMaterial({ map:tileMap, roughness: .86 }), false);
        floor.receiveShadow = true;
        const doorPivot = new THREE.Group();
        doorPivot.position.set(x - doorWidth / 2, 0, front + 0.05);
        this.root.add(doorPivot);
        const doorLeaf = new THREE.Group();
        doorPivot.add(doorLeaf);
        this.mesh(new THREE.BoxGeometry(doorWidth-.2,.75,.16),trim,doorLeaf,doorWidth/2,.4,0);
        this.mesh(new THREE.BoxGeometry(doorWidth-.24,doorHeight-.85,.12),glass,doorLeaf,doorWidth/2,2.08,0);
        for(const side of [0,doorWidth])this.mesh(new THREE.BoxGeometry(.12,doorHeight,.18),trim,doorLeaf,side,doorHeight/2,0);
        for(const y of [.08,.8,doorHeight])this.mesh(new THREE.BoxGeometry(doorWidth,.12,.18),trim,doorLeaf,doorWidth/2,y,0);
        this.mesh(new THREE.SphereGeometry(0.09, 8, 6), this.botanicals.materials.rim,
            doorLeaf, doorWidth - 0.25, 1.4, 0.17);
        const building = {
            x, z, width, depth, front, doorWidth, doorHeight, doorPivot, doorLeaf,
            open, angle: open ? -Math.PI / 2 : 0, doorBox: new THREE.Box3()
        };
        doorPivot.rotation.y = building.angle;
        // Door bounds are stored in lower-world coordinates, like the wall bounds.
        this.updateDoorBox(building);
        this.buildings.push(building);
        this.sign(title, x, 4.85, front + 0.25, Math.min(width - 1,14));
        return building;
    }

    updateDoorBox(building) {
        this.root.updateMatrixWorld(true);
        building.doorBox.setFromObject(building.doorLeaf);
        building.doorBox.translate(this.root.position.clone().negate());
    }

    makePlant(species,options={}) {
        const group = new THREE.Group();
        group.name = 'shop-plant-' + species;
        this.mesh(new THREE.CylinderGeometry(0.35, 0.26, 0.42, 16),
            this.botanicals.materials.pot, group, 0, 0.21, 0);
        const soil = this.mesh(new THREE.CircleGeometry(0.31, 16),
            this.botanicals.materials.soil, group, 0, 0.42, 0);
        soil.rotation.x = -Math.PI / 2;
        this.botanicals.batchMeshes(group);
        const plant = this.botanicals.createLivingPlant(species,options);
        plant.position.y = 0.42; group.add(plant);
        group.userData.pottedPlant=plant;group.userData.species=species;
        return group;
    }

    npc(name, x, z, shirtColor = 0x5a8291) {
        const person = new THREE.Group();
        person.position.set(x, 0, z); person.name = name;
        const skin = new THREE.MeshStandardMaterial({ color: 0xc28e6d, roughness: 0.8 });
        const shirt = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.9 });
        const trousers = new THREE.MeshStandardMaterial({ color: 0x35444d, roughness: 0.95 });
        this.mesh(new THREE.SphereGeometry(0.23, 10, 8), skin, person, 0, 1.55, 0);
        this.mesh(new THREE.BoxGeometry(0.52, 0.66, 0.32), shirt, person, 0, 1.02, 0);
        for (const side of [-1, 1]) {
            this.mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.62, 6), skin,
                person, side * 0.34, 1, 0);
            this.mesh(new THREE.BoxGeometry(0.17, 0.72, 0.22), trousers,
                person, side * 0.15, 0.36, 0);
        }
        this.botanicals.batchMeshes(person);
        this.root.add(person);
        return person;
    }

    buildShop() {
        this.departmentStore=new NurseryShop(this);this.departmentStore.build();
    }

    restock(slot) {
        const cloneBaby=slot.profile?.baby&&!slot.profile?.seedGrown&&this.propagation;
        const model = cloneBaby?this.propagation.makeClone(slot.species,performance.now()).model:this.makePlant(slot.species,{seedling:Boolean(slot.profile?.baby)});
        if(cloneBaby){const plant=model.userData.pottedPlant;plant.userData.owned=false;plant.userData.propagationLocked=false;plant.userData.propagationStage='growing';}
        model.position.copy(slot.home);
        model.scale.setScalar(slot.displayScale||0.8);
        this.root.add(model);
        slot.item = { slot, species: slot.species, model, state: 'shelf' };
        slot.restockAt = 0;
        if(this.departmentStore?.initialized)this.departmentStore.configure(model.userData.pottedPlant,slot,true);
    }

    buildWorkplace() {
        const h = this.workplace, wood = this.botanicals.materials.wood;
        this.seedDesk = new THREE.Vector3(h.x-11,1,h.front-5);
        wood.userData.batProp=true;
        this.box(this.seedDesk.x,.6,this.seedDesk.z,3.6,1.2,1.4,wood);
        this.sign('SEED TRAYS • E',this.seedDesk.x,2.8,this.seedDesk.z,4.5);
        this.serviceDesk = new THREE.Vector3(h.x, 1, h.front - 5);
        this.box(h.x, 0.65, this.serviceDesk.z, 6, 1.3, 1.1, wood);
        this.buyer=this.npc('Nursery buyer',h.x,this.serviceDesk.z-1.4,0x60816a);
        this.sign('SELL MATURE PLANTS • E', h.x, 3.1, this.serviceDesk.z, 7);
        this.sign('ELEVEN SPECIES • DEDICATED GROWING BENCHES',h.x,4.5,h.z-19.5,13);
        const soilCanvas=document.createElement('canvas');soilCanvas.width=soilCanvas.height=128;
        const soilCtx=soilCanvas.getContext('2d');soilCtx.fillStyle='#513825';soilCtx.fillRect(0,0,128,128);
        for(let i=0;i<450;i++){soilCtx.fillStyle=i%5?'#795439':'#c4b79b';soilCtx.fillRect(Math.random()*128,Math.random()*128,1+Math.random()*3,1+Math.random()*2);}
        const mix=new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(soilCanvas),roughness:1});
        for(const [i,species] of this.nurserySpecies.entries()) {
            const x=h.x+(i%3-1)*10.5,z=h.z-16+Math.floor(i/3)*8;
            const table={species,x,z,y:1.08,levels:[1.08,3.08],width:8,depth:1.8,slots:[]};
            // Keep the first six slot indices/positions unchanged for old saves.
            for(const [tier,y] of table.levels.entries()) {
                this.box(x,y-.15,z,8,.18,1.8,wood);
                this.box(x,y-.045,z,7.8,.06,1.58,mix,false);
                for(const side of [-1,1])this.box(x,y+.02,z+side*.88,8,.2,.12,wood,false);
                for(let s=0;s<6;s++) {
                    const point=new THREE.Vector3(x-3.3+s*1.32,y,z+(tier ? .6 : 0)).add(this.root.position);
                    table.slots.push({point,tier,occupant:null,table});
                    const ring=this.mesh(new THREE.TorusGeometry(.32,.012,4,24),this.botanicals.materials.stone,this.root,point.x-this.root.position.x,y-.003,z);
                    ring.rotation.x=Math.PI/2;
                }
            }
            for(const side of [-1,1])for(const end of [-1,1])this.box(x+end*3.8,1.6,z+side*.74,.10,3.2,.10,this.botanicals.materials.frame,false);
            this.plantingTables.push(table);
            this.sign(this.catalog[species].name+' · 12 GROWING SLOTS · E: SOW',x,4.4,z-.95,6);
        }
        const trayMaterial=new THREE.MeshStandardMaterial({color:0xf0f2e9,roughness:.45});
        const trayProps=new THREE.Group();trayProps.position.copy(this.seedDesk);trayProps.position.y=1.23;this.root.add(trayProps);
        for(const side of [-1,1]) {
            this.mesh(new THREE.BoxGeometry(.55,.025,.38),trayMaterial,trayProps,side*.5,0,0);
            for(let s=0;s<18;s++)this.mesh(new THREE.SphereGeometry(.007,5,3),this.botanicals.materials.soil,trayProps,
                side*.5+Math.sin(s*8.3)*.22,.022,Math.cos(s*11.7)*.14);
        }
        this.botanicals.batchMeshes(trayProps);
    }

    buildOverflow() {
        const x=-this.root.position.x, front=-76;
        const width=28,depth=6,wood=this.botanicals.materials.wood;
        // Bench order and slot IDs are stable across the move into the backup greenhouse.
        for(let bench=0;bench<3;bench++) {
            const z=front-bench*12;
            this.box(x,.93,z,width,.18,depth,wood);
            this.box(x,1.035,z,width-.3,.06,depth-.3,this.botanicals.materials.soil,false);
            for(const side of [-1,1]) {
                this.box(x,1.1,z+side*depth/2,width,.18,.12,wood,false);
                this.box(x+side*width/2,1.1,z,.12,.18,depth,wood,false);
                for(let i=0;i<5;i++)this.box(x-width/2+1+i*(width-2)/4,.45,z+side*2.5,.16,.9,.16,this.botanicals.materials.frame,false);
            }
            const table={species:null,overflow:true,x,z,y:1.08,width,depth,slots:[]};
            const markers=new THREE.Group();this.root.add(markers);
            for(let row=0;row<3;row++)for(let col=0;col<14;col++) {
                const px=x-12.35+col*1.9,pz=z-1.8+row*1.8;
                const point=new THREE.Vector3(px,table.y,pz).add(this.root.position);
                table.slots.push({point,occupant:null,table});
                const ring=this.mesh(new THREE.TorusGeometry(.37,.018,5,16),this.botanicals.materials.stone,markers,px,1.077,pz);
                ring.rotation.x=Math.PI/2;
            }
            this.botanicals.batchMeshes(markers);
            this.overflowTables.push(table);
        }
        this.overflowCapacity=this.overflowTables.reduce((total,table)=>total+table.slots.length,0);
        this.sign('OVERFLOW NURSERY · 126 SLOTS',x,3.25,front+3.3,10);
        this.sign('AUTO-SELLS LARGEST ABOVE 63',x,2.1,front+3.3,7);
    }

    enforceOverflow() {
        const occupied=this.overflowTables.flatMap(table=>table.slots)
            .map(slot=>slot.occupant).filter(model=>model?.parent);
        this.overflowOccupancy=occupied.length;
        const excess=occupied.length-Math.floor(this.overflowCapacity/2);
        if(excess<=0)return;
        const plants=occupied.map(model=>({model,plant:model.userData.pottedPlant||model}))
            .filter(({plant})=>plant.growthState);
        const {camera}=this;
        for(const entry of plants) {
            entry.plant.updateWorldMatrix(true,true);
            const size=new THREE.Box3().setFromObject(entry.plant).getSize(new THREE.Vector3());
            entry.size=Math.max(size.x,size.y,size.z);
        }
        const sales=plants.sort((a,b)=>b.size-a.size).slice(0,excess);
        let credits=0;
        for(const {model,plant} of sales) {
            credits+=this.plantValue(plant);
            this.removeOwnedPlant(model);
        }
        if(!sales.length)return;
        this.overflowOccupancy-=sales.length;
        this.soldCount+=sales.length;this.credit(credits,'Overflow auto-sale');
        const message=sales.length+' largest '+(sales.length===1?'plant':'plants')+' cleared · '+this.money(credits)+' earned';
        if(camera.position.y<-8&&camera.position.y>-45)this.notify('Overflow auto-sale',message);
        else this.city?.notice('Overflow auto-sale',message);
    }

    removeOwnedPlant(model) {
        const plant=model.userData.pottedPlant||model;
        this.botanicals.vines?.detach(plant);
        for(const object of [model,plant]) {
            const slot=object.userData.tableSlot;
            if(slot?.occupant===model||slot?.occupant===plant)slot.occupant=null;
            delete object.userData.tableSlot;
        }
        this.placedPots=this.placedPots.filter(pot=>pot!==model);
        this.botanicals.pottedPlants=(this.botanicals.pottedPlants||[]).filter(pot=>pot!==model);
        if(this.seedSystem)this.seedSystem.planted=this.seedSystem.planted.filter(entry=>entry.plant!==plant);
        this.botanicals.livingPlants=this.botanicals.livingPlants.filter(p=>p!==plant);
        this.botanicals.growingPlants=this.botanicals.growingPlants.filter(state=>state.plant!==plant);
        const save=window.activeNurseryGame?.persistence,id=plant.userData.saveId;
        if(id&&!save?.base.has(id))save?.plants.delete(id);
        this.disposePlantModel(model);
    }

    isNurseryPosition(position) {
        return this.contains(this.workplace,position)||this.overflowTables.some(table=>
            Math.abs(position.x-table.x)<table.width/2+2&&Math.abs(position.z-table.z)<table.depth/2+2);
    }

    buildPlaza() {
        const paving = new THREE.MeshStandardMaterial({ color: 0x77856e, roughness: 1 });
        this.box(0, 0.025, 0, 135, 0.05, 5, paving, false);
        this.box(0, 0.026, -18, 5, 0.05, 110, paving, false);
        for (const building of this.buildings) {
            this.box(building.x, 0.03, -4, 3.6, 0.06, 18, paving, false);
        }
        this.nurseryWalkways=[[34,-4,55,4.3],[20,-8,4,6],[38,-7,6,6],[44,-7,2.5,7]];
        const promenade=new THREE.MeshStandardMaterial({color:0x8b9291,roughness:.97});
        for(const [x,z,w,d] of this.nurseryWalkways)this.box(x,.04,z,w,.075,d,promenade,false);
        const glow = new THREE.MeshBasicMaterial({ color: 0xd5f3d5 });
        for (let i = -2; i <= 2; i++) {
            for (const side of [-1, 1]) {
                this.mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.5, 6),
                    this.botanicals.materials.frame, this.root, i * 25, 1.75, side * 5);
                this.mesh(new THREE.SphereGeometry(0.3, 8, 6), glow, this.root,
                    i * 25, 3.5, side * 5);
            }
        }
    }

    localPosition() { return this.camera.position.clone().sub(this.root.position); }

    contains(building, point, padding = 0) {
        return Math.abs(point.x - building.x) < building.width / 2 - padding &&
            Math.abs(point.z - building.z) < building.depth / 2 - padding;
    }

    notify(speaker, message, duration = 6000) {
        this.dialogue.textContent = speaker + ': ' + message;
        this.dialogue.hidden = false;
        this.noticeUntil = performance.now() + duration;
    }

    updateWallet() {
        document.getElementById('money-amount').textContent = (this.balanceCents / 100).toFixed(2);
        // One spendable currency: one displayed coin is one dollar, not a second wallet.
        if (window.game) {
            window.game.playerInventory.money = this.balanceCents / 100;
            window.game.playerInventory.coins=this.balanceCents/100;
            if (window.game.gameData) {window.game.gameData.money=this.balanceCents/100;window.game.gameData.coins=this.balanceCents/100;}
        }
    }

    credit(cents,source) {
        if(!Number.isFinite(cents)||cents<=0)return;
        this.balanceCents+=Math.round(cents);this.updateWallet();
        if(this.rewards)this.rewards.showEarnings(cents/100,source);
    }

    price(cents) {return this.city?.admin?.enabled?0:cents;}

    spend(cents,{fixed=false}={}) {
        const price=fixed?cents:this.price(cents);
        if(this.balanceCents<price)return false;
        this.balanceCents-=price;this.updateWallet();return true;
    }

    hasUnpaidPlant() { return Boolean(this.held && !this.held.paid); }

    plantingTarget(species,count=3,anySpecies=false,allowOverflow=false) {
        this.camera.updateMatrixWorld(true);
        const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(),this.camera);
        const hits=[];
        for(const table of [...this.plantingTables,...(anySpecies||allowOverflow?this.overflowTables:[])])for(const y of table.levels||[table.y]) {
            const point=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-(this.root.position.y+y)),new THREE.Vector3());
            if(!point||point.distanceTo(this.camera.position)>5.5)continue;
            const local=point.clone().sub(this.root.position);
            if(Math.abs(local.x-table.x)>table.width/2+.15||Math.abs(local.z-table.z)>table.depth/2+.15)continue;
            hits.push({table,y,point,distance:point.distanceToSquared(this.camera.position)});
        }
        for(const {table,y,point} of hits.sort((a,b)=>a.distance-b.distance)) {
            if(!anySpecies&&!table.overflow&&species!==table.species)return {error:this.nurserySpecies.includes(species)?
                'Use the '+this.catalog[species].name+' bench, or the all-species overflow table for potted plants. Complimentary seeds need their matching table.':
                'Tropical foliage uses the all-species overflow table, or a clear floor. No carnivorous-species bench is needed.'};
            for(const slot of table.slots)if(slot.occupant?.isObject3D&&!slot.occupant.parent)slot.occupant=null;
            const slots=table.slots.filter(slot=>!slot.occupant&&Math.abs(slot.point.y-this.root.position.y-y)<.01).sort((a,b)=>a.point.distanceToSquared(point)-b.point.distanceToSquared(point));
            if(slots.length<count)return {error:'This shelf needs '+count+' empty marked spots. Aim at the other shelf for more room.'};
            return {table,slots:slots.slice(0,count)};
        }
        return null;
    }

    grabPlacedPlant() {
        if(this.held||this.bugs?.heldBug||this.seedSystem?.heldSeeds||this.propagation?.heldTray||this.city?.heldTool)return false;
        const forward=this.camera.getWorldDirection(new THREE.Vector3());let chosen=null,best=Infinity;
        const pots=[...this.placedPots,...(this.botanicals.pottedPlants||[])];
        for(const model of pots) {
            if(!model.parent||!model.visible||model.userData.cityThrown)continue;
            const point=model.getWorldPosition(new THREE.Vector3());
            if((point.y<-8)!==(this.camera.position.y<-8))continue;
            const delta=point.clone().add(new THREE.Vector3(0,.5,0)).sub(this.camera.position),flat=Math.hypot(delta.x,delta.z);
            const reach=model.userData.tableSlot?5.5:3.2;
            const aim=delta.normalize().dot(forward),score=flat*.05+(1-aim)*20;
            if(flat>reach||score>=best||Math.abs(point.y+.5-this.camera.position.y)>3.2||flat>1.4&&aim<.35)continue;
            if(this.seedSystem&&!this.seedSystem.clearLine(point.clone().add(new THREE.Vector3(0,.5,0)),this.camera.position.y<-8))continue;
            chosen=model;best=score;
        }
        if(!chosen)return false;
        const items=this.city?.neighborhood?.menus.multiplayer?.items;
        return items?.pickLocal(chosen,()=>this.takePlacedPot(chosen))||this.takePlacedPot(chosen);
    }

    takePlacedPot(chosen) {
        if(!chosen.parent||!this.storage.handsFree())return false;
        const plant=chosen.userData.pottedPlant,species=plant.userData.growthSpecies;
        this.botanicals.vines?.detach(plant);
        if(chosen.userData.tableSlot){chosen.userData.tableSlot.occupant=null;delete chosen.userData.tableSlot;}
        this.placedPots=this.placedPots.filter(pot=>pot!==chosen);
        this.botanicals.pottedPlants=(this.botanicals.pottedPlants||[]).filter(pot=>pot!==chosen);
        chosen.userData.placementScale=chosen.scale.x;
        this.camera.add(chosen);chosen.position.set(.52,-.65,-1.35);chosen.rotation.set(0,-.25,0);chosen.scale.setScalar(.48);
        plant.userData.owned=true;
        this.held={item:{species,model:chosen,plant,state:'owned'},paid:true,grown:true,value:this.plantValue(plant)};
        this.notify('Plant','Holding '+this.catalog[species].name+'. G places this same paid pot down; no second purchase.');
        return true;
    }

    placeHeldPlant(dropPoint=null) {
        const held=this.held;if(!held?.paid)return false;
        const species=held.item.species,below=this.camera.position.y<-8;
        const table=!dropPoint&&below&&!window.activeNurseryGame?.ocean?.active?this.plantingTarget(species,1,false,true):null;
        if(table?.error){this.notify('Planting bench',table.error);return true;}
        const point=dropPoint||(table?table.slots[0].point.clone():this.seedSystem.groundPoint(below,null,!below));
        if(!below&&this.city?.neighborhood?.meadow?.canPlant(point)===false)return true;
        const local=below?point.clone().sub(this.root.position):point;
        const boxes=below?this.colliders.concat(this.buildings.map(b=>b.doorBox)):this.botanicals.colliders;
        const margin=below?.4:.07;
        if(!table&&(boxes.some(box=>local.x>box.min.x-margin&&local.x<box.max.x+margin&&local.z>box.min.z-margin&&local.z<box.max.z+margin&&
            local.y+.3>box.min.y&&local.y<box.max.y)||!this.seedSystem.clearLine(point,below))) {
            this.notify('Plant','Find a clear floor or a matching planting bench before placing the pot.');return true;
        }
        if(!table&&this.placedPots.some(pot=>pot.getWorldPosition(new THREE.Vector3()).distanceTo(point)<.75)) {
            this.notify('Plant','Leave a little space between pots.');return true;
        }
        const model=held.item.model,plant=held.item.plant||model.userData.pottedPlant;
        const ocean=window.activeNurseryGame?.ocean;
        (ocean?.active?ocean.root:this.scene).add(model);model.position.copy(point);model.rotation.set(0,0,0);model.scale.setScalar(model.userData.placementScale||.8);
        model.userData.pottedPlant=plant;plant.userData.owned=true;model.visible=true;
        if(table){model.userData.tableSlot=table.slots[0];table.slots[0].occupant=model;}
        if(!this.placedPots.includes(model))this.placedPots.push(model);this.held=null;
        this.notify('Plant',this.catalog[species].name+(table?' placed in '+(table.table.overflow?'overflow':'its nursery')+' slot; it keeps growing here.':' placed.')+' G picks up this same pot. Z stores it when held.');
        if(table?.table.overflow)this.enforceOverflow();
        if(!below&&!ocean?.active)this.city?.neighborhood?.streets.planted(point);
        this.city?.neighborhood?.menus.multiplayer?.items.track({kind:'plant',model,plant,held});
        return true;
    }

    canReturnToSurface() {
        if(this.seedSystem?.isComplimentaryHeld()) {
            this.notify('Nursery seeds','Complimentary trays must stay in your nursery. Sow them on their matching table, or return them at the seed drawer.');return false;
        }
        if (!this.hasUnpaidPlant()) return true;
        this.notify('Iris', 'Please pay at the checkout desk or press G to return that plant before leaving.');
        return false;
    }

    grab() {
        if(this.held?.paid)return this.placeHeldPlant();
        if(!this.held&&this.grabPlacedPlant())return;
        if (this.held) {
            this.returnToShelf();
            this.notify('Iris', 'Plant returned to its shelf. Thank you!');
            return;
        }
        const position = this.localPosition();
        if (!this.active || !this.contains(this.shop, position)) return;
        this.camera.updateMatrixWorld(true);
        const forward=this.camera.getWorldDirection(new THREE.Vector3());
        let item = null, distance = Infinity;
        for (const slot of this.stock) {
            if (!slot.item || slot.item.state !== 'shelf') continue;
            const target=slot.home.clone().add(new THREE.Vector3(0,.3,0)).add(this.root.position),delta=target.clone().sub(this.camera.position),d=delta.length();
            // Aim dominates distance so looking at a higher shelf does not
            // silently pick the closer pot directly underneath it.
            const aim=delta.normalize().dot(forward),score=d*.05+(1-aim)*20;
            if(d<3.8&&aim>.65&&score<distance&&(!this.seedSystem||this.seedSystem.clearLine(target,true))){distance=score;item=slot.item;}
        }
        if (!item) {
            this.notify('Shop', 'Walk closer to a shelf, then press G to pick up a plant.');
            return;
        }
        item.state = 'held';
        item.model.userData.pottedPlant.userData.onRetailShelf=false;
        item.model.parent.remove(item.model);
        this.camera.add(item.model);
        item.model.position.set(0.5, -0.55, -1.15);
        item.model.rotation.set(0, -0.3, 0); item.model.scale.setScalar(0.48);
        this.held = { item, paid: false };
        this.notify('Shop', 'Holding ' + this.catalog[item.species].name + ' • ' +
            this.money(this.buyPrice(item))+(item.model.userData.pottedPlant.userData.shopSeedGrown?' · SEED GROWN':' · CLONED')+
            (item.model.userData.pottedPlant.userData.pestInfested?' · PEST INFESTED · 50% discount, rounded up':'')+'. Take it to checkout and press E.');
    }

    returnToShelf() {
        const item = this.held.item;
        item.model.parent.remove(item.model);
        this.root.add(item.model);
        item.model.position.copy(item.slot.home);
        item.model.rotation.set(0, 0, 0); item.model.scale.setScalar(item.slot.displayScale||0.8);
        item.state = 'shelf'; this.held = null;
        item.model.userData.pottedPlant.userData.onRetailShelf=true;
    }

    checkout() {
        if (!this.held) {
            this.notify('Iris', 'Welcome! G picks up a plant. Bring it to this desk, then press E to buy it.');
            return;
        }
        if (this.held.paid) {
            this.notify('Iris', 'That plant is paid for. You can leave, or press G to place it down.');
            return;
        }
        const item = this.held.item, price = this.buyPrice(item);
        if (!this.spend(price)) {
            const message = 'Not enough money. It costs ' + this.money(price) + ', and you have ' +
                this.money(this.balanceCents) + '. I have returned the plant to its shelf.';
            this.returnToShelf();
            this.notify('Iris', message);
            return;
        }
        this.held.paid = true; item.state = 'sold';
        item.plant=item.model.userData.pottedPlant;
        item.plant.userData.owned=true;
        item.plant.userData.onRetailShelf=false;
        item.slot.item = null; item.slot.restockAt = performance.now() + 20000;
        this.notify('Iris', 'Thank you! Paid ' + this.money(price) +
            '. You may leave with your plant. Collect its seeds after it flowers, then grow your own plants to sell.');
    }

    stockCount(species) {
        return (this.inventory[species] || 0) +
            (this.held && this.held.paid && this.held.item.species === species ? 1 : 0);
    }

    plantValue(plant) {
        const species=plant.userData.growthSpecies;
        if(plant.userData.dead)return 0;
        if(plant.userData.bitingHamata)return this.city.biting.value(plant);
        const normal=Math.max(0,Math.round(this.catalog[species].price*(1+Math.min(.20,(plant.userData.feedCount||0)*.025)))-(plant.userData.dormant?1000:0));
        let value=plant.userData.origin==='clone'?Math.floor(normal*.5/100)*100:
            normal*(plant.userData.origin==='harvested'?(plant.userData.variegated?4:2):1);
        // These are flat premiums, not multiplied by origin: exactly +1 each
        // adult nursery half-minute and +15 while the flower is alive and open.
        if(plant.userData.pestInfested)value=Math.ceil(value/200)*100;
        value+=Math.floor((plant.userData.adultNurserySeconds||0)/30)*100+(this.isFlowering(plant)?1500:0);
        return Math.min(value,this.saleCaps[species]??Infinity);
    }

    isFlowering(plant,now=performance.now()) {
        const flower=plant?.flower;return Boolean(flower&&!flower.harvested&&!flower.wilted&&now>=flower.bloomAt&&now<flower.blackAt&&!plant.userData.dead);
    }

    buyPrice(item) {
        const plant=item.plant||item.model.userData.pottedPlant,u=plant.userData;
        if(u.bitingHamata)return this.price(this.city.biting.value(plant));
        let price=this.catalog[item.species].buyPrice*(u.variegated?4:1)*(u.shopBaby&&u.lifeStage!=='adult'?.55:u.shopLarge&&plant.growthState.next>=16?1.35:1);
        price=Math.round(price/100)*100;
        if(u.pestInfested)price=Math.ceil(price/200)*100;
        return this.price(Math.min(price+(u.shopSeedGrown?500:0)+(this.isFlowering(plant)?1500:0),this.saleCaps[item.species]??Infinity));
    }

    disposePlantModel(model) {
        if(model.parent)model.parent.remove(model);
        model.traverse(object=>{
            if(object.isMesh)object.geometry.dispose();
            if(object.userData.seasonTint)object.userData.seasonTint.copy.dispose();
            if(object.isMesh&&(object.material.userData.plantGrowthTint||object.material.userData.provenanceMaterial))object.material.dispose();
            if(object.flower?.witheredMaterials)object.flower.witheredMaterials.forEach(material=>material.dispose());
        });
    }

    takeGrownPlant(plant,approved=false) {
        if(this.held||this.bugs?.heldBug||this.seedSystem?.heldSeeds||this.propagation?.heldTray||this.city?.heldTool||!plant.userData.plantedByPlayer||
            plant.userData.dead||plant.userData.propagationLocked||plant.userData.harvested)return false;
        if(!approved&&this.city?.neighborhood?.menus.multiplayer?.items.pickLocal(plant,()=>this.takeGrownPlant(plant,true)))return true;
        const species=plant.userData.growthSpecies,value=this.plantValue(plant),model=new THREE.Group();
        this.botanicals.vines?.detach(plant);
        const pot=this.mesh(new THREE.CylinderGeometry(.34,.25,.40,24),this.botanicals.materials.pot,model,0,.2,0);
        const soil=this.mesh(new THREE.CircleGeometry(.31,24),this.botanicals.materials.soil,model,0,.407,0);soil.rotation.x=-Math.PI/2;
        plant.userData.harvested=true;model.add(plant);plant.position.set(0,.42,0);plant.visible=true;
        plant.userData.owned=true;
        if(plant.userData.tableSlot){plant.userData.tableSlot.occupant=null;delete plant.userData.tableSlot;}
        model.userData.pottedPlant=plant;model.userData.species=species;
        this.camera.add(model);model.position.set(.52,-.68,-1.45);model.scale.setScalar(species==='miranda'?.34:.48);
        this.held={item:{species,model,plant,state:'grown'},paid:true,grown:true,value};
        if(this.seedSystem)this.seedSystem.planted=this.seedSystem.planted.filter(entry=>entry.plant!==plant);
        const sellable=plant.userData.lifeStage==='adult'||plant.userData.bitingHamata;
        this.notify('Nursery','Lifted '+plant.userData.plantLabel+(sellable?' • worth '+this.money(value):' seedling')+
            '. G: move to a growing slot or floor; Z: store.');return true;
    }

    sellGrownPlant() {
        let sale=null;
        if(this.held?.paid) {
            const plant=this.held.item.plant||this.held.item.model.userData.pottedPlant;
            if(!plant||plant.userData.dead||plant.userData.lifeStage!=='adult'&&!plant.userData.bitingHamata){this.notify('Buyer','Only living, mature plants can be sold.');return false;}
            sale={species:this.held.item.species,value:this.plantValue(plant),biting:plant.userData.bitingHamata};
            this.removeOwnedPlant(this.held.item.model);this.held=null;
        } else if(this.nurseryStock.length) {
            sale=this.nurseryStock.shift();this.inventory[sale.species]--;
            sale.value=Math.min(sale.value,this.saleCaps[sale.species]??Infinity);
        }
        if(!sale){this.notify('Sales counter','G: bring a mature potted plant here, then E to sell. Seed trays are free at the seed counter.');return false;}
        const label=sale.biting?'Biting Hamata':this.catalog[sale.species].name;
        this.credit(sale.value,'Sold '+label);this.soldCount++;
        this.notify('Sold',label+' sold for '+this.money(sale.value)+
            (sale.biting?'.':'. Carefully fed plants can earn up to 20% more.'));return true;
    }

    offerSeeds() {
        if(this.seedSystem?.isComplimentaryHeld()) {
            this.seedSystem.dispose(this.seedSystem.heldSeeds.model);this.seedSystem.heldSeeds=null;
            this.notify('Seed drawer','Complimentary tray returned. E takes a fresh tray.');return;
        }
        if(!this.seedSystem||this.held||this.bugs?.heldBug||this.seedSystem.heldSeeds||this.propagation?.heldTray||this.city?.heldTool){this.notify('Seed drawer','Free your hands first. Sow or place your current tray before taking another.');return;}
        const types=['dionaea','gaya','miranda','pinguicula','drosera','purpurea','cephalotus','darlingtonia','hamata','sarracenia','nepenthes'];
        const species=types[this.seedOfferIndex++%types.length];
        if(!this.seedSystem.giveSeeds(species,'Nursery seed drawer')){this.notify('Seed drawer','Step inside your nursery and free your hands first.');return;}
        this.notify('Seed drawer',this.catalog[species].name+' · 3 complimentary seeds. Nursery only: E on the matching growing table. E here returns an unused tray.');
    }

    interactionTarget(position) {
        let nearest = null, distance = 3.1;
        const consider = (point, type, data, label) => {
            const d = Math.hypot(point.x - position.x, point.z - position.z);
            if (d < distance) { nearest = { type, data, label }; distance = d; }
        };
        for (const building of this.buildings) {
            consider({ x: building.x, z: building.front }, 'door', building,
                'E • ' + (building.open ? 'Close' : 'Open') + ' door');
        }
        if (this.contains(this.shop, position)) {
            consider(this.cashDesk, 'checkout', null, 'E • Talk to cashier / pay for held plant');
            consider(this.treatmentDesk,'treatment',null,'E · Buy species-specific pest treatments');
            consider(this.departmentStore.dealDesk,'deal',null,'E · Deal of the week! Mystery plant · 15 coins');
        }
        if (this.contains(this.workplace, position)) {
            consider(this.serviceDesk, 'sale', null, 'E • Sell a mature plant you grew from seed');
            consider(this.seedDesk, 'seeds', null, 'E • Take a complimentary seed tray');
        }
        return nearest;
    }

    interact() {
        if (!this.active) return;
        const position = this.localPosition();
        const target = this.interactionTarget(position);
        if (!target) {
            this.notify('Nursery', 'E collects seeds or uses a counter. G harvests your mature plants.');
            return;
        }
        switch (target.type) {
            case 'door': {
                const h = target.data;
                if (h.open && Math.abs(position.z - h.front) < 0.7 &&
                    Math.abs(position.x - h.x) < h.doorWidth / 2 + 0.5) {
                    this.notify('Door', 'Step clear of the doorway before closing it.');
                } else h.open = !h.open;
                break;
            }
            case 'checkout': this.checkout(); break;
            case 'sale': this.sellGrownPlant(); break;
            case 'seeds': this.offerSeeds(); break;
            case 'treatment': this.departmentStore.show();break;
            case 'deal': this.departmentStore.purchaseMystery();break;
        }
    }

    resolveMovement(previous, position, eyeHeight = 2, roomBoxes = []) {
        const from = previous.clone().sub(this.root.position);
        const target = position.clone().sub(this.root.position);
        const boxes = this.colliders.concat(this.buildings.map(h => h.doorBox));
        if(roomBoxes.length) {
            const offset=this.root.position.clone().negate();
            for(const box of roomBoxes)boxes.push(box.clone().translate(offset));
        }
        const resolved = WorldCollision.recover(from, boxes, [], 0.38, eyeHeight);
        const steps = Math.max(1, Math.ceil(from.distanceTo(target) / 0.16));
        const step = target.clone().sub(from).divideScalar(steps);
        const overlaps = point => boxes.some(box =>
            point.x > box.min.x - 0.38 && point.x < box.max.x + 0.38 &&
            point.z > box.min.z - 0.38 && point.z < box.max.z + 0.38 &&
            point.y + 0.12 > box.min.y + 0.025 && point.y - eyeHeight < box.max.y - 0.025
        );
        const blocked = { x: false, y: false, z: false };
        for (let i = 0; i < steps; i++) {
            for (const axis of ['x', 'z', 'y']) {
                if (!step[axis]) continue;
                const old = resolved[axis];
                resolved[axis] += step[axis];
                if (overlaps(resolved)) { resolved[axis] = old; blocked[axis] = true; }
            }
        }
        if (this.hasUnpaidPlant() && !this.contains(this.shop, resolved, 0.12)) {
            position.copy(previous);
            if (performance.now() > this.lastExitNotice + 1800) {
                this.lastExitNotice = performance.now();
                this.notify('Iris', 'That plant is not paid for! Please visit the checkout desk before leaving.');
            }
            return { x: true, y: true, z: true };
        }
        if(this.seedSystem?.isComplimentaryHeld()&&!this.contains(this.workplace,resolved,.12)) {
            position.copy(previous);
            if(performance.now()>this.lastExitNotice+1800){this.lastExitNotice=performance.now();this.notify('Nursery seeds','This complimentary tray cannot leave the nursery. Use its matching table or return it to the seed drawer.');}
            return {x:true,y:true,z:true};
        }
        position.copy(resolved.add(this.root.position));
        return blocked;
    }

    update(active, falling = false) {
        const now = performance.now();
        const dt = Math.min((now - this.lastUpdate) / 1000, 0.1);
        this.lastUpdate = now;
        this.departmentStore.update(now);
        this.enforceOverflow();
        const ocean=this.city?.ocean;
        for(const pot of this.placedPots)pot.visible=pot.parent===ocean?.root?ocean.active:
            (pot.getWorldPosition(new THREE.Vector3()).y < -8)===active&&!ocean?.active;
        this.active = active;
        this.root.visible = active || falling;
        this.hud.hidden = !active;
        this.prompt.hidden = !active;
        if (!active || now > this.noticeUntil) this.dialogue.hidden = true;
        if (!active) {this.wasInsideBusiness=false;this.wasInsideShop=false;return;}
        for (const building of this.buildings) {
            const target = building.open ? -Math.PI / 2 : 0;
            const difference = target - building.angle;
            building.angle += Math.sign(difference) * Math.min(Math.abs(difference), dt * 2.5);
            building.doorPivot.rotation.y = building.angle;
            this.updateDoorBox(building);
        }
        for (const slot of this.stock) {
            if (!slot.item && now >= slot.restockAt) this.restock(slot);
        }
        const position = this.localPosition(), target = this.interactionTarget(position);
        const inShop = this.contains(this.shop, position),inBusiness=this.isNurseryPosition(position);
        if(inBusiness&&!this.wasInsideBusiness)this.notify('Your nursery',
            'G: move plants or seedlings into 12 layered growing slots per species. Backup greenhouse: 126 slots, any species. Auto-sells the largest above 63 occupied slots. Z opens your 25-item backpack. Free seed trays need their matching nursery table. E at the sales counter sells mature plants.',16000);
        if(inShop&&!this.wasInsideShop)this.notify('Root & Trap','Deal of the week: E at the glowing gift for a 15-coin mystery plant! Explore 12 glass rooms with three shelves each. Aim + G inspects a plant; E at checkout pays. Stock is cloned unless marked SEED GROWN. E at the pest-care counter buys matching treatments.',12000);
        this.wasInsideBusiness=inBusiness;this.wasInsideShop=inShop;
        const promptText = target ? target.label : inShop ?
            'G • Pick up a shelf plant / place a paid pot / return unpaid plant' :
            inBusiness?'G: place / move plants in growing slots · Z: backpack · E: seeds / sell':
                'E: collect seeds / interact · G: move your plants · Z: backpack';
        if(this.prompt.textContent!==promptText)this.prompt.textContent=promptText;
        const heldPlant=this.held&&(this.held.item.plant||this.held.item.model?.userData.pottedPlant);
        const originLabel=heldPlant?.userData.bitingHamata?'':(heldPlant?.userData.origin==='harvested'?(heldPlant.userData.variegated?' · VARIEGATED ×4':' · HARVESTED ×2'):heldPlant?.userData.origin==='clone'?' · CLONED (½ base resale)':'')+
            (heldPlant?.userData.shopSeedGrown?' · SEED GROWN':'')+(heldPlant?.userData.seedVigor===1.5?' · VIGOROUS 1.5×':'')+(heldPlant?.userData.pestInfested?' · PEST INFESTED':'');
        const heldText = this.held ? (heldPlant?.userData.bitingHamata?'Biting Hamata':this.catalog[this.held.item.species].name) +originLabel+
            (this.held.paid?' · PAID · G to place · worth '+this.money(this.plantValue(this.held.item.plant||this.held.item.model.userData.pottedPlant)):' · UNPAID · '+this.money(this.buyPrice(this.held.item))+' · E at checkout') :
            this.bugs && this.bugs.heldBug ? (this.bugs.heldBug.big?'Large jungle beetle':'Jungle beetle')+' · E to feed a plant' :
            this.seedSystem && this.seedSystem.heldSeeds ? this.seedSystem.label(this.seedSystem.heldSeeds)+' · '+this.seedSystem.heldSeeds.count+' '+this.seedSystem.heldSeeds.origin+' seeds · E to plant' :
            this.propagation?.heldTray?'Holding clone tray · G: tent / grow bench':this.city?.heldTool?this.city.toolName(this.city.heldTool)+' · Z to stow':'Nothing held';
        const seedlings=[...new Set([...(this.seedSystem?.planted.map(entry=>entry.plant)||[]),...this.placedPots.map(pot=>pot.userData.pottedPlant)])]
            .filter(plant=>plant&&!plant.userData.dead&&!plant.userData.inStorage).map(plant=>({plant}));
        const mature=seedlings.filter(entry=>entry.plant.userData.lifeStage==='adult').length;
        const heading=inBusiness?'YOUR GROW & SELL NURSERY':inShop?'ROOT & TRAP · DEPARTMENT STORE':'LOWER PLANT MARKET',headingElement=this.hud.querySelector('strong');
        if(headingElement.textContent!==heading)headingElement.textContent=heading;
        const statusText = 'Wallet ' + this.money(this.balanceCents) + '\n' +
            heldText + '\nGrowing: '+(seedlings.length-mature)+' · Mature: '+mature+
            '\nReady for sale: '+this.nurseryStock.length+' · Sold: '+this.soldCount+
            '\nZ · Stow held item / open backpack'+
            (inBusiness?'\nE · Seeds / matching soil bench\nG · Carry / place in growing slots\nOverflow: '+this.overflowOccupancy+' / 126 · auto-sells above 63\nAdults: '+(3/(window.nurseryDifficulty?.growth||1)).toFixed(1)+' min · Hamata: '+(15/(window.nurseryDifficulty?.growth||1)).toFixed(1)+' min\nE · Sell mature plants here\nAfter adulthood: +1 coin / 30s\nLive flowering plant: +15 coins':
                inShop?'\n12 sections · G to inspect / E to pay\nE at pest-care counter: 15 / 20 coins\nSeed-grown +5 · Live flowers +15\nMost stock cloned · Infested half price':
                '\nSilver +1 · Gold +5 · Glowing egg +15 coins\nFind black flowers for free seeds.');
        if(this.status.textContent!==statusText)this.status.textContent=statusText;
    }
}
