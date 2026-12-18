class OceanTreasure {
    constructor(city) {
        this.city=city;
        const ocean=city.ocean;
        this.digs=0;this.required=12;this.feedPrice=100000;this.state='buried';this.redeemed=false;
        this.root=new THREE.Group();this.root.name='Buried treasure chest';
        this.root.position.set(ocean.center.x+ocean.radius*.42,ocean.bottomY,ocean.center.z+ocean.radius*.30);
        this.root.rotation.y=-.38;ocean.root.add(this.root);
        this.target=this.root.position.clone().add(new THREE.Vector3(0,.83,0));
        const box=(parent,...args)=>city.box(parent,...args);
        box(this.root,'wood',0,.10,0,1.72,.20,1.08);
        box(this.root,'rubber',0,.207,0,1.52,.029,.90);
        for(const side of [-1,1]){
            box(this.root,'wood',0,.40,side*.495,1.72,.59,.106);
            box(this.root,'wood',side*.818,.40,0,.093,.59,.93);
            box(this.root,'brass',0,.693,side*.495,1.74,.031,.113);
            box(this.root,'brass',side*.818,.693,0,.106,.031,.97);
        }
        const seal=city.part(this.root,'brass',new THREE.TorusGeometry(.21,.025,7,20),0,.245,.03);
        seal.rotation.x=Math.PI/2;
        const inlay=city.part(this.root,'green',new THREE.SphereGeometry(.105,12,8),0,.247,.033);
        inlay.scale.set(1,.26,1.42);
        for(const side of [-1,1]){
            for(let i=0;i<4;i++)box(this.root,i%3?'wood':'iron',0,.14+i*.15,side*.544,1.72,.135,.034);
            box(this.root,'brass',side*.64,.37,.567,.096,.66,.034);
            box(this.root,'brass',side*.64,.37,-.567,.096,.66,.034);
            city.part(this.root,'brass',new THREE.TorusGeometry(.113,.020,6,14),side*.89,.44,0).rotation.y=Math.PI/2;
        }
        this.hinge=new THREE.Group();this.hinge.position.set(0,.69,-.55);this.root.add(this.hinge);
        box(this.hinge,'wood',0,.038,.55,1.78,.09,1.13);
        const barrel=(material,width,x,radius)=>{
            const geo=new THREE.CylinderGeometry(radius,radius,width,20,1,false,0,Math.PI);
            const mesh=city.part(this.hinge,material,geo,x,.064,.55);mesh.rotation.z=Math.PI/2;
        };
        barrel('wood',1.77,0,.55);
        for(const side of [-1,1])barrel('brass',.103,side*.65,.564);
        box(this.hinge,'brass',0,.039,1.139,.22,.25,.054);
        city.part(this.hinge,'rubber',new THREE.SphereGeometry(.038,8,6),0,.042,1.170).scale.y=1.25;
        this.mound=new THREE.Group();this.mound.name='Sand over the chest';this.root.add(this.mound);
        const sand=city.part(this.mound,'sand',new THREE.SphereGeometry(1,27,14),0,0,0);
        sand.scale.set(2.05,1.02,1.53);
        for(let i=0;i<8;i++){
            const drift=city.part(this.mound,'sand',new THREE.SphereGeometry(1,9,6),Math.sin(i*4)*1.5,.10,Math.cos(i*4)*1.07);
            drift.scale.set(.50,.19,.35);
        }
        this.bondGlow=new THREE.PointLight(0xe4b158,1.5,7);this.bondGlow.position.set(0,.88,.14);this.root.add(this.bondGlow);
        this.shovelSwing=0;this.lidAngle=0;this.update(0);
    }

    prompt() {
        switch(this.state) {
            case 'buried': return (this.city.heldTool?.kind==='shovel'?'Tap E repeatedly to dig':'Buried chest · Bring the shovel from the back of Root & Trap')+
                ' · '+this.digs+' / '+this.required;
            case 'uncovered': return 'E · Open the buried treasure';
            case 'open': return 'E · Feed a Nepenthes hamata · '+this.city.market.money(this.feedPrice);
            default: return 'Treasure opened';
        }
    }

    interact() {
        const c=this.city;
        if(this.state==='buried') {
            if(c.heldTool?.kind!=='shovel'){
                c.notice('Buried treasure','I need to dig this out. Root & Trap sells a shovel at the very back.');return;
            }
            this.digs++;this.shovelSwing=.27;
            c.digProgress.value=this.digs/this.required;
            if(this.digs>=this.required){this.state='uncovered';c.notice('Buried treasure','Chest uncovered. Press E to open it.');}
            return;
        }
        const price=c.market.money(this.feedPrice);
        if(this.state==='uncovered') {
            this.state='open';c.notice('The chest whispers','Bring a living Nepenthes hamata. Each transformation costs '+price+'.',7500);return;
        }
        if(this.state!=='open')return;
        const plant=c.plantInHand();
        if(plant?.userData.growthSpecies!=='hamata'||plant.userData.bitingHamata){
            c.notice('The chest whispers','Bring a living Nepenthes hamata ready for its first transformation.');return;
        }
        if(!c.market.spend(this.feedPrice,{fixed:true})){
            c.notice('The chest whispers','A transformation costs '+price+'.');return;
        }
        c.biting.transform(plant);
        c.biting.snap(plant,performance.now());
        c.notice('Biting Hamata','The chest returns your Hamata with teeth. Three bugs earn one flower.',9500);
        window.activeNurseryGame?.persistence?.queueSave();
    }

    update(dt) {
        const ratio=this.digs/this.required;
        this.mound.position.y=-1.07*ratio;this.mound.visible=this.state==='buried';
        const open=this.state==='open';
        this.lidAngle=THREE.MathUtils.lerp(this.lidAngle,open?-1.28:0,Math.min(1,dt*7));
        this.hinge.rotation.x=this.lidAngle;
        this.bondGlow.visible=this.state==='open';
        if(this.city.heldTool?.kind==='shovel'){
            this.shovelSwing=Math.max(0,this.shovelSwing-dt);
            const swing=Math.sin(this.shovelSwing/.27*Math.PI);
            this.city.heldTool.model.rotation.x=.29-swing*.87;
            this.city.heldTool.model.position.y=-.32-swing*.18;
        }
    }

    snapshot(){return {digs:this.digs,state:this.state,redeemed:this.redeemed};}
    restore(data){
        if(!data)return;
        this.digs=data.digs??0;this.state=data.state==='transformed'?'open':data.state??'buried';
        this.redeemed=Boolean(data.redeemed);
        this.lidAngle=this.state==='open'?-1.28:0;this.update(0);
    }
}

