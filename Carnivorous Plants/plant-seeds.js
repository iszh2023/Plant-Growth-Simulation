// Harvest black flower heads, carry seeds, and sow a new generation on either layer.
class PlantSeeds {
    constructor(scene,camera,garden,market,jungle,bugs) {
        this.vigorRandom=()=>Math.random();this.germinationRandom=()=>Math.random();
        this.scene=scene;this.camera=camera;this.garden=garden;this.market=market;
        this.jungle=jungle;this.bugs=bugs;market.seedSystem=this;
        this.heldSeeds=null;this.sownSeeds=[];this.planted=[];
        this.scatterAnimations=[];this.lastUpdate=performance.now();this.lastCameraPosition=camera.position.clone();
        this.sproutDelay=5000;this.adultSeconds=180;this.noticeUntil=0;
        this.traitRandom=()=>Math.random();
        this.surfaceGeometry=new Set(['BoxGeometry','CylinderGeometry','CircleGeometry','PlaneGeometry','ShapeGeometry']);
        this.hud=document.getElementById('seed-status');
        this.seedMaterial=new THREE.MeshStandardMaterial({color:0x30201b,roughness:0.9});
        this.trayMaterial=new THREE.MeshStandardMaterial({color:0xf4f5ef,roughness:0.36});
        this.trayEdgeMaterial=new THREE.MeshStandardMaterial({color:0xd8dfd9,roughness:0.48});
        this.flyingSeedGeometry=new THREE.SphereGeometry(.010,5,3);
    }

    message(text,now=performance.now()) {
        this.hud.textContent=text;this.hud.hidden=false;this.noticeUntil=now+4500;
    }

    dispose(model) {
        if(model.parent)model.parent.remove(model);
        model.traverse(object=>{if(object.isMesh)object.geometry.dispose();});
        for(const material of model.userData.privateMaterials||[]){if(material.map)material.map.dispose();material.dispose();}
    }

    blockers(below) {
        return below ? this.market.colliders.concat(this.market.buildings.map(h=>h.doorBox)) :
            this.garden.colliders.concat(this.garden.greenhouses.map(h=>h.doorBox));
    }

    clearLine(point,below) {
        const origin=this.camera.position.clone(),delta=point.clone().sub(origin),distance=delta.length();
        if(distance<0.01)return true;
        if(below)origin.sub(this.market.root.position);
        const ray=new THREE.Ray(origin,delta.divideScalar(distance)),hit=new THREE.Vector3();
        return !this.blockers(below).some(box=>ray.intersectBox(box,hit)&&origin.distanceTo(hit)<distance-0.12);
    }

    readyFlower(below) {
        let nearest=null,best=Infinity;
        const forward=this.camera.getWorldDirection(new THREE.Vector3());
        for(const plant of this.garden.livingPlants) {
            if(plant.userData.propagationLocked||plant.userData.inStorage)continue;
            const flower=plant.flower;
            if(!flower||!flower.seedReady||flower.harvested||!this.garden.isConnected(plant))continue;
            const base=plant.getWorldPosition(new THREE.Vector3());
            if((base.y< -8)!==below||Math.abs(base.y-this.camera.position.y)>3.5)continue;
            const horizontal=Math.hypot(base.x-this.camera.position.x,base.z-this.camera.position.z);
            if(horizontal>3.2)continue;
            const point=flower.root.localToWorld(flower.tipOffset.clone());
            const delta=point.clone().sub(this.camera.position),distance=delta.length();
            const aim=delta.normalize().dot(forward);
            const baseAim=base.clone().sub(this.camera.position).normalize().dot(forward);
            if(horizontal>1.5&&aim<0.2&&baseAim<0.6)continue;
            if(!this.clearLine(point,below))continue;
            const score=horizontal+(1-Math.max(aim,baseAim))*2;
            if(score<best){best=score;nearest=plant;}
        }
        return nearest;
    }

