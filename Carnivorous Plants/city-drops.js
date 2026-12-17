class CityDrops {
    constructor(neighborhood){
        this.n=neighborhood;
        this.city=neighborhood.city;
        this.market=this.city.market;
        this.items=[];
        this.roots={surface:this.city.surface.root,lower:this.market.root,ocean:this.city.ocean.root};
    }

    holding(){return Boolean(this.market.storage.current()||this.n.food.balloonColor!==null||this.n.airport?.suitcase==='held');}

    drop(){
        const {market,city}=this,storage=market.storage,entry=storage.current(),layer=this.n.playerLayer();
        if(!layer||!this.holding())return false;
        if(entry?.kind==='plant'&&!entry.held.paid){market.returnToShelf();return true;}
        const below=layer==='lower',origin=city.camera.position;
        const point=market.seedSystem.groundPoint(below,null,layer==='surface');
        if(point.distanceTo(origin)>3.3){
            const height=point.y;
            point.lerp(origin,.52).setY(height);
        }
        const local=below?point.clone().sub(market.root.position):point;
        const boxes=below?market.colliders:market.botanicals.colliders;
        if((layer!=='ocean'&&boxes.some(box=>box.containsPoint(local.clone().add(new THREE.Vector3(0,.12,0)))))||
            !market.seedSystem.clearLine(point.clone().add(new THREE.Vector3(0,.18,0)),below)){
            city.notice('Drop item','Aim at a clear spot nearby.');
            return true;
        }
        if(!entry&&layer==='surface'&&this.n.airport.dropSuitcase(point)){
            city.notice('Suitcase','Use E to pick it up again.');
            this.n.menus.multiplayer?.items.track({kind:'suitcase',model:this.n.airport.suitcaseModel});
        } else if(!entry&&this.n.airport.suitcase==='held'&&this.n.food.balloonColor===null){
            city.notice('Suitcase','Use Z to stow it while below the surface.');
            return true;
        } else if(entry?.kind==='plant'){
            market.placeHeldPlant(point);
        } else {
            const dropped=entry||this.balloon(this.n.food.balloonColor);
            Object.assign(dropped,{layer,point,storedAt:performance.now(),hand:{
                position:dropped.model.position.toArray(),rotation:dropped.model.quaternion.toArray()
            }});
            if(entry)storage.takeFromHand(entry);
            else this.n.food.setBalloon(null);
            this.park(dropped);
            this.n.menus.multiplayer?.items.track(dropped);
        }
        window.activeNurseryGame?.persistence?.save();
        return true;
    }

    balloon(color){
        const model=this.n.food.balloon.clone(true);
        model.children[0].material=model.children[0].material.clone();
        model.children[0].material.color.setHex(color);
        return {kind:'balloon',color,model};
    }

    park(entry){
        const root=this.roots[entry.layer];
        root.add(entry.model);
        root.updateWorldMatrix(true,false);
        entry.model.position.copy(root.worldToLocal(entry.point.clone())).y+=entry.kind==='balloon'?.67:.07;
        entry.model.rotation.set(0,0,0);
        entry.model.visible=true;
        for(const plant of this.market.storage.parkedPlants(entry))plant.userData.inStorage=true;
        this.items.push(entry);
    }

    targets(add,layer){
        for(const entry of this.items){
            if(entry.layer!==layer||entry.model.userData.batFlying)continue;
            const point=entry.point.clone().add(new THREE.Vector3(0,entry.kind==='balloon'?1:.25,0));
            if(point.distanceToSquared(this.city.camera.position)<10&&this.market.seedSystem.clearLine(point,layer==='lower')){
                const name=entry.kind==='balloon'?'balloon':this.market.storage.name(entry);
                add(point,'dropped-item','E · Pick up '+name,3.15,entry);
            }
        }
    }

    pickUp(entry,approved=false){
        const storage=this.market.storage;
        if(entry.kind==='balloon'){
            if(this.n.food.balloonColor!==null){this.city.notice('Balloon','Drop the balloon you are carrying first.');return false;}
        } else if(!storage.handsFree()||!storage.canUnpack(entry)){
            this.city.notice('Pick up item','Free your hands and check that you can carry this item here.');return false;
        }
        if(!approved&&this.n.menus.multiplayer?.items.pickLocal(entry.model,()=>this.pickUp(entry,true)))return true;
        if(entry.kind==='balloon'){
            this.n.food.setBalloon(entry.color);
            entry.model.parent?.remove(entry.model);
            entry.model.children[0].material.dispose();
        } else {
            entry.model.position.fromArray(entry.hand.position);
            entry.model.quaternion.fromArray(entry.hand.rotation);
            storage.unpackToHand(entry,performance.now());
        }
        this.items.splice(this.items.indexOf(entry),1);
        window.activeNurseryGame?.persistence?.save();
        return true;
    }

    snapshot(save){
        return this.items.map(entry=>({
            ...save.storedItem(entry),layer:entry.layer,point:entry.point.toArray(),hand:entry.hand,color:entry.color,
            roomItemId:entry.model.userData.roomItemId,roomItemCode:entry.model.userData.roomItemCode
        }));
    }

    restore(entries,save,now){
        for(const entry of entries||[]){
            const placement={layer:entry.layer,point:new THREE.Vector3().fromArray(entry.point),hand:entry.hand};
            const park=item=>{
                if(entry.roomItemId)Object.assign(item.model.userData,{
                    roomItemId:entry.roomItemId,roomItemCode:entry.roomItemCode,roomItemLayer:entry.layer
                });
                this.park({...item,...placement});
            };
            if(entry.kind==='balloon')park({...this.balloon(entry.color),storedAt:now});
            else save.restoreStoredItem(entry,now,{park});
        }
    }
}