class BitingHamata {
    constructor(city) {
        this.city=city;city.garden.biting=this;
        const colors={stem:0x54732c,leaf:0x5f8540,back:0x634f42,jaw:0xa54e5f,lip:0x792c4a,mouth:0x3e172c,tooth:0xe1d399};
        this.materials=Object.fromEntries(Object.entries(colors).map(([name,color])=>[name,
            new THREE.MeshStandardMaterial({color,roughness:name==='tooth'?.44:.62,side:THREE.DoubleSide})
        ]));
        this.lastHunt=0;this.mealsToMature=18;this.platforms=[];
    }

    transform(plant) {
        const u=plant.userData;
        u.bitingHamata=true;u.bitingMeals=0;u.bitingSize=Math.random();u.bitingQueuedBlooms=0;
        u.bloomEarned=false;u.pendingNaturalBloom=false;u.smallBugFeeds=[];
        plant.growthState.hamataFatal=false;
        this.city.garden.varieties.removeFlower(plant);
        this.decorate(plant);
    }

    growth(plant) {
        return THREE.MathUtils.clamp((plant.userData.bitingMeals||0)/this.mealsToMature,0,1);
    }

    size(plant) {
        return THREE.MathUtils.clamp(plant.userData.bitingSize??1,0,1);
    }

    value(plant) {
        const growth=this.growth(plant),size=this.size(plant);
        const youngGrowth=growth*this.mealsToMature/(this.mealsToMature-1);
        const coins=growth===1?5000+5000*size:1000+1000*youngGrowth*(.67+.33*size);
        return Math.round(coins)*100;
    }