    collect(plant,now=performance.now()) {
        const flower=plant.flower;
        if(this.heldSeeds||this.bugs.heldBug||this.market.held||!flower||!flower.seedReady||flower.harvested||now>=flower.blackAt+60000)return false;
        const species=plant.userData.growthSpecies;
        const bitingHamata=Boolean(flower.bitingSeeds);
        if(!this.giveSeeds(species,'Collected',now,false,{bitingHamata}))return false;
        this.garden.varieties.removeFlower(plant);
        this.message(bitingHamata?'Harvested 2 Biting Hamata seeds. Each has a 50% chance to sprout. E to sow.':
            'Harvested 6 '+this.garden.varieties.labels[species]+' seeds · 2× base value, or 4× if variegated (25% per seed) before species caps. E to sow anywhere with a safe surface.',now);
        return true;
    }

    label(tray) {return tray.bitingHamata?'Biting Hamata':this.garden.varieties.labels[tray.species];}

    giveSeeds(species,source='Collected',now=performance.now(),restoring=false,{bitingHamata=false}={}) {
        if((!restoring&&(this.heldSeeds||this.market.held||this.bugs.heldBug||this.market.propagation?.heldTray||this.market.city?.heldTool))||
            !this.garden.varieties.labels[species])return false;
        const origin=source==='Nursery seed drawer'?'complimentary':'harvested';
        bitingHamata=Boolean(bitingHamata&&species==='hamata'&&origin==='harvested');
        const count=bitingHamata?2:origin==='harvested'?6:3;
        const plantName=this.label({species,bitingHamata});
        if(!restoring&&origin==='complimentary'&&!this.market.contains(this.market.workplace,this.market.localPosition(),.1))return false;
        const model=new THREE.Group();model.name='white-seed-tray-'+species;
        const shape=new THREE.Shape(),w=.60,h=.39,r=.028;
        shape.moveTo(-w/2+r,-h/2);shape.lineTo(w/2-r,-h/2);shape.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);
        shape.lineTo(w/2,h/2-r);shape.quadraticCurveTo(w/2,h/2,w/2-r,h/2);shape.lineTo(-w/2+r,h/2);
        shape.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);shape.lineTo(-w/2,-h/2+r);shape.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);
        const floor=this.garden.mesh(new THREE.ExtrudeGeometry(shape,{depth:.018,bevelEnabled:true,bevelSize:.005,bevelThickness:.003,bevelSegments:2,steps:1}),this.trayMaterial,model);
        floor.rotation.x=Math.PI/2;
        for(const side of [-1,1]) {
            this.garden.mesh(new THREE.BoxGeometry(.61,.035,.018),this.trayMaterial,model,0,.009,side*.19);
            this.garden.mesh(new THREE.BoxGeometry(.018,.035,.37),this.trayMaterial,model,side*.295,.009,0);
        }
        const grains=[];
        for(let i=0;i<(bitingHamata?count:64);i++) {
            const x=bitingHamata?(i-.5)*.14:Math.sin(i*127.17)*.245,z=bitingHamata?-.04:Math.cos(i*71.91)*.105-.025;
            const grain=this.garden.mesh(new THREE.SphereGeometry(.006+(i%4)*.001,6,4),this.seedMaterial,model,x,.008,z);
            grain.name='tray-seed-grain';grain.scale.set(1,.55,['nepenthes','gaya','miranda','hamata'].includes(species)?2.8:1.25);
            grain.rotation.y=i*2.39996;grains.push(grain);
        }
        const label=document.createElement('canvas');label.width=512;label.height=96;const c=label.getContext('2d');
        c.fillStyle='#edf1e8';c.fillRect(0,0,512,96);c.fillStyle='#36533a';c.font='bold 25px sans-serif';c.textAlign='center';
        c.fillText(plantName,256,35,490);c.font='19px sans-serif';
        c.fillText(bitingHamata?'2 SEEDS · 50% SPROUT CHANCE EACH':
            origin==='harvested'?'6 VIABLE · 2× VALUE · 25% VARIEGATED':'3 VIABLE · NURSERY BENCH ONLY',256,72,490);
        const paper=this.garden.mesh(new THREE.PlaneGeometry(.43,.078),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(label)}),model,0,.010,.135);
        paper.rotation.x=-Math.PI/2;
        model.userData.privateMaterials=[paper.material];
        this.camera.add(model);model.position.set(.37,-.60,-.95);model.rotation.set(.12,-.12,.025);
        this.heldSeeds={species,count,origin,bitingHamata,model,grains,heldAt:now};
        if(!restoring)this.message(bitingHamata?plantName+' · 2 seeds · 50% chance to sprout per seed.':
            plantName+' · '+count+' viable seeds · '+(origin==='harvested'?'sow on any safe ground or table; 2× base / 4× variegated before sale caps.':'complimentary: matching nursery table only; cannot leave nursery.'),now);
        return true;
    }

    isComplimentaryHeld(){return this.heldSeeds?.origin==='complimentary';}
    layer(below){return window.activeNurseryGame?.ocean.active?'ocean':below?'lower':'surface';}

    groundPoint(below,surfaces=null,includeRaised=false) {
        const ocean=window.activeNurseryGame?.ocean;
        const indoorFloor=this.market.city?.surface.buildings.floorAt(this.camera.position,2)||0;
        const floor=ocean?.active?ocean.bottomY+.025:below?this.market.root.position.y+.026:indoorFloor+.026;
        const forward=this.camera.getWorldDirection(new THREE.Vector3());
        const ray=new THREE.Ray(this.camera.position.clone(),forward);
        if(includeRaised||this.heldSeeds?.origin==='harvested') {
            const surfaceRay=new THREE.Raycaster(this.camera.position.clone(),forward,0,6);
            this.scene.updateMatrixWorld(true);
            const hit=surfaceRay.intersectObjects(surfaces||this.surfaceCandidates(),false).find(hit=>this.validSurfaceHit(hit));
            if(hit)return hit.point.clone().add(new THREE.Vector3(0,.026,0));
        }
        const hit=ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-floor),new THREE.Vector3());
        if(hit&&hit.distanceTo(this.camera.position)<=6)return hit;
        forward.y=0;if(forward.lengthSq()<0.01)forward.set(0,0,-1);forward.normalize();
        return this.camera.position.clone().addScaledVector(forward,2.2).setY(floor);
    }

    plantingSurface(point,surfaces=null) {
        const ray=new THREE.Raycaster(point.clone().add(new THREE.Vector3(0,1.4,0)),new THREE.Vector3(0,-1,0),0,1.6);
        for(const hit of ray.intersectObjects(surfaces||this.surfaceCandidates(),false)) {
            if(!this.validSurfaceHit(hit))continue;
            return new THREE.Vector3(point.x,Math.max(point.y,hit.point.y+.025),point.z);
        }
        return point;
    }

    validSurfaceHit(hit) {
        const object=hit.object;
        if(!object.isMesh||object.material?.transparent||!this.surfaceGeometry.has(object.geometry.type)||!hit.face)return false;
        for(let node=object;node;node=node.parent)if(!node.visible||node.isCamera||node.userData.remotePlayerId||node.userData.roomItemPreview||node.userData.growthSpecies||node.userData.pottedPlant||node.name==='Nursery cloning laboratory')return false;
        const normal=hit.face.normal.clone();
        if(object.isInstancedMesh&&hit.instanceId!==undefined){
            const transform=new THREE.Matrix4();object.getMatrixAt(hit.instanceId,transform);
            normal.transformDirection(transform);
        }
        return normal.transformDirection(object.matrixWorld).y>.54;
    }

    surfaceCandidates() {
        const meshes=[];
        this.scene.traverseVisible(object=>{
            if(!object.isMesh||object.material?.transparent||!this.surfaceGeometry.has(object.geometry.type))return;
            for(let node=object;node;node=node.parent)if(node.isCamera||node.userData.remotePlayerId||node.userData.growthSpecies||node.userData.pottedPlant||node.name==='Nursery cloning laboratory')return;
            meshes.push(object);
        });
        return meshes;
    }

    clearGround(point,below,unrestricted=false) {
        const ocean=window.activeNurseryGame?.ocean;
        if(ocean?.active)return unrestricted&&Math.hypot(point.x-ocean.center.x,point.z-ocean.center.z)<ocean.radius-2;
        if(below) {
            const local=point.clone().sub(this.market.root.position);
            if(Math.hypot(local.x,local.z)>this.market.radius-1)return false;
            if(!unrestricted&&this.market.buildings.some(building=>this.market.contains(building,local,-.2)))return false;
            const forest=this.jungle&&this.jungle.regionDistance(local.x,local.z)<.98;
            if(!unrestricted&&!forest&&(Math.abs(local.z)<2.8||Math.abs(local.x)<2.8&&Math.abs(local.z+18)<55||
                this.market.buildings.some(b=>Math.abs(local.x-b.x)<2&&local.z>-13&&local.z<5)))return false;
            for(const [x,z] of (unrestricted?[]:[[-4.5,-4],[4.5,-4],[-4.5,4],[4.5,4],[-16,-12],[0,-19],[16,-12],[-19,5],[19,5],[-38,5],[38,5]]))
                if(Math.abs(local.x-x)<3.3&&Math.abs(local.z-z)<2.3)return false;
        } else {
            const edge=(this.market.city?.surface.boundary??49)-2;
            const airport=this.market.city?.surface.airport,region=airport?.region(point)||'city';
            if(region==='cabin')return false;
            if(region==='meadow'){
                const safe=point.clone();
                airport.constrain(safe);
                if(safe.distanceToSquared(point)>.001)return false;
            } else if(Math.abs(point.x)>edge||Math.abs(point.z)>edge||Math.hypot(point.x+25,point.z)<8.3)return false;
            if(!unrestricted&&this.garden.greenhouses.some(h=>Math.abs(point.x-h.x)<h.width/2+.2&&Math.abs(point.z-h.z)<h.depth/2+.2))return false;
            if(!unrestricted&&(Math.abs(point.x)<2.2&&Math.abs(point.z)<40.2||Math.abs(point.x)<30.2&&Math.abs(Math.abs(point.z)-20)<1.7||Math.hypot(point.x-15,point.z-15)<5.3))return false;
            const groundRay=new THREE.Raycaster(new THREE.Vector3(point.x,.65,point.z),new THREE.Vector3(0,-1,0),0,1);
            groundRay.camera=this.camera;
            if(!unrestricted&&groundRay.intersectObjects(this.scene.children,true).some(hit=>hit.object.name==='outdoor-path'||hit.object.name==='surface-plant-bed'||
                hit.object.material?.color&&hit.object.material.color.r>hit.object.material.color.g*1.15&&hit.object.material.color.r>hit.object.material.color.b*1.2))return false;
        }
        const probe=point.clone();probe.y+=0.15;
        if(below)probe.sub(this.market.root.position);
        return !this.blockers(below).some(box=>box.containsPoint(probe))&&this.clearLine(point,below);
    }

    makeSeedMarker(species) {
        const marker=new THREE.Group();marker.name='sown-'+species+'-seed';
        const mound=this.garden.mesh(new THREE.SphereGeometry(.16,10,5),this.garden.materials.soil,marker);
        mound.scale.y=.16;
        this.garden.mesh(new THREE.SphereGeometry(.018,6,4),this.seedMaterial,marker,0,.025,0);
        return marker;
    }

    scatter(below,now=performance.now()) {
        if(!this.heldSeeds)return false;
        const tray=this.heldSeeds,unrestricted=tray.origin==='harvested',layer=this.layer(below);
        if(!unrestricted&&(layer!=='lower'||!this.market.contains(this.market.workplace,this.market.localPosition(),.1))) {
            this.message('Complimentary seeds must stay in the nursery and be sown on their matching table.',now);return true;
        }
        const bench=layer==='lower'?this.market.plantingTarget(tray.species,tray.count,unrestricted):null;
        if(bench?.error){this.message(bench.error,now);return true;}
        if(!unrestricted&&!bench){this.message('Aim at the '+this.garden.varieties.labels[tray.species]+' growing table. Complimentary seeds cannot be scattered on the floor.',now);return true;}
        const surfaces=unrestricted&&!bench?this.surfaceCandidates():[];
        const center=this.groundPoint(below,surfaces),sites=bench?bench.slots.map(slot=>slot.point.clone()):[];
        const naturalFloor=below?this.market.root.position.y:(this.market.city?.surface.buildings.floorAt(this.camera.position,2)||0);
        const compact=unrestricted&&!bench&&(center.y>naturalFloor+.26||this.market.city?.neighborhood?.streets.houseAt(center));
        for(let i=0;!bench&&i<this.heldSeeds.count;i++) {
            const angle=i/this.heldSeeds.count*Math.PI*2;
            const radius=compact?.165:.85;
            const point=center.clone().add(new THREE.Vector3(Math.cos(angle)*radius,0,Math.sin(angle)*radius));
            const site=unrestricted?this.plantingSurface(point,surfaces):point;
            sites.push(compact&&!this.clearGround(site,below,true)?center.clone():site);
        }
        if(!bench&&!sites.every(point=>this.clearGround(point,below,unrestricted))) {
            this.message('Find a safe surface within the map—not inside a wall, occupied structure or lake opening.',now);return true;
        }
        if(layer==='surface'&&sites.some(point=>this.market.city?.neighborhood?.meadow?.canPlant(point)===false))return true;
        const species=this.heldSeeds.species;
        const parent=layer==='ocean'?window.activeNurseryGame.ocean.root:this.scene;
        for(const point of sites) {
            const marker=this.makeSeedMarker(species);marker.position.copy(point);
            parent.add(marker);
            const tableSlot=bench?.slots[sites.indexOf(point)];
            if(tableSlot)tableSlot.occupant=marker;
            this.sownSeeds.push({species,point,marker,below:layer!=='surface',layer,origin:tray.origin,
                bitingHamata:tray.bitingHamata,germinates:!tray.bitingHamata||this.germinationRandom()<.5,
                variegated:unrestricted&&!tray.bitingHamata&&this.traitRandom()<.25,tableSlot,sproutAt:now+this.sproutDelay});
            this.market.city?.neighborhood?.menus.multiplayer?.items.track({kind:'seed-marker',species,model:marker},layer);
        }
        const flying=new THREE.InstancedMesh(this.flyingSeedGeometry,this.seedMaterial,tray.bitingHamata?tray.count:24);flying.name='scattered-seeds-in-flight';parent.add(flying);
        this.scatterAnimations.push({model:this.heldSeeds.model,flying,origin:this.camera.localToWorld(new THREE.Vector3(.37,-.42,-.95)),
            sites,startedAt:now});this.heldSeeds=null;
        if(bench?.table.overflow)this.market.enforceOverflow();
        if(layer==='surface')this.market.city?.neighborhood?.streets.planted(center);
        this.message(tray.bitingHamata?'Sowed 2 Biting Hamata seeds. Check for sprouts in 5 seconds.':
            (bench?'Seeds planted in marked bench spots. ':'Seeds scattered. ')+'Sprouts in 5 seconds; adulthood in '+((species==='hamata'?15:3)/(window.nurseryDifficulty?.growth||1)).toFixed(1)+' active-growth minutes.',now);
        return true;
    }

    interact(below,falling,now=performance.now()) {
        if(falling)return false;
        if(this.scatterAnimations.length)return true;
        if(this.heldSeeds) {
            // A packet should not prevent opening a door or talking to the cashier.
            if(below&&this.market.interactionTarget(this.market.localPosition()))return false;
            if(!below&&this.garden.nearestDoor(this.camera.position)&&
                this.camera.getWorldDirection(new THREE.Vector3()).y> -0.35)return false;
            return this.scatter(below,now);
        }
        if(this.bugs.heldBug||this.market.held)return false;
        const dead=this.deadPlant(below);
        if(dead) {
            const model=dead.parent?.userData.pottedPlant===dead?dead.parent:dead;
            for(const slot of [dead.userData.tableSlot,model.userData.tableSlot])if(slot)slot.occupant=null;
            this.market.placedPots=this.market.placedPots.filter(pot=>pot!==model);
            this.planted=this.planted.filter(entry=>entry.plant!==dead);
            this.market.removeOwnedPlant(model);this.message('Dead plant composted. Its planting spot is free again.',now);return true;
        }
        const plant=this.readyFlower(below);
        return plant?this.collect(plant,now):false;
    }

    blockGrab() {
        if(this.scatterAnimations.length){this.message('Finishing sowing…');return true;}
        if(!this.heldSeeds)return false;
        this.message(this.isComplimentaryHeld()?'Complimentary tray: E on its matching nursery table.':'Harvested tray: E to sow '+this.heldSeeds.count+' seeds on any safe surface.');return true;
    }

    maturePlant(below,adultOnly=true) {
        const forward=this.camera.getWorldDirection(new THREE.Vector3());let best=null,distance=Infinity;
        for(const entry of this.planted) {
            const plant=entry.plant;if((entry.layer||(entry.below?'lower':'surface'))!==this.layer(below)||(adultOnly&&plant.userData.lifeStage!=='adult')||plant.userData.dead||plant.userData.propagationLocked||plant.userData.harvested||!this.garden.isConnected(plant))continue;
            const p=plant.getWorldPosition(new THREE.Vector3()),flat=Math.hypot(p.x-this.camera.position.x,p.z-this.camera.position.z);
            if(flat>(plant.userData.tableSlot?5.5:3)||Math.abs(p.y-this.camera.position.y)>3.3)continue;
            const target=p.clone().add(new THREE.Vector3(0,.25,0));
            const aim=target.clone().sub(this.camera.position).normalize().dot(forward),score=flat*.05+(1-aim)*20;
            if(score>=distance||flat>1.4&&aim<.45)continue;
            if(!this.clearLine(target,below))continue;best=plant;distance=score;
        }
        return best;
    }

    deadPlant(below) {
        const forward=this.camera.getWorldDirection(new THREE.Vector3());
        return this.garden.livingPlants.find(plant=>{
            if(!plant.userData.owned||plant.userData.inStorage||!plant.userData.dead||!this.garden.isConnected(plant))return false;
            const position=plant.getWorldPosition(new THREE.Vector3());
            if((position.y<-8)!==below)return false;
            const delta=position.clone().add(new THREE.Vector3(0,.25,0)).sub(this.camera.position);
            return delta.length()<3.2&&delta.normalize().dot(forward)>.45&&this.clearLine(position.clone().add(new THREE.Vector3(0,.25,0)),below);
        });
    }

    grabMature(below,falling) {
        if(falling||this.market.held||this.bugs.heldBug||this.heldSeeds)return false;
        const plant=this.maturePlant(below);return Boolean(plant&&this.market.takeGrownPlant(plant));
    }

    grabGrowingPlant(below,falling) {
        if(falling||this.market.held||this.bugs.heldBug||this.heldSeeds)return false;
        const plant=this.maturePlant(below,false);return Boolean(plant&&this.market.takeGrownPlant(plant));
    }

    update(below,falling,now=performance.now()) {
        const dt=Math.max(.001,(now-this.lastUpdate)/1000),speed=Math.min(1,this.lastCameraPosition.distanceTo(this.camera.position)/dt/9);
        this.lastUpdate=now;this.lastCameraPosition.copy(this.camera.position);
        if(this.heldSeeds) {
            const tray=this.heldSeeds.model,raise=THREE.MathUtils.smoothstep(now,this.heldSeeds.heldAt,this.heldSeeds.heldAt+450);
            tray.position.set(.37+Math.sin(now*.006)*speed*.012,-.60+raise*.18+Math.sin(now*.012)*speed*.018+Math.sin(now*.0018)*.004,-.95);
            tray.rotation.set(.12+Math.sin(now*.009)*speed*.02,-.12,.025+Math.sin(now*.006)*speed*.016);
        }
        this.scatterAnimations=this.scatterAnimations.filter(animation=>{
            const t=THREE.MathUtils.clamp((now-animation.startedAt)/550,0,1),pose=new THREE.Object3D();
            animation.model.rotation.x=.12-t*.7;animation.model.position.y=-.42-t*.15;
            for(let i=0;i<animation.flying.count;i++) {
                const target=animation.sites[i%animation.sites.length],p=animation.origin.clone().lerp(target,t);
                p.y+=Math.sin(t*Math.PI)*(.12+(i%4)*.025);p.x+=Math.sin(i*2.4)*.10*Math.sin(t*Math.PI);
                pose.position.copy(p);pose.scale.set(1,.6,1.5);pose.rotation.set(i,t*6,0);pose.updateMatrix();animation.flying.setMatrixAt(i,pose.matrix);
            }
            animation.flying.instanceMatrix.needsUpdate=true;
            if(t<1)return true;
            animation.flying.parent?.remove(animation.flying);this.dispose(animation.model);return false;
        });
        let bitingSown=0,bitingSprouts=0;
        this.sownSeeds=this.sownSeeds.filter(seed=>{
            seed.marker.visible=(seed.layer||(seed.below?'lower':'surface'))===this.layer(below);
            if(now<seed.sproutAt)return true;
            if(seed.bitingHamata)bitingSown++;
            if(seed.germinates===false){
                if(seed.tableSlot?.occupant===seed.marker)seed.tableSlot.occupant=null;
                this.dispose(seed.marker);
                return false;
            }
            const plant=this.garden.createLivingPlant(seed.species,{seedling:true,now:seed.sproutAt});
            plant.position.copy(seed.point);plant.userData.plantedByPlayer=true;
            (seed.layer==='ocean'?window.activeNurseryGame.ocean.root:this.scene).add(plant);
            this.garden.provenance.assign(plant,seed.origin||'complimentary',seed.variegated);
            plant.userData.owned=true;
            if(seed.bitingHamata){this.garden.biting.transform(plant);bitingSprouts++;}
            else plant.userData.seedVigor=this.vigorRandom()<.5?1.5:1;
            if(seed.tableSlot){plant.userData.tableSlot=seed.tableSlot;seed.tableSlot.occupant=plant;}
            this.planted.push({plant,below:seed.below,layer:seed.layer});
            this.market.city?.neighborhood?.menus.multiplayer?.items.sprout(seed,plant);
            this.dispose(seed.marker);
            if(!seed.bitingHamata)this.message((plant.userData.variegated?'VARIEGATED! 4× value · ':'')+'A tiny '+this.garden.varieties.labels[seed.species]+' has sprouted.',now);
            return false;
        });
        if(bitingSown){
            this.message(bitingSprouts+' of '+bitingSown+' Biting Hamata seeds sprouted.',now);
            window.activeNurseryGame?.persistence?.queueSave();
        }
        for(const entry of this.planted) {
            entry.plant.visible=(entry.layer||(entry.below?'lower':'surface'))===this.layer(below);
        }
        if(now<this.noticeUntil)return;
        const ready=!this.heldSeeds&&!this.bugs.heldBug&&!this.market.held&&!falling?this.readyFlower(below):null;
        this.hud.hidden=!this.heldSeeds&&!ready;
        if(this.heldSeeds)this.hud.textContent=this.label(this.heldSeeds)+' · '+this.heldSeeds.count+(this.heldSeeds.bitingHamata?' SEEDS · 50% SPROUT CHANCE EACH · E: sow':' VIABLE · '+(this.isComplimentaryHeld()?'NURSERY ONLY · E: matching table':'HARVESTED · E: sow anywhere · 2× / 4× variegated'));
        else if(ready)this.hud.textContent='BLACK FLOWER · E to collect '+ready.userData.plantLabel+' seeds';
        else if(!falling&&!this.bugs.heldBug&&!this.market.held) {
            if(this.deadPlant(below)){this.hud.hidden=false;this.hud.textContent='DEAD PLANT · E to compost / free this planting spot';return;}
            const plant=this.maturePlant(below,false);
            if(plant){
                const biting=plant.userData.bitingHamata,mature=biting?this.garden.biting.growth(plant)===1:plant.userData.lifeStage==='adult';
                this.hud.hidden=false;this.hud.textContent=(mature?'MATURE ':biting?'GROWING ':'SEEDLING ')+plant.userData.plantLabel+
                    ' · G to lift / move'+(mature||biting?' · worth '+this.market.money(this.market.plantValue(plant)):' · grows on either nursery table');
            }
        }
    }
}
