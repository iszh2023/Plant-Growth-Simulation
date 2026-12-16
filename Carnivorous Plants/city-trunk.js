class CityTrunk {
    constructor(neighborhood) {
        this.neighborhood=neighborhood;this.city=neighborhood.city;this.car=neighborhood.driving;
        this.entries=[];this.nextId=1;
        this.root=new THREE.Group();this.root.name='Plant cargo';this.root.visible=false;this.car.car.root.add(this.root);
        this.attachToCar();
        this.modal=document.createElement('div');this.modal.className='home-shop-modal car-trunk-modal';this.modal.hidden=true;
        this.modal.innerHTML='<section class="home-shop-panel" role="dialog" aria-modal="true" aria-labelledby="trunk-title">'+
            '<button type="button" class="exploration-close" aria-label="Close trunk">×</button><h2 id="trunk-title">Car trunk</h2>'+
            '<p>Carry a plant or seed packet to load it. Plants pause growth during transport.</p>'+
            '<div class="car-trunk-actions"><button type="button" class="car-trunk-load"></button>'+
            '<button type="button" class="car-trunk-travel">Travel</button></div><div class="home-shop-products"></div>'+
            '<p class="home-shop-status" role="status"></p></section>';
        neighborhood.display.append(this.modal);
        this.list=this.modal.querySelector('.home-shop-products');
        this.feedback=this.modal.querySelector('.home-shop-status');
        this.loadButton=this.modal.querySelector('.car-trunk-load');
        this.modal.querySelector('.exploration-close').onclick=()=>this.close(true);
        this.loadButton.onclick=()=>this.load();
        this.modal.querySelector('.car-trunk-travel').onclick=()=>neighborhood.menus.openTravel();
        this.modal.addEventListener('click',event=>{if(event.target===this.modal)this.close(true);});
        document.addEventListener('keydown',event=>{
            if(!this.open||!['Escape','Tab'].includes(event.code))return;
            event.preventDefault();event.stopImmediatePropagation();
            if(event.code==='Escape'){this.close(false);return;}
            const buttons=[...this.modal.querySelectorAll('button:not(:disabled)')];
            const i=buttons.indexOf(document.activeElement);
            buttons[(i+(event.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
        },true);
    }

    attachToCar() {
        const {models}=this.neighborhood,{root,shell,long,wide}=this.car.car;
        root.add(this.root);
        this.hinge=new THREE.Group();this.hinge.position.set(0,1.02,-long*.51);shell.add(this.hinge);
        models.box(this.hinge,models.paint(Number('0x'+this.car.tuning.color.slice(1))),0,.018,-long*.232,wide*1.75,.075,long*.46);
        models.box(this.hinge,models.materials.alloy,0,.057,-long*.433,.28,.031,.091);
        models.box(shell,models.materials.iron,0,1.016,-long*.724,wide*1.59,.039,long*.39);
    }

    get open(){return !this.modal.hidden;}
    get bag(){return this.city.market.storage;}

    nearVehicle() {
        const {car,city,neighborhood}=this;
        return !car.borrowed&&car.layer===neighborhood.playerLayer()&&!car.diving&&
            (car.driving||city.camera.position.distanceTo(car.position.clone().add(new THREE.Vector3(0,.85,0)))<4.0);
    }

    handleKey(event) {
        if(!this.open&&!this.nearVehicle())return false;
        event.preventDefault();event.stopImmediatePropagation();
        if(event.repeat)return true;
        if(this.open)this.close(true);
        else this.show();
        return true;
    }

    show() {
        if(!this.nearVehicle())return;
        const {menus,controls,stopMovement}=this.neighborhood;
        this.car.stop();
        stopMovement();menus.storage?.close(false);menus.shop?.close(false);
        menus.homeShop?.close(false);menus.closeTravel(false);menus.toggleHelp(false);
        controls.unlock();this.modal.hidden=false;
        this.render();this.modal.querySelector('.exploration-close').focus();
    }

    close(relock=false) {
        if(!this.open)return;
        this.modal.hidden=true;this.neighborhood.stopMovement();document.activeElement?.blur();
        if(relock&&!window.activeNurseryGame?.paused)this.neighborhood.controls.lock();
    }

    load(now=performance.now()) {
        const entry=this.bag.current();
        if(!this.nearVehicle()||!entry||!['plant','seeds','tray'].includes(entry.kind)||entry.kind==='plant'&&!entry.held.paid)return false;
        this.bag.prepareForStorage(entry);
        this.park({...entry,id:this.nextId++,storedAt:now});
        this.bag.takeFromHand(entry);
        this.render(this.bag.name(entry)+' loaded.');
        window.activeNurseryGame?.persistence?.save();return true;
    }

    park(entry) {
        this.root.add(entry.model);entry.model.visible=false;
        for(const plant of this.bag.parkedPlants(entry))plant.userData.inStorage=true;
        this.entries.push(entry);
    }

    retrieve(id,now=performance.now()) {
        const entry=this.entries.find(value=>value.id===id);
        if(!entry||!this.nearVehicle())return false;
        if(!this.bag.handsFree()){this.feedback.textContent='Free your hands before unloading cargo.';return false;}
        if(!this.bag.canUnpack(entry)){this.feedback.textContent='Complimentary seed trays can be carried inside the nursery.';return false;}
        this.bag.unpackToHand(entry,now);
        this.entries=this.entries.filter(value=>value!==entry);
        this.render(this.bag.name(entry)+' unloaded.');
        window.activeNurseryGame?.persistence?.save();return true;
    }

    render(message='') {
        const held=this.bag.current(),canLoad=held&&['plant','seeds','tray'].includes(held.kind)&&
            (held.kind!=='plant'||held.held.paid);
        this.loadButton.disabled=!canLoad;
        this.loadButton.textContent=canLoad?'Load '+this.bag.name(held):'Load held plant or seeds';
        this.list.replaceChildren();
        for(const entry of this.entries){
            const button=document.createElement('button'),name=document.createElement('strong'),detail=document.createElement('span');
            button.type='button';button.dataset.cargoItem=entry.id;name.textContent=this.bag.name(entry);
            detail.textContent=this.bag.detail(entry)+' · Unload';button.append(name,detail);
            button.onclick=()=>this.retrieve(entry.id);this.list.append(button);
        }
        this.feedback.textContent=message||(this.entries.length?this.entries.length+' in the trunk.':'The trunk is empty.');
    }

    update(dt) {
        const goal=this.open?1.17:0;
        this.hinge.rotation.x=THREE.MathUtils.clamp(goal,this.hinge.rotation.x-dt*3.4,this.hinge.rotation.x+dt*3.4);
    }

    shiftTime(elapsed){for(const entry of this.entries)entry.storedAt+=elapsed;}
    snapshot(save){return {items:this.entries.map(entry=>save.storedItem(entry)),nextId:this.nextId};}
    restore(data,save,now){
        if(!data)return;
        this.nextId=data.nextId;
        for(const entry of data.items)save.restoreStoredItem(entry,now,this);
    }
}
