// A visible, single-owner pipeline: parent -> four/five clones -> tent -> grow benches.
class NurseryPropagation {
    constructor(scene,camera,garden,market,seeds) {
        Object.assign(this,{scene,camera,garden,market,seeds});market.propagation=this;
        this.root=new THREE.Group();this.root.name='Nursery cloning laboratory';
        this.root.position.set(market.workplace.x+10.5,0,market.workplace.z+8);market.root.add(this.root);
        this.job=null;this.output=null;this.parentOutput=null;this.heldTray=null;this.tentTray=null;
        this.humidity=90;this.cloneMs=5000;this.transferMs=650;this.acclimationMs=30000;
        this.lossRandom=()=>Math.random();this.yieldRandom=()=>Math.random();
        this.lastNow=performance.now();this.nextTintAt=0;
        this.materials={metal:new THREE.MeshStandardMaterial({color:0x77918e,metalness:.7,roughness:.35}),
            dark:new THREE.MeshStandardMaterial({color:0x253d39,roughness:.65}),
            white:new THREE.MeshStandardMaterial({color:0xe2e9df,roughness:.45}),
            glass:new THREE.MeshStandardMaterial({color:0x9dcac2,transparent:true,opacity:.20,depthWrite:false,side:THREE.DoubleSide,roughness:.14}),
            green:new THREE.MeshStandardMaterial({color:0x82d5a7,emissive:0x153426,roughness:.4})};
        this.buildMachine();this.buildTent();
        this.hud=document.createElement('aside');this.hud.className='propagation-status';this.hud.hidden=true;this.hud.setAttribute('role','status');
        document.getElementById('simulator-display').append(this.hud);
    }
    mesh(geometry,material,parent=this.root,x=0,y=0,z=0){return this.garden.mesh(geometry,material,parent,x,y,z);}
    box(x,y,z,w,h,d,material=this.materials.metal,parent=this.root){return this.mesh(new THREE.BoxGeometry(w,h,d),material,parent,x,y,z);}
    label(text,x,y,z,width=4) {
        const c=document.createElement('canvas');c.width=768;c.height=128;const ctx=c.getContext('2d');
        ctx.fillStyle='#14332c';ctx.fillRect(0,0,768,128);ctx.strokeStyle='#a0c1a7';ctx.lineWidth=4;ctx.strokeRect(2,2,764,124);
        ctx.fillStyle='#e6f0de';ctx.font='bold 29px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,384,64,740);
        const panel=this.mesh(new THREE.PlaneGeometry(width,width/6),new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(c),roughness:.7,side:THREE.DoubleSide}),this.root,x,y,z);return panel;
    }
    buildMachine() {
        const m=this.materials;
        this.box(0,1.05,0,6.8,.18,2.9,m.white);
        for(const x of [-3.1,3.1])for(const z of [-1.15,1.15])this.box(x,.5,z,.16,1,.16);
        const center=this.root.position;
        this.market.colliders.push(new THREE.Box3(new THREE.Vector3(center.x-3.4,0,center.z-1.45),new THREE.Vector3(center.x+3.4,1.15,center.z+1.45)));
        this.tube=new THREE.Group();this.tube.name='Transparent cloning tube';this.tube.position.set(-1.65,1.15,0);this.root.add(this.tube);
        this.mesh(new THREE.CylinderGeometry(1.10,1.10,2.2,48,1,true),m.glass,this.tube,0,1.1,0);
        for(const y of [0,2.2]) {
            const rim=this.mesh(new THREE.TorusGeometry(1.1,.055,8,48),m.metal,this.tube,0,y,0);rim.rotation.x=Math.PI/2;
        }
        this.lid=this.box(-1.65,3.4,0,2.25,.10,2.25,m.white);
        this.led=this.mesh(new THREE.TorusGeometry(1.07,.025,6,64),m.green,this.tube,0,.12,0);this.led.rotation.x=Math.PI/2;
        this.label('G · CLONE AN ADULT · 5 SECONDS',-1.5,1.65,1.46,3.4);
        this.label('4–5 BABIES · G TO CARRY TRAY',1.25,1.65,1.46,3.0);
        this.tubeParent=new THREE.Vector3(-1.65,1.2,0);
        this.outputPoint=new THREE.Vector3(1.1,1.2,.15);this.parentPoint=new THREE.Vector3(2.95,1.18,1.0);
        this.label('PARENT',2.95,1.6,1.42,.9);
        for(const x of [-3.25,3.25])this.box(x,2.6,-.9,.13,5.2,.13);
        this.box(0,5.15,-.9,6.7,.15,.18);
        this.carriage=new THREE.Group();this.carriage.name='Robotic transfer tweezers';this.root.add(this.carriage);
        this.box(0,0,0,.42,.18,.4,m.dark,this.carriage);
        this.shaft=this.mesh(new THREE.CylinderGeometry(.025,.025,1,8),m.metal,this.carriage);
        this.gripper=new THREE.Group();this.carriage.add(this.gripper);
        for(const side of [-1,1]) {
            const finger=this.box(side*.085,-.10,0,.025,.28,.04,m.metal,this.gripper);finger.rotation.z=side*-.20;
            this.box(side*.06,-.24,0,.07,.025,.06,m.metal,this.gripper);
        }
        this.positionRobot(new THREE.Vector3(0,3.9,-.9));
    }
    buildTent() {
        const tent=new THREE.Group();tent.name='90 percent humidity acclimation tent';tent.position.set(0,0,6.8);this.root.add(tent);this.tent=tent;
        const m=this.materials,halfW=3,halfD=1.9;
        for(const side of [-1,1]) {
            this.box(side*halfW,1.4,0,.06,2.8,halfD*2,m.glass,tent);
            for(const end of [-1,1])this.box(side*halfW,1.4,end*halfD,.08,2.8,.08,m.metal,tent);
            const roof=this.box(side*1.5,3.1,0,3.08,.055,3.9,m.glass,tent);roof.rotation.z=-side*Math.atan2(.6,3);
            this.garden.beam(tent,new THREE.Vector3(side*3,2.8,-1.9),new THREE.Vector3(0,3.4,-1.9),.04,m.metal);
            this.garden.beam(tent,new THREE.Vector3(side*3,2.8,1.9),new THREE.Vector3(0,3.4,1.9),.04,m.metal);
            this.box(side*2.1,1.4,halfD,1.8,2.8,.06,m.glass,tent);
        }
        this.box(0,1.4,-halfD,6,2.8,.06,m.glass,tent);
        this.box(0,3.4,0,.07,.07,3.9,m.metal,tent);
        this.box(0,.76,-.35,3.7,.12,1.25,m.white,tent);
        for(const x of [-1.65,1.65])this.box(x,.38,-.35,.07,.76,.07,m.metal,tent);
        this.label('ACCLIMATION · 90% RH · G · 30 SECONDS',0,2.9,8.76,5.9);
        this.tentPoint=new THREE.Vector3(0,.84,6.45);
        const c=this.root.position,z=c.z+6.8;
        const bounds=(x,y,pz,w,h,d)=>this.market.colliders.push(new THREE.Box3(new THREE.Vector3(x-w/2,y-h/2,pz-d/2),new THREE.Vector3(x+w/2,y+h/2,pz+d/2)));
        for(const side of [-1,1]){bounds(c.x+side*3,1.4,z,.08,2.8,3.8);bounds(c.x+side*2.1,1.4,z+1.9,1.8,2.8,.08);}
        bounds(c.x,1.4,z-1.9,6,2.8,.08);
        bounds(c.x,.4,z-.35,3.7,.8,1.25);
        bounds(c.x,3.1,z,6,.08,3.8);
        const fog=new THREE.Sprite(new THREE.SpriteMaterial({map:this.garden.mistTexture,color:0xd5e4db,transparent:true,opacity:.18,depthWrite:false}));fog.position.set(0,1.45,-.3);fog.scale.set(4.7,2.1,1);tent.add(fog);this.tentFog=fog;
    }
    insideTent(position=this.camera.position) {
        const local=position.clone().sub(this.market.root.position).sub(this.root.position).sub(this.tent.position);
        return Math.abs(local.x)<2.95&&Math.abs(local.z)<1.85&&local.y>=0&&local.y<3.5;
    }
    worldPoint(local){return this.root.localToWorld(local.clone());}
    targeted(local,range=4.2) {
        const p=this.worldPoint(local),delta=p.sub(this.camera.position),distance=delta.length();
        return distance<range&&(distance<1.4||delta.normalize().dot(this.camera.getWorldDirection(new THREE.Vector3()))>.56);
    }
    freeHands(){return !this.market.held&&!this.seeds.heldSeeds&&!this.seeds.scatterAnimations.length&&!this.market.bugs?.heldBug&&!this.heldTray&&!this.market.city?.heldTool;}
    notify(text){this.market.notify('Propagation lab',text,9000);}
    makeTray(species) {
        const model=new THREE.Group();model.name='clone-carry-tray';
        this.box(0,0,0,2.85,.06,.85,this.materials.white,model);
        for(const z of [-.44,.44])this.box(0,.055,z,2.93,.13,.045,this.materials.white,model);
        return {model,species,clones:[],stage:'cloning'};
    }
    makeClone(species,now) {
        const model=new THREE.Group();model.name='cloned-'+species+'-plug';
        this.mesh(new THREE.CylinderGeometry(.15,.12,.18,16),this.materials.white,model,0,.09,0);
        const soil=this.mesh(new THREE.CircleGeometry(.138,16),this.garden.materials.soil,model,0,.185,0);soil.rotation.x=-Math.PI/2;
        const plant=this.garden.createLivingPlant(species,{seedling:true,now});plant.position.y=.19;
        // Tissue-culture clones start as leafy shoots, not seed cotyledons.
        const shoot=plant.growthState.cotyledons;
        shoot.traverse(node=>{if(node.isMesh)node.geometry.dispose();});shoot.clear();
        if(this.garden.exotics.isSpecies(species))for(let i=0;i<3;i++)shoot.add(this.garden.exotics.organ(species,i,.30));
        else if(species==='pinguicula')for(let i=0;i<5;i++)shoot.add(this.garden.varieties.butterwortLeaf(i,.32));
        else if(species==='drosera')for(let i=0;i<3;i++)shoot.add(this.garden.varieties.sundewLeaf(i,.40));
        else if(species==='dionaea')for(let i=0;i<3;i++)shoot.add(this.garden.flytrapSprig(i,.38));
        else if(['cephalotus','darlingtonia'].includes(species))for(let i=0;i<2;i++)shoot.add(this.garden.temperate.organ(species,i));
        else if(['nepenthes','gaya','miranda','hamata'].includes(species))for(let i=0;i<2;i++)shoot.add(this.garden.botanical.nepenthesOrgan(species,i));
        else shoot.add(this.garden.createPitcherPlant(species==='sarracenia',species));
        shoot.scale.setScalar(1.35);this.garden.batchMeshes(shoot);
        plant.userData.owned=true;plant.userData.propagationLocked=true;plant.userData.propagationStage='cloning';plant.growthState.hamataFatal=false;
        this.garden.provenance.assign(plant,'clone',false);model.add(plant);model.userData.pottedPlant=plant;model.userData.species=species;
        return {model,plant};
    }
    startCloning(now=performance.now()) {
        const held=this.market.held,plant=held?.item.plant||held?.item.model.userData.pottedPlant;
        if(this.job){this.notify(this.job.phase==='cloning'?'The five-second cloning cycle is still running.':'Robot tweezers are still moving the parent and babies. Wait for the output tray.');return false;}
        if(this.job||this.output||this.parentOutput||this.tentTray||this.heldTray){this.notify('Finish the previous batch: collect the parent, acclimate the clones and move them to a growing bench.');return false;}
        if(!held?.paid||!plant||plant.userData.dead||plant.userData.lifeStage!=='adult') {
            this.notify('G: hold a living, mature plant you own, then G at the cloning tube. Unpaid plants and babies cannot be cloned.');return false;
        }
        const model=held.item.model,species=plant.userData.growthSpecies;
        this.garden.vines?.detach(plant);model.userData.placementScale=model.userData.placementScale||.8;
        this.root.add(model);model.position.copy(this.tubeParent);model.rotation.set(0,0,0);
        model.scale.setScalar(.65);this.root.updateMatrixWorld(true);
        const size=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
        model.scale.multiplyScalar(Math.min(1,1.35/Math.max(.01,size.y),.8/Math.max(.01,size.x,size.z)));
        plant.userData.propagationLocked=true;this.market.held=null;
        const tray=this.makeTray(species);tray.model.position.copy(this.outputPoint);this.root.add(tray.model);
        const transfers=[{kind:'parent',model,plant,held,source:this.tubeParent.clone(),target:this.parentPoint.clone()}];
        const cloneCount=this.yieldRandom()<.10?4:5;
        for(let i=0;i<cloneCount;i++) {
            const clone=this.makeClone(species,now),a=i/cloneCount*Math.PI*2;
            clone.model.visible=false;
            clone.model.position.copy(this.tubeParent).add(new THREE.Vector3(Math.cos(a)*.73,0,Math.sin(a)*.73));
            this.root.add(clone.model);tray.clones.push(clone);
            transfers.push({kind:'clone',...clone,source:clone.model.position.clone(),target:this.outputPoint.clone().add(new THREE.Vector3((i-(cloneCount-1)/2)*.53,.08,0))});
        }
        this.job={startedAt:now,phase:'cloning',transfers,tray};
        this.notify('Cloning started: 1 parent + '+cloneCount+' baby clones. Watch the tube for five seconds; the robot then moves all '+(cloneCount+1)+' plants out.');return true;
    }
    positionRobot(tip) {
        this.carriage.position.set(tip.x,5.1,tip.z);
        const length=Math.max(.1,5.1-tip.y);this.shaft.scale.y=length;this.shaft.position.y=-length/2;
        this.gripper.position.y=-length;
    }
    finishTransfer(transfer,job) {
        if(transfer.done)return;transfer.done=true;
        transfer.model.position.copy(transfer.target);
        if(transfer.kind==='parent')this.parentOutput={model:transfer.model,plant:transfer.plant,held:transfer.held};
        else {
            job.tray.model.add(transfer.model);transfer.model.position.copy(transfer.target).sub(this.outputPoint);
            transfer.plant.userData.propagationStage='waiting';
        }
    }
    advanceRobot(now) {
        const job=this.job,elapsed=now-job.startedAt;
        if(elapsed<this.cloneMs) {
            this.led.rotation.z=elapsed*.001;this.lid.position.y=3.4;
            for(const [i,clone] of job.tray.clones.entries()) {
                const formation=THREE.MathUtils.smoothstep(elapsed,i*650,i*650+1900);
                clone.model.visible=formation>.01;clone.model.scale.setScalar(.35+.65*formation);
            }
            return;
        }
        for(const clone of job.tray.clones){clone.model.visible=true;clone.model.scale.setScalar(1);}
        job.phase='transferring';this.lid.position.y=4.2;
        const transferTime=elapsed-this.cloneMs,index=Math.floor(transferTime/this.transferMs);
        for(let i=0;i<Math.min(index,job.transfers.length);i++)this.finishTransfer(job.transfers[i],job);
        if(index>=job.transfers.length) {
            this.output=job.tray;this.output.stage='needs-acclimation';this.job=null;this.lid.position.y=3.4;
            this.positionRobot(new THREE.Vector3(0,4,-.9));this.notify(job.tray.clones.length+' clones ready. G the output tray, then G at the 90% humidity tent. The original parent is waiting in its separate spot.');return;
        }
        const transfer=job.transfers[index],t=(transferTime%this.transferMs)/this.transferMs;
        const high=3.6,position=new THREE.Vector3();
        if(t<.25)position.copy(transfer.source).setY(THREE.MathUtils.lerp(transfer.source.y,high,THREE.MathUtils.smoothstep(t,0,.25)));
        else if(t<.75)position.lerpVectors(transfer.source,transfer.target,THREE.MathUtils.smoothstep(t,.25,.75)).setY(high);
        else position.copy(transfer.target).setY(THREE.MathUtils.lerp(high,transfer.target.y,THREE.MathUtils.smoothstep(t,.75,1)));
        transfer.model.position.copy(position);this.positionRobot(position.clone().add(new THREE.Vector3(0,.42,0)));
    }
    takeOutput() {
        if(!this.freeHands()||!this.output)return false;
        this.heldTray=this.output;this.output=null;this.carryTray();
        this.notify('Holding '+this.heldTray.clones.length+' clones. G at the acclimation tent to start their 30-second, 90% humidity treatment.');return true;
    }
    carryTray() {
        const tray=this.heldTray;this.camera.add(tray.model);tray.model.position.set(.25,-.62,-1.6);tray.model.rotation.set(.08,0,0);tray.model.scale.setScalar(.65);
    }
    putInTent(now=performance.now()) {
        if(!this.heldTray||this.heldTray.stage!=='needs-acclimation')return false;
        if(this.tentTray){this.notify('The tent already has a tray. Collect it before starting another.');return false;}
        const tray=this.heldTray;this.heldTray=null;this.tentTray=tray;tray.stage='acclimating';tray.startedAt=now;
        this.root.add(tray.model);tray.model.position.copy(this.tentPoint);tray.model.rotation.set(0,0,0);tray.model.scale.setScalar(1);
        for(const clone of tray.clones) {
            clone.fatal=this.lossRandom()<.50;clone.plant.userData.propagationStage='acclimating';
            clone.plant.userData.acclimationFatal=clone.fatal;
        }
        this.notify('Acclimating at 90% humidity for 30 seconds. Each clone has a one-time 50% chance of dying.');return true;
    }
    takeTentTray() {
        if(!this.freeHands()||this.tentTray?.stage!=='ready')return false;
        const tray=this.tentTray;this.tentTray=null;
        const alive=tray.clones.filter(clone=>!clone.plant.userData.dead).length;
        if(!alive){for(const clone of tray.clones)this.market.disposePlantModel(clone.model);this.market.disposePlantModel(tray.model);this.notify('All '+tray.clones.length+' clones were lost. The tent is clear for another batch.');return true;}
        this.heldTray=tray;this.carryTray();this.notify(alive+' surviving baby clones. G on the matching '+this.market.catalog[tray.species].name+' growing bench. Adults sell for half normal value, rounded down to whole coins.');return true;
    }
    plantClones() {
        const tray=this.heldTray;if(!tray||tray.stage!=='ready')return false;
        const alive=tray.clones.filter(clone=>!clone.plant.userData.dead),target=this.market.plantingTarget(tray.species,alive.length,false,true);
        if(!target||target.error){this.notify(target?.error||'Aim at the matching nursery grow bench, then G to place the surviving clones.');return false;}
        for(let i=0;i<alive.length;i++) {
            const {model,plant}=alive[i],slot=target.slots[i];this.scene.add(model);model.position.copy(slot.point);model.rotation.set(0,0,0);model.scale.setScalar(1);
            plant.userData.propagationStage='growing';plant.userData.propagationLocked=false;plant.userData.plantedByPlayer=true;
            model.userData.tableSlot=slot;slot.occupant=model;this.market.placedPots.push(model);
        }
        for(const clone of tray.clones)if(clone.plant.userData.dead)this.market.disposePlantModel(clone.model);
        this.market.disposePlantModel(tray.model);this.heldTray=null;
        this.notify(alive.length+' clone plugs placed in their growing tray. Let them reach adulthood before selling.');
        if(target.table.overflow)this.market.enforceOverflow();
        return true;
    }
    takeParent() {
        if(!this.parentOutput||!this.freeHands()||this.job)return false;
        const item=this.parentOutput;this.parentOutput=null;item.plant.userData.propagationLocked=false;
        this.camera.add(item.model);item.model.position.set(.52,-.65,-1.35);item.model.rotation.set(0,-.25,0);item.model.scale.setScalar(.48);
        this.market.held=item.held;this.notify('Original parent returned unchanged. Its origin, variegation and value are preserved.');return true;
    }
    grab(below,falling,now=performance.now()) {
        if(falling)return false;
        if(this.heldTray) {
            if(below&&this.targeted(this.tentPoint.clone().add(new THREE.Vector3(0,.5,0)),4.7)&&this.heldTray.stage==='needs-acclimation')this.putInTent(now);
            else if(this.heldTray.stage==='ready'&&below)this.plantClones();
            else this.notify('G: '+(this.heldTray.stage==='needs-acclimation'?'place the baby clone tray into the acclimation tent.':'place surviving clones on their matching nursery growing table.'));
            return true;
        }
        if(!below)return false;
        const picks=[];
        const consider=(point,type,range)=>{
            const delta=this.worldPoint(point).sub(this.camera.position),distance=delta.length();
            const aim=delta.clone().normalize().dot(this.camera.getWorldDirection(new THREE.Vector3()));
            if(distance<range&&aim>.56)picks.push({type,score:(1-aim)*8+distance*.035});
        };
        if(this.parentOutput)consider(this.parentPoint.clone().add(new THREE.Vector3(0,.35,0)),'parent',3.8);
        if(this.output)consider(this.outputPoint.clone().add(new THREE.Vector3(0,.35,0)),'output',4.0);
        consider(this.tentPoint.clone().add(new THREE.Vector3(0,.35,0)),'tent',4.7);
        picks.sort((a,b)=>a.score-b.score);
        if(picks.length) {
            if(!this.freeHands()){this.notify('Free your hands before collecting another plant or clone tray.');return true;}
            const type=picks[0].type;
            if(type==='parent'){if(!this.takeParent())this.notify('Wait until the robot has finished moving the whole batch.');}
            else if(type==='output')this.takeOutput();
            else if(this.tentTray?.stage==='ready')this.takeTentTray();
            else this.notify(this.tentTray?'Still acclimating. Wait until the 30-second treatment is complete.':'Bring the robot output tray here. This tent stays at 90% humidity.');
            return true;
        }
        if(this.targeted(this.tubeParent.clone().add(new THREE.Vector3(0,.9,0)),4.4)) {this.startCloning(now);return true;}
        return false;
    }
    shiftTime(milliseconds) {
        if(this.job)this.job.startedAt+=milliseconds;
        if(this.tentTray?.startedAt)this.tentTray.startedAt+=milliseconds;
    }
    update(active,now=performance.now()) {
        this.lastNow=now;
        if(this.job)this.advanceRobot(now);
        const tray=this.tentTray;
        if(tray?.stage==='acclimating') {
            const progress=THREE.MathUtils.clamp((now-tray.startedAt)/this.acclimationMs,0,1);
            if(now>=this.nextTintAt) {
                this.nextTintAt=now+200;
                for(const clone of tray.clones)if(clone.fatal)this.market.lifecycle.tint(clone.plant,THREE.MathUtils.smoothstep(progress,.65,1),true);
            }
            if(progress===1) {
                tray.stage='ready';
                for(const clone of tray.clones) {
                    clone.plant.userData.propagationStage='ready';
                    if(clone.fatal){clone.plant.userData.dead=true;clone.plant.userData.lifeStage='dead';this.market.lifecycle.tint(clone.plant,1,true);}
                }
                this.notify(tray.clones.filter(clone=>!clone.fatal).length+' of '+tray.clones.length+' clones survived acclimation. G to collect the tray, then G on the matching grow bench.');
            }
        }
        this.tentFog.material.opacity=.15+Math.sin(now*.0008)*.035;
        const close=active&&this.worldPoint(new THREE.Vector3(0,1,3.5)).distanceTo(this.camera.position)<11;
        this.hud.hidden=!close&&!this.heldTray;
        if(!this.hud.hidden) {
            const lines=['PROPAGATION LAB · G'];
            if(this.job)lines.push(this.job.phase==='cloning'?'Tube: '+Math.max(0,Math.ceil((this.cloneMs-now+this.job.startedAt)/1000))+'s · '+this.job.tray.clones.length+' clones forming':'Robot tweezers transferring 1 parent + '+this.job.tray.clones.length+' babies');
            else lines.push(this.output?this.output.clones.length+' clones ready · G to take tray':'G a mature owned plant into the tube');
            if(this.parentOutput)lines.push('Original parent waiting · G');
            if(tray)lines.push(tray.stage==='ready'?'Tent ready · '+tray.clones.filter(c=>!c.plant.userData.dead).length+' survivors · G':'Tent: 90% RH · '+Math.max(0,Math.ceil((this.acclimationMs-now+tray.startedAt)/1000))+'s');
            else lines.push('Acclimation tent · 90% RH · 30s · 50% loss');
            if(this.heldTray)lines.push(this.heldTray.stage==='ready'?'Holding acclimated clones · G at grow bench':'Holding babies · G at tent');
            const text=lines.join('\n');if(this.hud.textContent!==text)this.hud.textContent=text;
        }
        if(active&&this.insideTent())document.getElementById('env-humidity').textContent='90% · acclimation tent';
        else if(active&&this.targeted(this.tentPoint.clone().add(new THREE.Vector3(0,.4,0)),5))document.getElementById('env-humidity').textContent='90% · tent chamber (ambient 92%)';
    }
}
