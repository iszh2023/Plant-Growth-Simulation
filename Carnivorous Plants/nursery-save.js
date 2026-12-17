// Explicit, versioned gameplay snapshots. Never serialize Three.js scene graphs.
// Times are relative to the snapshot, so offline time cannot kill plants or reroll batches.
class NurserySave {
    static beginWorld(collection) {
        const original=Math.random;
        const seed=collection?(collection.worldSeed??(collection.worldSeed=Math.floor(original()*4294967296))):Math.floor(original()*4294967296);
        let state=seed>>>0;
        Math.random=()=>{state+=0x6D2B79F5;let n=state;n=Math.imul(n^(n>>>15),n|1);n^=n+Math.imul(n^(n>>>7),n|61);return ((n^(n>>>14))>>>0)/4294967296;};
        return ()=>{Math.random=original;};
    }
    constructor(active,player) {
        this.a=active;this.player=player;this.manager=window.game;this.nextId=1;this.lastSaveAt=0;this.restoring=false;
        this.base=new Map();this.plants=new Map();this.status=document.getElementById('last-saved');
        for(const [i,plant] of active.garden.livingPlants.entries()) {
            plant.userData.saveId='base-'+i;this.base.set(plant.userData.saveId,plant);this.plants.set(plant.userData.saveId,plant);
        }
        // Add new departments only AFTER tagging the original world plants: v1
        // collection IDs must not shift when more retail plants are introduced.
        for(const plant of active.market.departmentStore.populate()) {
            this.base.set(plant.userData.saveId,plant);this.plants.set(plant.userData.saveId,plant);
        }
    }
    get enabled(){return !this.detached&&Number.isInteger(this.manager?.gameData?.slotIndex);}
    get now(){return this.a.paused?this.a.pausedAt:performance.now();}
    scalar(object,now=0,times=[]) {
        const out={};for(const [key,value] of Object.entries(object||{})) {
            if(typeof value==='number'&&Number.isFinite(value))out[key]=Math.round((times.includes(key)?value-now:value)*1000)/1000;
            else if(typeof value==='string'||typeof value==='boolean'||value===null)out[key]=value;
            else if(Array.isArray(value)&&value.every(v=>typeof v==='number'||typeof v==='string'))out[key]=value.slice();
        }return out;
    }
    unpack(object,now=0,times=[]) {
        const out={...object};for(const key of times)if(typeof out[key]==='number')out[key]+=now;return out;
    }
    id(plant) {
        if(!plant.userData.saveId)plant.userData.saveId='plant-'+this.nextId++;
        this.plants.set(plant.userData.saveId,plant);return plant.userData.saveId;
    }
    transform(object){
        const compact=values=>values.map(value=>Math.round(value*1000000)/1000000);
        return {p:compact(object.position.toArray()),q:compact(object.quaternion.toArray()),s:compact(object.scale.toArray()),visible:object.visible};
    }
    pose(object,data){if(!data)return;object.position.fromArray(data.p);object.quaternion.fromArray(data.q);object.scale.fromArray(data.s);object.visible=data.visible!==false;}
    tables(){return [...this.a.market.plantingTables,...this.a.market.overflowTables];}
    slotKey(slot){if(!slot)return null;return [this.tables().indexOf(slot.table),slot.table.slots.indexOf(slot)];}
    slot(key){return key?this.tables()[key[0]]?.slots[key[1]]:null;}
    node(plant){return plant.parent?.userData.pottedPlant===plant?plant.parent:plant;}
    parentKind(node) {
        const a=this.a;
        if(node.parent===a.camera)return 'hand';if(node.parent===a.storage.root)return 'storage';
        if(node.parent===a.city.neighborhood?.trunk.root)return 'trunk';
        if(node.parent===a.city.auctionDisplay)return 'auction';
        if(node.parent===a.ocean.root)return 'ocean';if(node.parent===a.market.root)return 'market';
        if(node.parent===a.surfaceWorld||node.parent===a.scene)return 'world';
        return 'static';
    }
    plantRecord(plant,now,storedAt) {
        const id=this.id(plant),a=this.a;
        if(!a.garden.isConnected(plant))return {id,gone:true};
        const state=plant.growthState,node=this.node(plant),container=node===plant?'bare':plant.userData.origin==='clone'&&state.seedling&&!plant.userData.naturalOffset?'clone':'pot';
        // Stored timers are frozen at the moment the plant entered its backpack.
        const auction=a.city.auction;
        const at=storedAt??(auction?.held.item.model===node?auction.startedAt:now);
        const record={id,species:state.species,container,parent:this.parentKind(node),node:this.transform(node),
            pose:this.transform(plant),data:this.scalar(plant.userData),model:this.scalar(node.userData),slot:this.slotKey(node.userData.tableSlot||plant.userData.tableSlot),
            state:this.scalar(state,at,['startedAt','lastGrowthAt','boostStartedAt','boostUntil']),
            buds:state.buds.map(bud=>({i:bud.root.userData.leafSequence,state:this.scalar(bud,at,['pitcherBirthAt']),
                pose:this.transform(bud.root),dead:Boolean(bud.pitcher?.userData.pitcherDead)})),
            pitchers:(state.initialPitchers||[]).map(trap=>({age:trap.bornAt-at,dead:Boolean(trap.root.userData.pitcherDead)}))};
        delete record.model.saveId;delete record.model.growthSpecies;delete record.model.cityThrown;
        for(const key of ['growthBoostUntil','seasonChangedAt','diedAt'])if(typeof record.data[key]==='number')record.data[key]-=at;
        if(record.data.smallBugFeeds)record.data.smallBugFeeds=record.data.smallBugFeeds.map(t=>t-at);
        if(state.vine)record.vineSeed=state.vine.seed;
        if(plant.flower)record.flower=this.scalar(plant.flower,at,['startedAt','bloomAt','blackAt']);
        if(plant.snapStartedAt!==undefined)record.snap=plant.snapStartedAt-at;
        if(plant.stickyMeal)record.prey={big:plant.stickyMeal.bug.big,startedAt:plant.stickyMeal.startedAt-at,
            cover:state.buds.indexOf(plant.stickyMeal.cover),leaf:state.buds.findIndex(b=>b.root===plant.stickyMeal.leaf)};
        return record;
    }
    held(held){return held?{plant:this.id(held.item.plant||held.item.model.userData.pottedPlant),paid:held.paid,grown:held.grown,state:held.item.state,
        stock:held.item.slot?this.a.market.stock.indexOf(held.item.slot):null,stockId:held.item.slot?.id||null}:null;}
    tray(tray,now) {
        return tray?{species:tray.species,stage:tray.stage,startedAt:tray.startedAt===undefined?null:tray.startedAt-now,
            clones:tray.clones.map(clone=>({plant:this.id(clone.plant),fatal:clone.fatal})),pose:this.transform(tray.model)}:null;
    }
    bug(bug,now) {return bug?{data:this.scalar(bug,now,['turnAt','expiresAt']),home:bug.home?.toArray(),pose:this.transform(bug.model)}:null;}
    storedItem(entry) {
        const {id,kind,data,storedAt}=entry;
        const item={id,kind};
        if(kind==='plant')item.held=this.held(entry.held);
        if(kind==='seeds'||kind==='tool'||kind==='food')item.data=this.scalar(data);
        if(kind==='tray')item.data=this.tray(data,storedAt);
        if(kind==='bug')item.data=this.bug(data,storedAt);
        return item;
    }