    decorate(plant) {
        if(plant.biting)return plant.biting;
        plant.userData.plantLabel='Biting Hamata';
        const state=plant.growthState,vine=state.vine;
        if(vine){
            this.city.garden.vines?.detach(plant);
            for(const stem of [vine.mesh,vine.base]){
                stem.parent?.remove(stem);stem.geometry.dispose();
            }
            delete state.vine;
        }
        for(const child of plant.children)if(child!==plant.flower?.root)child.visible=false;
        const root=new THREE.Group();root.name='Living toothed Hamata';plant.add(root);
        const shape=(parent,material,geometry,x=0,y=0,z=0)=>{
            const mesh=new THREE.Mesh(geometry,this.materials[material]);
            mesh.position.set(x,y,z);parent.add(mesh);return mesh;
        };
        const curve=new THREE.CatmullRomCurve3([
            new THREE.Vector3(0,.04,0),new THREE.Vector3(-.14,.48,-.16),new THREE.Vector3(.11,1.02,-.25),
            new THREE.Vector3(0,1.52,-.16)
        ]);
        const solids=[shape(root,'stem',new THREE.TubeGeometry(curve,16,.105,9,false))];
        for(const side of [-1,1]){
            const leaf=shape(root,'leaf',new THREE.SphereGeometry(1,12,7),side*.53,.34,.04);
            leaf.scale.set(.72,.065,.21);leaf.rotation.z=side*.16;leaf.rotation.y=side*.43;
            const upper=shape(root,'leaf',new THREE.SphereGeometry(1,12,7),side*.35,.86,-.09);
            upper.scale.set(.49,.055,.16);upper.rotation.z=side*.38;upper.rotation.y=-side*.34;
            solids.push(leaf,upper);
        }
        const head=new THREE.Group();head.position.set(0,1.53,-.16);root.add(head);
        const top=new THREE.Group(),bottom=new THREE.Group();head.add(top,bottom);
        for(const [jaw,sign] of [[top,1],[bottom,-1]]){
            const plate=shape(jaw,sign>0?'back':'jaw',new THREE.SphereGeometry(1,18,10),0,sign*.045,.34);
            plate.scale.set(.57,.13,.66);
            solids.push(plate);
            const flesh=shape(jaw,'mouth',new THREE.SphereGeometry(1,18,8),0,-sign*.029,.37);
            flesh.scale.set(.49,.039,.57);
            const rim=shape(jaw,'lip',new THREE.TorusGeometry(.50,.051,7,23),0,0,.35);
            rim.rotation.x=Math.PI/2;rim.scale.y=1.18;
            for(let i=0;i<13;i++){
                const angle=.10+i/12*(Math.PI*2-.2),length=.117+(i%3)*.035;
                const tooth=shape(jaw,'tooth',new THREE.ConeGeometry(.040,length,7),Math.cos(angle)*.482,-sign*(.05+length/3),.35+Math.sin(angle)*.557);
                tooth.rotation.set(sign>0?Math.PI:0,0,Math.cos(angle)*.18);
            }
        }
        return plant.biting={root,head,top,bottom,solids:solids.map(mesh=>({mesh,box:new THREE.Box3()})),
            bitAt:-Infinity,heading:0,scale:.72};
    }

    snap(plant,now) {this.decorate(plant).bitAt=now;}

    ate(plant,now) {
        const u=plant.userData;
        u.bitingMeals=(u.bitingMeals||0)+1;
        if(u.bitingMeals%3===0)u.bitingQueuedBlooms=(u.bitingQueuedBlooms||0)+1;
        this.snap(plant,now);
        this.tryBloom(plant,now);
    }

    tryBloom(plant,now) {
        const u=plant.userData;
        if(!u.bitingQueuedBlooms||u.dead||u.inStorage||plant.flower)return;
        u.bitingQueuedBlooms--;
        this.city.garden.varieties.sproutFlower(plant,now);
        plant.flower.bitingSeeds=true;
    }

