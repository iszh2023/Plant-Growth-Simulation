// The backpack retains live item instances and freezes gameplay clocks while they are stowed.
class PlantStorage {
    constructor({market,display,controls,menus,stopMovement,canUse=()=>true}) {
        this.market=market;this.camera=market.camera;this.controls=controls;this.menus=menus;
        this.stopMovement=stopMovement;this.canUse=canUse;this.items=[];this.nextId=1;this.capacity=25;
        this.root=new THREE.Group();this.root.name='Backpack contents';this.root.visible=false;this.camera.add(this.root);
        market.storage=this;menus.storage=this;
        this.modal=document.createElement('div');this.modal.className='plant-storage-modal';this.modal.hidden=true;
        this.modal.innerHTML='<section class="plant-storage-panel" role="dialog" aria-modal="true" aria-labelledby="plant-storage-title">'+
            '<button class="exploration-close" aria-label="Close backpack">×</button><h2 id="plant-storage-title">Backpack · Z</h2>'+
            '<p class="backpack-count"></p><p>Press Z to stow what you’re carrying. Stored plants and clone trays pause growth.</p>'+
            '<div class="plant-storage-list"></div><p class="plant-storage-feedback" role="status"></p></section>';
        display.append(this.modal);this.list=this.modal.querySelector('.plant-storage-list');
        this.feedback=this.modal.querySelector('.plant-storage-feedback');
        this.modal.querySelector('button').onclick=()=>this.close(true);
        this.modal.addEventListener('click',event=>{if(event.target===this.modal)this.close(true);});
        document.addEventListener('keydown',event=>{
            if(!window.activeNurseryGame||window.activeNurseryGame.paused||/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)||
                event.metaKey||event.ctrlKey||event.altKey)return;
            if(event.code==='KeyZ') {
                event.preventDefault();event.stopImmediatePropagation();if(event.repeat)return;
                if(this.open)this.close(true);
                else if(market.city?.neighborhood?.driving.driving)this.notify('Get out of your car to use the backpack.');
                else if(!this.canUse())market.notify('Storage','Wait until you have landed or recovered.');
                else if(this.current())this.storeHeld();
                else this.show();
            } else if(this.open&&event.code==='Escape') {
                event.preventDefault();event.stopImmediatePropagation();this.close(false);
            } else if(this.open&&event.code==='Tab') {
                const buttons=[...this.modal.querySelectorAll('button:not(:disabled)')],i=buttons.indexOf(document.activeElement);
                event.preventDefault();event.stopImmediatePropagation();buttons[(i+(event.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
            }
        },true);
    }
    get open(){return !this.modal.hidden;}
    current() {
        const m=this.market;
        if(m.held)return {kind:'plant',held:m.held,model:m.held.item.model,plant:m.held.item.model.userData.pottedPlant||m.held.item.plant};
        if(m.seedSystem?.heldSeeds)return {kind:'seeds',data:m.seedSystem.heldSeeds,model:m.seedSystem.heldSeeds.model};
        if(m.bugs?.heldBug)return {kind:'bug',data:m.bugs.heldBug,model:m.bugs.heldBug.model};
        if(m.propagation?.heldTray)return {kind:'tray',data:m.propagation.heldTray,model:m.propagation.heldTray.model};
        if(m.city?.heldTool)return {kind:'tool',data:m.city.heldTool,model:m.city.heldTool.model};
        const food=m.city?.neighborhood?.food?.held;
        if(food)return {kind:'food',data:food,model:food.model};
        return null;
    }

    handsFree(){return !this.current()&&!this.market.seedSystem?.scatterAnimations.length&&this.market.city?.neighborhood?.airport?.suitcase!=='held';}

    notify(message) {
        if(this.market.active)this.market.notify('Backpack',message);
        else this.market.city?.notice('Backpack',message);
    }

    name(entry) {
        const title=species=>this.market.catalog[species].name;
        switch(entry.kind){
            case 'plant': return (entry.plant.userData.bitingHamata?'Biting ':'')+title(entry.held.item.species);
            case 'seeds': return (entry.data.bitingHamata?'Biting Hamata':title(entry.data.species))+' seeds';
            case 'bug': return entry.data.big?'Large jungle beetle':'Jungle beetle';
            case 'tray': return title(entry.data.species)+' clone tray';
            case 'tool': return this.market.city.toolName(entry.data);
            case 'food': return entry.data.label;
        }
    }

    takeFromHand(entry) {
        const m=this.market;
        switch(entry.kind) {
            case 'plant': m.held=null;break;
            case 'seeds': m.seedSystem.heldSeeds=null;break;
            case 'bug': m.bugs.heldBug=null;break;
            case 'tray': m.propagation.heldTray=null;break;
            case 'tool': m.city.heldTool=null;break;
            case 'food': m.city.neighborhood.food.clearHand();break;
        }
    }

    storeHeld(now=performance.now()) {
        const m=this.market,entry=this.current();
        if(!entry)return false;
        if(entry.kind==='plant'&&!entry.held.paid){
            this.notify('Pay at checkout before putting this plant in your backpack.');return false;
        }
        if(this.items.length>=this.capacity){this.notify('Backpack full · '+this.capacity+' / '+this.capacity+'.');return false;}
        this.prepareForStorage(entry);
        this.park({...entry,id:this.nextId++,storedAt:now});
        this.takeFromHand(entry);
        this.notify(this.name(entry)+' stowed · '+this.items.length+' / '+this.capacity+'.');
        return true;
    }

    prepareForStorage(entry) {
        const m=this.market;
        if(entry.kind==='plant') {
            const {plant,model}=entry;
            m.botanicals.vines?.detach(plant);
            for(const object of [model,plant]) {
                const slot=object.userData.tableSlot;
                if(slot?.occupant===model||slot?.occupant===plant)slot.occupant=null;
                delete object.userData.tableSlot;
            }
            m.placedPots=m.placedPots.filter(pot=>pot!==model);
            m.botanicals.pottedPlants=(m.botanicals.pottedPlants||[]).filter(pot=>pot!==model);
        }
    }

    parkedPlants(entry) {
        if(entry.kind==='plant')return [entry.plant];
        if(entry.kind==='tray')return entry.data.clones.map(clone=>clone.plant);
        return [];
    }

    park(entry) {
        this.root.add(entry.model);entry.model.visible=false;
        for(const plant of this.parkedPlants(entry))plant.userData.inStorage=true;
        this.items.push(entry);
    }

    discardHeld() {
        const entry=this.current(),m=this.market;
        if(!entry)return false;
        if(entry.kind==='plant'&&!entry.held.paid){this.notify('Pay for the plant or return it to its shelf.');return false;}
        this.takeFromHand(entry);
        if(entry.kind==='plant')m.removeOwnedPlant(entry.model);
        else if(entry.kind==='tray') {
            for(const clone of entry.data.clones)m.removeOwnedPlant(clone.model);
            m.disposePlantModel(entry.model);
        } else if(entry.kind==='bug')m.bugs.clearBug(entry.data);
        else if(entry.kind==='seeds')m.seedSystem.dispose(entry.model);
        else if(entry.kind==='food')entry.model.parent?.remove(entry.model);
        else m.city.disposeTool(entry.data);
        return true;
    }
    restoreClocks(plant,elapsed,now) {
        const state=plant.growthState;
        const shift=(object,keys)=>{for(const key of keys)if(Number.isFinite(object?.[key]))object[key]+=elapsed;};
        shift(state,['startedAt','lastGrowthAt','boostStartedAt','boostUntil']);
        if(state)state.lastGrowthAt=now;
        for(const trap of state?.initialPitchers||[])shift(trap,['bornAt']);
        for(const bud of state?.buds||[])shift(bud,['pitcherBirthAt']);
        shift(plant.flower,['startedAt','bloomAt','blackAt']);
        shift(plant,['snapStartedAt']);shift(plant.stickyMeal,['startedAt']);
        shift(plant.userData,['growthBoostUntil','seasonChangedAt','diedAt']);
        if(plant.userData.smallBugFeeds)plant.userData.smallBugFeeds=plant.userData.smallBugFeeds.map(at=>at+elapsed);
        for(const organ of this.market.botanicals.retiringOrgans||[]) {
            for(let parent=organ.root;parent;parent=parent.parent)if(parent===plant){shift(organ,['startedAt']);break;}
        }
    }
    retrieve(id,now=performance.now()) {
        const entry=this.items.find(item=>item.id===id);
        if(!entry)return false;
        if(!this.handsFree()){this.feedback.textContent='Free your hands before retrieving an item.';return false;}
        if(!this.canUse()){this.feedback.textContent='Wait until you have landed or recovered.';return false;}
        if(!this.canUnpack(entry)){
            this.feedback.textContent='Pick up complimentary seed trays inside your nursery.';return false;
        }
        this.unpackToHand(entry,now);
        this.items=this.items.filter(item=>item!==entry);
        this.close(true);this.notify('Retrieved '+this.name(entry)+'.');return true;
    }

    canUnpack(entry) {
        const m=this.market;
        return entry.kind!=='seeds'||entry.data.origin!=='complimentary'||(!m.city.ocean.active&&
            Math.abs(m.localPosition().y-2)<=5&&m.contains(m.workplace,m.localPosition(),.12));
    }

    unpackToHand(entry,now) {
        const m=this.market;
        const elapsed=Math.max(0,now-entry.storedAt);
        for(const plant of this.parkedPlants(entry)){
            this.restoreClocks(plant,elapsed,now);plant.userData.inStorage=false;
        }
        this.camera.add(entry.model);entry.model.visible=true;
        switch(entry.kind) {
            case 'plant':
                m.held=entry.held;entry.model.position.set(.52,-.65,-1.35);
                entry.model.rotation.set(0,-.25,0);entry.model.scale.setScalar(.48);break;
            case 'seeds': m.seedSystem.heldSeeds=entry.data;entry.data.heldAt=now;break;
            case 'bug': m.bugs.heldBug=entry.data;break;
            case 'tray': m.propagation.heldTray=entry.data;m.propagation.carryTray();break;
            case 'tool': m.city.carryTool(entry.data);break;
            case 'food': m.city.neighborhood.food.hold(entry.data);break;
        }
    }

    detail(entry) {
        if(entry.kind==='plant'){
            const p=entry.plant.userData;
            return (p.dead?'Dead':p.lifeStage==='adult'?'Mature':'Growing seedling')+(p.variegated?' · Variegated':'')+(p.origin?' · '+p.origin:'');
        }
        if(entry.kind==='seeds')return entry.data.count+' seeds · '+(entry.data.bitingHamata?'50% sprout chance each':entry.data.origin);
        if(entry.kind==='tray')return entry.data.clones.length+' clones · '+(entry.data.stage==='ready'?'Acclimated':'Needs acclimation');
        if(entry.kind==='tool'&&entry.data.kind==='pesticide')return entry.data.uses+' uses';
        if(entry.kind==='food')return 'Restores '+Math.round(entry.data.restoration*100)+'% hunger'+
            (entry.data.health?' and '+entry.data.health+' health':'');
        return 'Ready to carry';
    }

    show() {
        this.menus.shop?.close(false);this.menus.homeShop?.close(false);this.menus.trunk?.close(false);
        this.menus.closeTravel(false);this.menus.toggleHelp(false);this.stopMovement();this.controls.unlock();
        this.feedback.textContent='';this.modal.hidden=false;this.list.replaceChildren();
        this.modal.querySelector('.backpack-count').textContent=this.items.length+' / '+this.capacity+' items'+
            (this.capacity>25?' · Suitcase stowed (+10 slots)':'');
        if(!this.items.length) {
            const empty=document.createElement('p');empty.className='plant-storage-empty';empty.textContent='Backpack empty. Hold an item and press Z to stow it.';this.list.append(empty);
        }
        const addButton=(name,description,action)=>{
            const button=document.createElement('button');button.type='button';
            const title=document.createElement('strong'),detail=document.createElement('span');
            title.textContent=name;detail.textContent=description;
            button.append(title,detail);button.onclick=action;this.list.append(button);
            return button;
        };
        for(const entry of this.items) {
            const button=addButton(this.name(entry),this.detail(entry)+' · Retrieve',()=>this.retrieve(entry.id));
            button.dataset.storedItem=entry.id;
            if(entry.kind==='plant')button.dataset.storedPlant=entry.id;
        }
        for(const [species,uses] of Object.entries(this.market.treatmentUses)) {
            if(uses<=0)continue;
            addButton(this.market.catalog[species].name+' pesticide',uses+' uses at the belt · Equip bottle',()=>{
                if(this.market.city.equipPesticide(species))this.close(true);
                else this.feedback.textContent='Free your hands before equipping a bottle.';
            });
        }
        this.modal.querySelector('button').focus();
    }
    close(relock=false) {
        if(!this.open)return;
        this.modal.hidden=true;this.stopMovement();document.activeElement?.blur();
        if(relock&&!window.activeNurseryGame?.paused)this.controls.lock();
    }
    shiftTime(milliseconds){for(const entry of this.items)entry.storedAt+=milliseconds;}
}