    restoreStoredItem(saved,now,container=this.a.storage) {
        const a=this.a,kind=saved.kind||'plant';
        const entry={id:saved.id,kind,storedAt:now};
        if(kind==='plant'){
            entry.held=this.restoreHeld(saved.held);
            if(!entry.held)return;
            entry.plant=entry.held.item.plant||entry.held.item.model.userData.pottedPlant;
            entry.model=entry.held.item.model;
        } else {
            if(kind==='tray')entry.data=this.restoreTray(saved.data,now);
            if(kind==='bug')entry.data=this.restoreBug(saved.data,now,true);
            if(kind==='tool')entry.data=a.city.makeTool(saved.data.kind,saved.data);
            if(kind==='food')entry.data=a.city.neighborhood.food.makeItem(saved.data);
            if(kind==='seeds'){
                const carried=a.seeds.heldSeeds;
                entry.data=this.restoreSeeds(saved.data,now);
                a.seeds.heldSeeds=carried;
            }
            entry.model=entry.data.model;
        }
        container.park(entry);
    }

    restoreSeeds(data,now) {
        const seeds=this.a.seeds;
        if(!seeds.giveSeeds(data.species,data.origin==='complimentary'?'Nursery seed drawer':'Collected',now,true,data))
            throw Error('Unable to restore saved seed tray');
        Object.assign(seeds.heldSeeds,data,{heldAt:now});
        return seeds.heldSeeds;
    }