    floorAt(position,eyeHeight,base){
        const feet=position.y-eyeHeight;
        let floor=base;
        for(const box of this.platforms){
            if(position.x<box.min.x||position.x>box.max.x||position.z<box.min.z||position.z>box.max.z||
                feet<box.max.y-.31)continue;
            floor=Math.max(floor,box.max.y);
        }
        return floor;
    }

    blockSideways(previous,position,eyeHeight){
        if(!this.platforms.length)return;
        const block=WorldCollision.firstBlocker(position,this.platforms,[],.17,eyeHeight);
        if(block&&position.y-eyeHeight<block.bounds.maxY-eyeHeight-.13&&
            !WorldCollision.inside(previous,block.bounds)){
            position.x=previous.x;position.z=previous.z;
        }
    }

    update(now) {
        const c=this.city,bugs=c.market.bugs;
        this.platforms.length=0;
        const forward=new THREE.Vector3(),point=new THREE.Vector3(),scale=new THREE.Vector3();
        const hunt=now>=this.lastHunt+160;
        if(hunt)this.lastHunt=now;
        for(const plant of c.garden.livingPlants) {
            if(!plant.userData.bitingHamata||!c.garden.isConnected(plant))continue;
            const body=this.decorate(plant);
            if(plant.userData.dead||plant.userData.inStorage)continue;
            this.tryBloom(plant,now);
            const model=plant.parent?.userData.pottedPlant===plant?plant.parent:plant;
            const held=model.parent===c.camera;
            const greenhouse=c.garden.greenhouses[0],fullSize=(greenhouse?.width||20)/2.6*(.67+.33*this.size(plant));
            const target=held?.21:plant.userData.petBitingScale??THREE.MathUtils.lerp(.72,fullSize,this.growth(plant));
            plant.getWorldScale(scale);
            body.scale=THREE.MathUtils.lerp(body.scale,target,.10);
            body.root.scale.setScalar((held?Math.min(.27,body.scale):body.scale)/Math.max(.05,scale.x));
            body.root.rotation.z=Math.sin(now*.0018)*.055;
            body.head.rotation.y=body.heading+Math.sin(now*.0012)*.16;
            const elapsed=now-body.bitAt,cycle=elapsed<520?Math.sin(elapsed/520*Math.PI):0;
            const opening=.27+Math.sin(now*.0044)*.095;
            body.top.rotation.x=-Math.max(.025,opening-cycle*.52);
            body.bottom.rotation.x=Math.max(.02,opening*.67-cycle*.36);
            if(!held&&plant.visible&&model.visible&&!plant.userData.propagationLocked&&
                plant.getWorldPosition(point).distanceToSquared(c.camera.position)<900&&
                (point.y<-8)===(c.camera.position.y<-8)){
                body.root.updateWorldMatrix(true,true);
                for(const {mesh,box} of body.solids){
                    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
                    box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
                    this.platforms.push(box);
                }
            }
            if(!hunt||plant.userData.propagationLocked||plant.userData.petBitingScale&&!model.visible)continue;
            plant.getWorldPosition(point);
            for(const key of ['wildBug','wildBigBug']){
                const bug=bugs[key];
                if(!bug?.model.parent)continue;
                bug.model.getWorldPosition(forward);
                const flat=Math.hypot(point.x-forward.x,point.z-forward.z);
                if(flat>Math.min(6,1.25+body.scale*.72)||Math.abs(point.y-forward.y)>1.8)continue;
                const direction=plant.getWorldQuaternion(new THREE.Quaternion()).invert();
                const local=forward.clone().sub(point).applyQuaternion(direction);
                body.heading=Math.atan2(local.x,local.z);
                if(c.garden.feedPlant(plant,now,{boostSeconds:bug.big?5:3,bloom:bug.big,prey:bug})){
                    bugs.clearBug(bug);bugs[key]=null;
                    if(c.camera.position.distanceTo(point)<18)c.notice('Biting Hamata','Snap! Your Hamata caught a beetle. '+plant.userData.bitingMeals+' bugs eaten.',3100);
                    break;
                }
            }
        }
    }
}