    snapshot() {
        const a=this.a,m=a.market,now=this.now,lab=a.propagation,seeds=a.seeds,rewards=m.rewards;
        for(const plant of a.garden.livingPlants)this.id(plant);
        const parked=new Map();
        for(const entry of [...a.storage.items,...(a.city.neighborhood?.trunk.entries||[]),...(a.city.neighborhood?.drops.items||[])]){
            for(const plant of a.storage.parkedPlants(entry))parked.set(plant,entry.storedAt);
        }
        const records=[];
        for(const [id,plant] of this.plants){
            const record=this.plantRecord(plant,now,parked.get(plant));
            if(!record.gone||this.base.has(id))records.push(record);
            else this.plants.delete(id);
        }
        const job=lab.job?{startedAt:lab.job.startedAt-now,phase:lab.job.phase,tray:this.tray(lab.job.tray,now),
            transfers:lab.job.transfers.map(t=>({kind:t.kind,plant:this.id(t.plant),held:this.held(t.held),source:t.source.toArray(),target:t.target.toArray(),done:t.done}))}:null;
        return {version:1,nextId:this.nextId,plants:records,player:this.player.capture(),
            elapsed:now-a.atmosphere.startedAt,jungleElapsed:now-a.jungle.startedAt,jungleSeed:a.jungle.seed,flashlight:a.atmosphere.flashlightEnabled,
            market:{layoutVersion:4,treatmentUses:{...m.treatmentUses},pestsTreated:m.pestsTreated,treatmentPurchases:m.treatmentPurchases,mysteryPurchases:m.mysteryPurchases,
                balance:m.balanceCents,sold:m.soldCount,inventory:{...m.inventory},seedOfferIndex:m.seedOfferIndex,nurseryStock:m.nurseryStock,
                held:this.held(m.held),stock:m.stock.map(slot=>({id:slot.id,plant:slot.item?this.id(slot.item.model.userData.pottedPlant):null,
                    state:slot.item?.state,restock:slot.restockAt-now})),doors:m.buildings.map(b=>({open:b.open,angle:b.angle}))},
            greenhouseDoors:a.garden.greenhouses.map(h=>({open:h.open,angle:h.angle,targetAngle:h.targetAngle})),
            placed:m.placedPots.map(pot=>this.id(pot.userData.pottedPlant)),
            planted:seeds.planted.map(e=>({plant:this.id(e.plant),below:e.below,layer:e.layer})),
            seeds:seeds.heldSeeds?this.scalar(seeds.heldSeeds):null,
            sown:seeds.sownSeeds.map(s=>({species:s.species,point:s.point.toArray(),below:s.below,layer:s.layer,origin:s.origin,
                bitingHamata:s.bitingHamata,germinates:s.germinates,variegated:s.variegated,
                roomItemId:s.marker.userData.roomItemId,roomItemCode:s.marker.userData.roomItemCode,roomItemLayer:s.marker.userData.roomItemLayer,
                slot:this.slotKey(s.tableSlot),sproutIn:s.sproutAt-now})),
            storage:a.storage.items.map(e=>this.storedItem(e)),storageNext:a.storage.nextId,
            city:a.city.snapshot(this,now),
            lab:{job,output:this.tray(lab.output,now),held:this.tray(lab.heldTray,now),tent:this.tray(lab.tentTray,now),
                parent:lab.parentOutput?this.held(lab.parentOutput.held):null},
            treasures:rewards?{items:rewards.items.map(coin=>({pose:this.transform(coin.model),available:coin.available,respawnIn:coin.respawnAt-now})),
                egg:{pose:this.transform(rewards.egg.model),available:rewards.egg.available,respawnIn:rewards.egg.respawnAt-now,heading:rewards.egg.heading,turnIn:rewards.egg.turnAt-now}}:null,
            bugs:{time:a.bugs.jungleSeconds,next:a.bugs.nextEncounter,nextBig:a.bugs.nextBigEncounter,
                small:this.bug(a.bugs.wildBug,now),big:this.bug(a.bugs.wildBigBug,now),held:this.bug(a.bugs.heldBug,now)},
            tiger:{pose:this.transform(a.tiger.model),target:a.tiger.target.toArray(),nextTree:a.tiger.nextTreeAt-now,
                mode:a.tiger.mode,perch:a.tiger.perches.indexOf(a.tiger.currentPerch),perchUntil:(a.tiger.perchUntil||0)-now,
                flight:a.tiger.flight?{from:a.tiger.flight.from.toArray(),to:a.tiger.flight.to.toArray(),startedAt:a.tiger.flight.startedAt-now,
                    duration:a.tiger.flight.duration,perch:a.tiger.perches.indexOf(a.tiger.flight.perch)}:null},
            ocean:{time:a.ocean.life.time}};
    }
    restorePlant(record,now) {
        const a=this.a,g=a.garden,m=a.market;
        let plant=this.plants.get(record.id);
        if(record.gone){if(plant){const node=this.node(plant);node.parent?.remove(node);}return null;}
        if(!m.catalog[record.species])throw Error('Unknown saved species: '+record.species);
        // New scenery consumes different procedural random numbers. A saved
        // plant's species is authoritative, even if its old base ID now happens
        // to generate a different species. Retain the original static anchor.
        let staticParent=null;
        if(plant&&plant.growthState.species!==record.species) {
            const old=this.node(plant);staticParent=old.parent;old.parent?.remove(old);
            g.livingPlants=g.livingPlants.filter(p=>p!==plant);g.growingPlants=g.growingPlants.filter(s=>s.plant!==plant);
            if(g.pottedPlants)g.pottedPlants=g.pottedPlants.filter(p=>p!==old);
            plant=null;
        }
        if(!plant) {
            if(record.container==='clone')plant=a.propagation.makeClone(record.species,now).plant;
            else if(record.container==='pot')plant=m.makePlant(record.species,{seedling:record.state.seedling,now}).userData.pottedPlant;
            else plant=g.createLivingPlant(record.species,{seedling:record.state.seedling,now});
            if(staticParent&&record.parent==='static')staticParent.add(this.node(plant));
            if(this.base.has(record.id))this.base.set(record.id,plant);
        }
        // A seed-grown bare plant can later be lifted into a pot without changing its ID.
        let node=this.node(plant);
        if(record.container!=='bare'&&node===plant) {
            const shell=m.makePlant(record.species,{seedling:record.state.seedling,now});
            const placeholder=shell.userData.pottedPlant;g.livingPlants=g.livingPlants.filter(p=>p!==placeholder);
            g.growingPlants=g.growingPlants.filter(s=>s.plant!==placeholder);shell.remove(placeholder);
            shell.add(plant);shell.userData.pottedPlant=plant;node=shell;
        }
        this.plants.set(record.id,plant);
        // Fresh retail previews must not leak newly rolled vigor/retail traits
        // into an older saved plant whose version did not contain those fields.
        for(const key of ['origin','shopStock','onRetailShelf','retailSection','shopSeedGrown','shopBaby','shopLarge','seedVigor','retailConfigured','pestInfested'])
            if(!(key in record.data))delete plant.userData[key];
        Object.assign(plant.userData,this.unpack(record.data,now,['growthBoostUntil','seasonChangedAt','diedAt']));
        if(plant.userData.smallBugFeeds)plant.userData.smallBugFeeds=plant.userData.smallBugFeeds.map(at=>at+now);
        Object.assign(node.userData,record.model);
        if(node!==plant){node.userData.pottedPlant=plant;node.userData.species=record.species;}
        const parent={hand:a.camera,storage:a.storage.root,trunk:a.city.neighborhood?.trunk.root,ocean:a.ocean.root,market:m.root,auction:a.city.auctionDisplay,world:a.scene}[record.parent];
        if(parent)parent.add(node);else if(!node.parent)a.scene.add(node);
        this.pose(node,record.node);this.pose(plant,record.pose);
        const slot=this.slot(record.slot);if(slot){node.userData.tableSlot=slot;slot.occupant=node;
            if(slot.table.overflow&&this.loadingLayoutVersion<4)node.position.copy(slot.point);}
        const state=plant.growthState;
        for(const bud of state.buds)if(bud.root.parent)m.disposePlantModel(bud.root);
        g.retiringOrgans=g.retiringOrgans.filter(organ=>{
            for(let parent=organ.root;parent;parent=parent.parent)if(parent===plant) {
                m.disposePlantModel(organ.root);for(const {material} of organ.colors)material.dispose();return false;
            }
            return true;
        });
        if(plant.flower){m.disposePlantModel(plant.flower.root);plant.flower.witheredMaterials.forEach(material=>material.dispose());plant.flower=null;}
        Object.assign(state,this.unpack(record.state,now,['startedAt','lastGrowthAt','boostStartedAt','boostUntil']));
        state.lastGrowthAt=now;state.buds=[];
        if(record.vineSeed!==undefined&&!plant.userData.bitingHamata){const vine=a.nepenthesVines.ensure(state);vine.seed=record.vineSeed;vine.signature='';}
        for(const saved of record.buds) {
            const bud=g.newGrowthBud(state,saved.i);
            const bounded={targetSize:bud.targetSize,baseNodeHeight:bud.baseNodeHeight,basePitcherY:bud.basePitcherY,basePitcherScale:bud.basePitcherScale,vineSequence:bud.vineSequence};
            const position=bud.root.position.clone();
            const growthRotation=bud.root.rotation.clone();
            Object.assign(bud,this.unpack(saved.state,now,['pitcherBirthAt']));bud.mature=false;
            if((record.state.growthBoundsVersion||0)<2) {
                Object.assign(bud,bounded);bud.root.position.copy(position);
            } else this.pose(bud.root,saved.pose);
            if(!record.state.growthPoseVersion)bud.root.rotation.copy(growthRotation);
            state.buds.push(bud);
        }
        state.lastLeafSize=Math.min(1.2,record.state.lastLeafSize||1);state.growthBoundsVersion=2;state.growthPoseVersion=1;
        for(const [i,saved] of record.pitchers.entries())if(state.initialPitchers[i]) {
            const trap=state.initialPitchers[i];trap.bornAt=now+saved.age;
            if(saved.dead){trap.root.userData.pitcherDead=true;a.lifecycle.tint(trap.root,1,true);}
        }
        // Render progress once without advancing the saved biological age, including
        // stored/dead plants. Subsequent frames honor their normal frozen state.
        const stored=plant.userData.inStorage,dead=plant.userData.dead;
        plant.userData.inStorage=false;plant.userData.dead=false;
        const others=g.growingPlants,living=g.livingPlants,retiring=g.retiringOrgans,effects=g.feedingEffects;
        g.growingPlants=[state];g.livingPlants=[plant];g.retiringOrgans=[];g.feedingEffects=[];g.updatePlantGrowth(now);
        g.growingPlants=others;g.livingPlants=living;g.retiringOrgans=retiring;g.feedingEffects=effects;
        if(this.restoredGrowth)this.restoredGrowth.add(state);
        else{
            g.growingPlants=g.growingPlants.filter(s=>s!==state);
            if(!dead)g.growingPlants.push(state);
        }
        plant.userData.inStorage=stored;plant.userData.dead=dead;
        Object.assign(plant.userData,this.unpack(record.data,now,['growthBoostUntil','seasonChangedAt','diedAt']));
        if(plant.userData.smallBugFeeds)plant.userData.smallBugFeeds=plant.userData.smallBugFeeds.map(at=>at+now);
        plant.userData.saveId=record.id;
        this.pose(plant,record.pose);
        if(slot?.table.overflow&&this.loadingLayoutVersion<4)node.position.copy(slot.point);
        for(const [i,saved] of record.buds.entries()) {
            const bud=state.buds[i];if(!bud)continue;
            if(saved.state.pitcherBirthAt!==undefined)bud.pitcherBirthAt=now+saved.state.pitcherBirthAt;
            if(saved.dead&&bud.pitcher){bud.pitcher.userData.pitcherDead=true;a.lifecycle.tint(bud.pitcher,1,true);}
        }
        if(record.flower&&(!plant.userData.bitingHamata||record.flower.bitingSeeds)) {
            g.varieties.sproutFlower(plant,now);
            Object.assign(plant.flower,this.unpack(record.flower,now,['startedAt','bloomAt','blackAt']));plant.flower.done=false;
            g.varieties.updateFlower(plant,now);
        }
        if(record.snap!==undefined)plant.snapStartedAt=now+record.snap;
        if(record.prey&&plant.feedingLeaf) {
            const oldBuds=state.buds.slice(),next=state.next,limit=state.limit;
            if(record.prey.leaf>=0&&oldBuds[record.prey.leaf])plant.feedingLeaf=oldBuds[record.prey.leaf].root;
            g.attachStickyPrey(plant,a.bugs.createBug(record.prey.big),now+record.prey.startedAt);
            const extra=state.buds.pop();extra.root.parent?.remove(extra.root);state.buds=oldBuds;state.next=next;state.limit=limit;
            plant.stickyMeal.cover=oldBuds[record.prey.cover];
        }
        g.provenance.assign(plant,record.data.origin||'wild',record.data.variegated);
        g.resetAdultScale(plant);
        if(plant.userData.bitingHamata)a.city.biting.decorate(plant);
        if(record.species==='cephalotus') {
            plant.userData.dormant=false;state.dormancyVisualActive=false;state.dormancySeconds=0;
            if(state.baseFoliageShed) {
                for(const root of state.initialFoliage)root.visible=root===state.cotyledons?(plant.userData.seedGrowth||0)<.45:true;
                for(const bud of state.buds)bud.root.visible=true;
            }
            state.baseFoliageShed=false;state.dormancyShedThrough=-1;
        }
        if(dead)a.lifecycle.tint(plant,1,true);else if(plant.userData.dormant)a.lifecycle.tint(plant,1);
        a.lifecycle.applyDormancyAppearance(plant);
        return plant;
    }
    restoreHeld(data) {
        if(!data)return null;const plant=this.plants.get(data.plant);if(!plant)return null;
        const model=this.node(plant),slot=data.stockId?this.a.market.stock.find(s=>s.id===data.stockId):
            data.stock===null?null:this.a.market.stock.find(s=>s.item?.model===model)||this.a.market.stock[data.stock];
        const item=slot?.item?.model===model?slot.item:{species:plant.growthState.species,model,plant,slot,state:data.state};
        return {paid:data.paid,grown:data.grown,item};
    }
    restoreTray(data,now) {
        if(!data)return null;const lab=this.a.propagation,tray=lab.makeTray(data.species);Object.assign(tray,{stage:data.stage});
        if(data.startedAt!==null)tray.startedAt=now+data.startedAt;
        lab.root.add(tray.model);this.pose(tray.model,data.pose);
        tray.clones=data.clones.map(saved=>{const plant=this.plants.get(saved.plant),model=this.node(plant);tray.model.add(model);return {plant,model,fatal:saved.fatal};});
        return tray;
    }
    restoreBug(data,now,held=false) {
        if(!data)return null;const a=this.a,bug=a.bugs.createBug(data.data.big);
        Object.assign(bug,this.unpack(data.data,now,['turnAt','expiresAt']));if(data.home)bug.home=new THREE.Vector3().fromArray(data.home);
        (held?a.camera:a.jungle.root).add(bug.model);this.pose(bug.model,data.pose);return bug;
    }
    async load(snapshot,loading) {
        if(!snapshot)return;
        if(snapshot.version!==1)throw Error('Unsupported nursery save version. Your original slot has not been overwritten.');
        this.restoring=true;
        const a=this.a,m=a.market,lab=a.propagation,seeds=a.seeds,now=performance.now();
        this.loadingLayoutVersion=snapshot.market.layoutVersion||1;
        this.nextId=snapshot.nextId;
        a.atmosphere.startedAt=now-snapshot.elapsed;a.jungle.startedAt=now-snapshot.jungleElapsed;
        if(snapshot.jungleSeed!==undefined)a.jungle.seed=snapshot.jungleSeed;
        a.atmosphere.flashlightEnabled=snapshot.flashlight;
        // Restore world layer before hands; ocean entry must not reject a saved tray.
        this.player.restore(snapshot.player);
        this.restoredGrowth=new Set();
        let frameDeadline=performance.now()+12;
        for(const record of snapshot.plants){
            this.restorePlant(record,now);
            if(loading&&performance.now()>=frameDeadline){
                await loading.checkpoint();
                frameDeadline=performance.now()+12;
            }
        }
        a.garden.growingPlants=a.garden.growingPlants.filter(state=>!this.restoredGrowth.has(state));
        for(const state of this.restoredGrowth)if(!state.plant.userData.dead)a.garden.growingPlants.push(state);
        this.restoredGrowth=null;
        m.balanceCents=snapshot.market.balance;m.soldCount=snapshot.market.sold;
        m.inventory={...snapshot.market.inventory};m.seedOfferIndex=snapshot.market.seedOfferIndex;m.nurseryStock=snapshot.market.nurseryStock||[];
        m.treatmentUses={...(snapshot.market.treatmentUses||{})};m.pestsTreated=snapshot.market.pestsTreated||0;m.treatmentPurchases=snapshot.market.treatmentPurchases||0;m.mysteryPurchases=snapshot.market.mysteryPurchases||0;
        for(const [i,saved] of snapshot.market.stock.entries()) {
            const slot=saved.id?m.stock.find(s=>s.id===saved.id):m.stock[i];if(!slot)continue;slot.restockAt=now+saved.restock;
            const plant=this.plants.get(saved.plant);
            slot.item=plant?{slot,species:slot.species,model:this.node(plant),plant,state:saved.state}:null;
            if(plant){m.departmentStore.configure(plant,slot,false);
                if(saved.state==='shelf'){m.root.add(slot.item.model);slot.item.model.position.copy(slot.home);slot.item.model.scale.setScalar(slot.displayScale||.8);slot.item.model.visible=true;}}
        }
        m.held=this.restoreHeld(snapshot.market.held);
        if(m.held){a.camera.add(m.held.item.model);this.pose(m.held.item.model,snapshot.plants.find(p=>p.id===snapshot.market.held.plant).node);}
        m.placedPots=snapshot.placed.map(id=>this.plants.get(id)).filter(Boolean).map(p=>this.node(p));
        seeds.planted=snapshot.planted.map(e=>({...e,plant:this.plants.get(e.plant)})).filter(e=>e.plant);
        if(this.loadingLayoutVersion<3)for(const node of [...m.placedPots,...seeds.planted.map(e=>e.plant)])m.departmentStore.migrateObstructed(node);
        for(const data of snapshot.sown) {
            const marker=seeds.makeSeedMarker(data.species),point=new THREE.Vector3().fromArray(data.point);marker.position.copy(point);
            if(data.roomItemId)Object.assign(marker.userData,{roomItemId:data.roomItemId,roomItemCode:data.roomItemCode,roomItemLayer:data.roomItemLayer});
            const tableSlot=this.slot(data.slot);
            if(tableSlot?.table.overflow&&this.loadingLayoutVersion<4){point.copy(tableSlot.point);marker.position.copy(point);}
            (data.layer==='ocean'?a.ocean.root:a.scene).add(marker);if(tableSlot)tableSlot.occupant=marker;
            if(this.loadingLayoutVersion<3&&m.departmentStore.migrateObstructed(marker))point.copy(marker.position);
            seeds.sownSeeds.push({...data,marker,point,tableSlot:marker.userData.tableSlot||tableSlot,sproutAt:now+data.sproutIn});
        }
        a.storage.nextId=snapshot.storageNext||1;
        for(const item of snapshot.storage||[])this.restoreStoredItem(item,now);
        if(snapshot.seeds)this.restoreSeeds(snapshot.seeds,now);
        lab.output=this.restoreTray(snapshot.lab.output,now);lab.heldTray=this.restoreTray(snapshot.lab.held,now);lab.tentTray=this.restoreTray(snapshot.lab.tent,now);
        if(lab.heldTray)lab.carryTray();
        if(snapshot.lab.parent){const held=this.restoreHeld(snapshot.lab.parent);lab.parentOutput={held,plant:held.item.plant,model:held.item.model};lab.root.add(held.item.model);held.item.model.position.copy(lab.parentPoint);}
        if(snapshot.lab.job) {
            const data=snapshot.lab.job,tray=this.restoreTray(data.tray,now);
            const transfers=data.transfers.map(t=>{const plant=this.plants.get(t.plant),model=this.node(plant);lab.root.add(model);
                return {...t,plant,model,held:this.restoreHeld(t.held),source:new THREE.Vector3().fromArray(t.source),target:new THREE.Vector3().fromArray(t.target)};});
            // Already-transferred clones belong to the tray, not the tube.
            for(const t of transfers)if(t.done){t.done=false;lab.finishTransfer(t,{tray});}
            lab.job={startedAt:now+data.startedAt,phase:data.phase,tray,transfers};lab.advanceRobot(now);
        }
        for(const [i,data] of snapshot.market.doors.entries()) {
            const b=m.buildings[i];b.open=data.open;b.angle=data.angle;b.doorPivot.rotation.y=data.angle;m.updateDoorBox(b);
        }
        for(const [i,data] of snapshot.greenhouseDoors.entries()) {
            const h=a.garden.greenhouses[i];h.open=data.open;h.angle=data.angle;h.targetAngle=data.targetAngle;
            h.pivot.rotation.y=data.angle;h.pivot.updateMatrixWorld(true);h.doorBox.setFromObject(h.doorLeaf);
        }
        const rewards=m.rewards;
        if(rewards&&snapshot.treasures) {
            for(const [i,data] of snapshot.treasures.items.entries()){const c=rewards.items[i];this.pose(c.model,data.pose);c.available=data.available;c.respawnAt=now+data.respawnIn;c.model.visible=c.available;}
            const data=snapshot.treasures.egg,e=rewards.egg;this.pose(e.model,data.pose);Object.assign(e,{available:data.available,heading:data.heading,respawnAt:now+data.respawnIn,turnAt:now+data.turnIn});e.model.visible=e.available;
            rewards.lastPlayer=null;rewards.lastActive=false;
        }
        const b=snapshot.bugs;a.bugs.jungleSeconds=b.time;a.bugs.nextEncounter=b.next;a.bugs.nextBigEncounter=b.nextBig;
        a.bugs.wildBug=this.restoreBug(b.small,now);a.bugs.wildBigBug=this.restoreBug(b.big,now);a.bugs.heldBug=this.restoreBug(b.held,now,true);
        if(snapshot.tiger){
            const t=a.tiger,data=snapshot.tiger;this.pose(t.model,data.pose);t.target.fromArray(data.target);t.nextTreeAt=now+data.nextTree;t.contactGraceUntil=now+5000;
            // Resume normal tree roaming, but do not restart an attack on load.
            t.mode=data.mode==='pounce'?'walk':data.mode||'walk';t.currentPerch=t.perches[data.perch];t.perchUntil=now+data.perchUntil;
            if(data.flight)t.flight={from:new THREE.Vector3().fromArray(data.flight.from),to:new THREE.Vector3().fromArray(data.flight.to),
                startedAt:now+data.flight.startedAt,duration:data.flight.duration,perch:t.perches[data.flight.perch]};
        }
        if(snapshot.ocean)a.ocean.life.time=snapshot.ocean.time;
        a.city.restore(snapshot.city,this,now);
        m.enforceOverflow();
        // Rebuilding a large collection is not elapsed gameplay. In particular,
        // do not consume a short leaf-fade or pest countdown during restoration.
        a.lifecycle.lastUpdate=performance.now();m.departmentStore.lastPestUpdate=a.lifecycle.lastUpdate;m.updateWallet();this.restoring=false;this.lastSaveAt=now;
        if(m.departmentStore.migratedPlants)m.notify('Expanded shop',m.departmentStore.migratedPlants+' plants that would overlap new shop fixtures were moved safely to overflow. Their growth, traits and ownership are unchanged.',12000);
    }
    capture() {
        const data=this.manager.gameData,snapshot=this.snapshot();
        const clock=this.a.atmosphere.stateAt(snapshot.elapsed/1000);
        const owned=snapshot.plants.filter(p=>!p.gone&&p.data.owned);
        this.lastCapturedAt=Math.max(Date.now(),(data.lastSaved||0)+1,(this.lastCapturedAt||0)+1);
        return {...data,nurseryState:snapshot,money:snapshot.market.balance/100,coins:snapshot.market.balance/100,
            gameDay:clock.dayIndex+1,gameHour:(8+snapshot.elapsed/1000/clock.cycleSeconds*24)%24,
            totalSpecies:new Set(owned.map(p=>p.species)).size,plantCount:owned.length,
            lastSaved:this.lastCapturedAt};
    }

    reportFailure(error,notify) {
        if(this.status)this.status.textContent='Save failed · Last successful save kept';
        if(notify||!this.saveErrorShown){
            console.error('Collection save failed:',error);
            this.manager.showNotification('Could not save this collection. Your last successful save is still available.','error');
            this.saveErrorShown=true;
        }
        return false;
    }

    commit(updated,notify=false) {
        const data=this.manager.gameData;
        this.writing=CollectionStore.write(updated).then(()=>{
            Object.assign(data,updated);
            CollectionStore.setLast(data.slotIndex);
            this.lastSaveAt=performance.now();
            this.saveErrorShown=false;
            if(!this.a.paused)this.manager.updatePlantCollection();
            if(this.status)this.status.textContent='Saved · '+new Date(data.lastSaved).toLocaleTimeString();
            if(notify)this.manager.showNotification('Collection saved.','success');
            return true;
        },error=>this.reportFailure(error,notify)).finally(()=>{
            this.writing=null;
            if(this.saveAgain){
                this.saveAgain=false;
                this.queueSave();
            }
        });
        return this.writing;
    }

    save(notify=false) {
        if(!this.enabled||this.restoring||this.failed)return false;
        if(this.writing){this.saveAgain=true;return true;}
        clearTimeout(this.pending);this.pending=null;
        try {
            this.commit(this.capture(),notify);
            return true;
        } catch(error) {
            return this.reportFailure(error,notify);
        }
    }

    async flush(notify=false) {
        if(!this.enabled||this.restoring||this.failed)return false;
        if(this.writing)await this.writing;
        return this.save(notify)&&!!await this.writing;
    }

    queueSave() {
        if(!this.enabled||this.pending||this.a.paused)return;
        this.pending=setTimeout(()=>{
            this.pending=null;
            this.save();
        },350);
    }

    saveOnExit() {
        if(!this.enabled||this.restoring||this.failed||performance.now()-(this.lastExitAt??-Infinity)<450)return;
        this.lastExitAt=performance.now();
        try {
            const updated=this.capture();
            CollectionStore.recover(updated);
            if(!this.writing)this.commit(updated);
        } catch(error) {this.reportFailure(error,false);}
    }

    install() {
        if(!this.enabled)return;
        window.addEventListener('pagehide',()=>this.saveOnExit());window.addEventListener('beforeunload',()=>this.saveOnExit());
        document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')this.saveOnExit();});
        const actionKeys=new Set(['KeyE','KeyG','KeyZ','KeyD','KeyC','KeyT','KeyY']);
        document.addEventListener('keyup',event=>{if(actionKeys.has(event.code))this.queueSave();});
        this.timer=setInterval(()=>{if(!this.a.paused)this.save();},5000);
        CollectionStore.setLast(this.manager.gameData.slotIndex);this.queueSave();
    }
}
