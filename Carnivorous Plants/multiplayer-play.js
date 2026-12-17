class CityMultiplayerPlay {
    constructor(multiplayer) {
        this.mp = multiplayer;
        this.game = multiplayer.game;
        this.n = this.game.city.neighborhood;
        this.socket = multiplayer.socket;
        this.keys = new Set();
        this.gifts = new Set();
        this.impacts = [];
        this.seenImpacts = new Set();
        this.display = multiplayer.display;
        this.makeUI();
        this.listen();
    }

    get open() { return !this.chatForm.hidden; }
    get controlsPlayer() { return Boolean(this.controlledBy || this.controlling); }

    makeUI() {
        const hud = document.createElement('div');
        hud.className = 'room-play-hud';
        hud.innerHTML = '<div data-room-banner role="log" aria-label="Live chat"></div>'+
            '<form data-quick-chat hidden><label>Room chat <input maxlength="180" autocomplete="off"></label>'+
            '<button type="submit">Send</button></form><div data-room-control hidden role="status"></div>';
        this.display.append(hud);
        this.banner = hud.querySelector('[data-room-banner]');
        this.chatForm = hud.querySelector('form');
        this.chatInput = hud.querySelector('input');
        this.controlBanner = hud.querySelector('[data-room-control]');
        this.adminPanel = this.mp.dialog.querySelector('[data-room-admin]');
        this.chatForm.onsubmit = event => {
            event.preventDefault();
            const message = this.chatInput.value.trim();
            if (!message) return;
            this.socket.timeout(3000).emit('room:chat', message, (error, sent) => {
                if (!error && sent) {
                    this.chatInput.value = '';
                    this.close(true);
                } else this.game.city.notice('Chat', 'Wait a moment and try again.');
            });
        };
        window.addEventListener('keydown', event => this.keyDown(event), true);
        window.addEventListener('keyup', event => {
            if (this.controlling || this.controlledBy) {
                this.keys.delete(event.code);
                if (this.controlledBy) event.stopImmediatePropagation();
            }
        }, true);
        window.addEventListener('blur', () => this.keys.clear());
    }

    keyDown(event) {
        if (this.controlledBy) {
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
        }
        if (this.open && event.code === 'Escape') {
            event.preventDefault();event.stopImmediatePropagation();
            this.close(true);
            return;
        }
        if (!this.mp.room || this.game.paused || this.game.menus.blocking ||
            event.target.matches?.('input, textarea, select') || event.ctrlKey || event.metaKey || event.altKey) return;
        if (this.controlling && ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space'].includes(event.code)) {
            event.preventDefault();event.stopImmediatePropagation();
            this.keys.add(event.code);
        } else if (!event.repeat && ['Slash','Backslash','KeyX'].includes(event.code)) {
            event.preventDefault();event.stopImmediatePropagation();
            if (event.code === 'KeyX') this.sendGift();
            else {
                this.chatRelock = this.mp.controls.isLocked;
                this.mp.stopMovement();
                this.mp.controls.unlock();
                this.chatForm.hidden = false;
                this.chatInput.focus();
            }
        }
    }

    close(relock = false) {
        if (!this.open) return;
        this.chatForm.hidden = true;
        this.chatInput.blur();
        if (relock && this.chatRelock) this.mp.controls.lock();
    }

    listen() {
        this.socket.on('room:chat', value => this.chatMessage(value));
        this.socket.on('room:host', host => { this.mp.hostId = host; this.renderAdmin(); });
        this.socket.on('player:badge', ({id, admin}) => {
            if (id === this.socket.id) this.mp.admin = admin;
            else this.mp.updateBadge(id, admin);
            this.renderAdmin();
        });
        this.socket.on('room:control', host => {
            this.controlledBy = host;
            this.input = null;
            this.mp.stopMovement();
            if (host) {
                this.close();
                this.game.menus.hide();
                this.mp.controls.unlock();
                if (this.n.driving.driving) this.n.driving.exit();
            }
            this.updateControlBanner();
        });
        this.socket.on('room:controlling', peer => {
            this.controlling = peer;
            this.controlJump = false;
            this.keys.clear();
            this.mp.stopMovement();
            this.updateControlBanner();
            this.renderAdmin();
            if (peer) this.mp.close(false);
        });
        this.socket.on('room:input', value => {
            if (this.controlledBy) this.input = {...value, at: performance.now()};
        });
        this.socket.on('room:removed', nickname => {
            this.mp.leaveRoom(false);
            this.game.city.notice('Removed from the server', nickname + ' removed you from the room.', 6000);
        });
        this.socket.on('room:combat', value => this.receiveCombat(value));
        this.socket.on('room:impact', value => this.addImpact(value));
        this.socket.on('room:gift-receive', (gift, answer) => answer(this.receiveGift(gift)));
    }

    clearRoom() {
        this.close();
        this.controlledBy = this.controlling = this.input = null;
        this.keys.clear();
        this.impacts.length = 0;
        this.seenImpacts.clear();
        this.updateControlBanner();
        this.banner.replaceChildren();
    }

    updateControlBanner() {
        this.controlBanner.hidden = !this.controlsPlayer;
        this.controlBanner.classList.toggle('is-spectating', Boolean(this.controlledBy));
        this.controlBanner.textContent = this.controlledBy ?
            'admin: ' + this.controlledBy.nickname + ' is controlling you. loser! lol 😝' :
            this.controlling ? 'Controlling ' + this.controlling.nickname + ' · WASD to move, Space to jump, J for room controls' : '';
    }

    renderAdmin() {
        if (!this.adminPanel) return;
        const host = this.mp.room && this.socket.id === this.mp.hostId;
        this.adminPanel.hidden = !host;
        this.adminPanel.replaceChildren();
        if (!host) return;
        const title = document.createElement('h3');
        title.textContent = 'Room admin';
        this.adminPanel.append(title);
        const button = (label, event, target) => {
            const element = document.createElement('button');
            element.type = 'button';element.textContent = label;
            element.onclick = () => {
                const args = target === undefined ? [] : [target];
                this.socket.timeout(3000).emit(event, ...args, (error, allowed) => {
                    if (error || !allowed) this.mp.status.textContent = 'That room-admin action is unavailable.';
                });
            };
            return element;
        };
        if (!this.mp.admin) {
            this.adminPanel.append(button('Enable room admin', 'room:admin-enable'));
            return;
        }
        if (this.controlling) this.adminPanel.append(button('Release player', 'room:admin-control', null));
        for (const peer of this.mp.peers.values()) {
            const row = document.createElement('div'), name = document.createElement('span');
            row.className = 'multiplayer-inline';name.textContent = peer.nickname;
            row.append(name, button('Control ' + peer.nickname, 'room:admin-control', peer.id),
                button('Remove ' + peer.nickname, 'room:admin-remove', peer.id));
            this.adminPanel.append(row);
        }
    }

    chatMessage({id, nickname, text}) {
        const line = document.createElement('p');
        line.textContent = nickname + ': ' + text;
        this.banner.append(line);
        if (this.banner.childElementCount > 4) this.banner.firstElementChild.remove();
        setTimeout(() => line.remove(), 7800);
        const peer = this.mp.peers.get(id);
        if (!peer) return;
        this.dropBubble(peer);
        const canvas = document.createElement('canvas');
        canvas.width = 512;canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.font = '600 30px system-ui, sans-serif';
        const lines = [''];
        for (const character of text) {
            const i = lines.length-1;
            if (ctx.measureText(lines[i]+character).width > 420) lines.push(character);
            else lines[i] += character;
        }
        const width = Math.max(92,Math.min(470,Math.max(...lines.map(line=>ctx.measureText(line).width))+36));
        const height = Math.min(250,lines.length*34+22);
        const x = (512-width)/2, y = (256-height)/2;
        ctx.fillStyle = '#f4f1de';ctx.beginPath();ctx.roundRect(x,y,width,height,15);ctx.fill();
        ctx.fillStyle = '#233730';ctx.textAlign = 'center';ctx.textBaseline = 'middle';
        lines.slice(0,6).forEach((line,i)=>ctx.fillText(line,256,y+23+i*34,420));
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),depthWrite:false}));
        sprite.scale.set(3.5,1.75,1);peer.bubble = {sprite,expires:performance.now()+6500};
    }

    dropBubble(peer) {
        const bubble = peer.bubble?.sprite;
        if (!bubble) return;
        bubble.parent?.remove(bubble);bubble.material.map.dispose();bubble.material.dispose();
        peer.bubble = null;
    }

    heldEntry() {
        const {storage} = this.game, {airport,food,encounters} = this.n;
        return storage.current() || (airport.suitcase === 'held' ? {kind:'suitcase'} :
            food.balloonColor !== null ? {kind:'balloon',color:food.balloonColor} :
            encounters.equipped ? {kind:'bat'} : null);
    }

    describe(entry = this.heldEntry()) {
        if (!entry) return null;
        const {kind,data,plant} = entry, now = performance.now();
        switch (kind) {
            case 'plant': {
                const u = plant.userData, state = plant.growthState;
                return {kind,species:state.species,biting:u.bitingHamata,seedling:state.seedling,
                    age:Math.max(0,(now-state.startedAt)/1000),meals:u.bitingMeals,size:u.bitingSize??1,
                    variegated:u.variegated,vigor:u.seedVigor,origin:u.origin,blooms:u.bitingQueuedBlooms,
                    flowering:plant.flower?(now-plant.flower.startedAt)/1000:-1,
                    feedCount:u.feedCount,nurserySeconds:u.adultNurserySeconds,
                    hamataFatal:state.hamataFatal,failureAge:state.failureAge,pestInfested:u.pestInfested};
            }
            case 'seeds': return {kind,species:data.species,count:data.count,biting:data.bitingHamata,complimentary:data.origin==='complimentary'};
            case 'bug': return {kind,big:data.big};
            case 'tray': return {kind,species:data.species,count:data.clones.length,ready:data.stage==='ready'};
            case 'tool': return {kind,tool:data.kind,species:data.species,uses:data.uses};
            case 'food': return {kind,label:data.label,drink:data.type==='drink',hunger:data.restoration,health:data.health};
            case 'balloon': return {kind,color:entry.color};
            default: return {kind};
        }
    }

    clearHeldVisual(peer) {
        const model = peer.heldModel;
        if (!model) return;
        model.parent?.remove(model);
        for (const geometry of model.userData.ownedGeometries || []) geometry.dispose();
        peer.heldModel = null;peer.heldKey = null;
    }

    renderPeer(peer, now) {
        const {state,avatar,car} = peer;
        if (peer.bubble) {
            const bubble = peer.bubble;
            if (now >= bubble.expires) this.dropBubble(peer);
            else {
                const root = state?.driving ? car?.model.root : avatar.root;
                if (root && bubble.sprite.parent !== root) root.add(bubble.sprite);
                bubble.sprite.position.y = state?.driving ? 3.28 : 2.95;
            }
        }
        if (peer.hitUntil > now) avatar.body.rotation.x = -Math.sin((peer.hitUntil-now)/650*Math.PI)*1.05;
        else avatar.body.rotation.x = 0;
        const held = state?.held;
        if (!held || !avatar.root.visible) {
            if (peer.heldModel) peer.heldModel.visible = false;
            if (!held) this.clearHeldVisual(peer);
            return;
        }
        const key = JSON.stringify([held.kind,held.species,held.label,held.color,held.biting,held.tool,held.big]);
        if (key !== peer.heldKey) {
            this.clearHeldVisual(peer);
            const model = this.makeHeldVisual(held);
            avatar.arms[1].elbow.add(model);
            model.position.set(.03,-.19,.11);
            peer.heldModel = model;peer.heldKey = key;
        }
        peer.heldModel.visible = true;
        avatar.arms[1].arm.rotation.x = -.88;
        avatar.arms[1].elbow.rotation.x = -.72;
    }

    makeHeldVisual(held) {
        const model = new THREE.Group(), models = this.mp.models;
        const geometries = model.userData.ownedGeometries = [];
        const part = (geometry,color,x,y,z,sx=1,sy=1,sz=1) => {
            const mesh = new THREE.Mesh(geometry, models.paint(color));
            geometries.push(geometry);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);model.add(mesh);
            return mesh;
        };
        const sphere = (...args) => part(new THREE.SphereGeometry(1,9,6),...args);
        if (held.kind === 'food') {
            model.add(this.n.food.models.make(held.label,held.drink?'drink':'food'));
            model.scale.setScalar(.85);
        } else if (held.kind === 'plant') {
            part(new THREE.CylinderGeometry(.14,.10,.18,12),0x995c40,0,.06,.015);
            part(new THREE.CylinderGeometry(.024,.031,.33,8),0x567d3f,0,.25,.015);
            for (const side of [-1,1]) sphere(0x659951,side*.092,.28,.026,.11,.032,.055).rotation.z=side*.3;
            sphere(held.biting?0xa54e5f:0x788c4a,0,.44,.049,.095,.042,.084);
            if(held.biting)for(const x of [-.055,0,.055])
                part(new THREE.ConeGeometry(.012,.05,5),0xe0d39d,x,.48,.08);
        } else if (held.kind === 'balloon') {
            sphere(held.color,0,.42,.04,.13,.17,.13);
            part(new THREE.CylinderGeometry(.004,.004,.33,5),0xeae5ca,0,.125,.04);
        } else if (held.kind === 'bat' || held.kind === 'tool' && held.tool === 'shovel') {
            part(new THREE.CylinderGeometry(.035,.016,.50,8),0xa57950,0,.16,.045).rotation.z=-.15;
            if (held.tool==='shovel') models.box(model,models.materials.alloy,0,.44,.045,.15,.15,.05);
        } else if (held.kind === 'bug') {
            const b=held.big?.11:.064;
            sphere(0x553229,0,.055,.04,b*.71,b*.5,b);
            sphere(0x271f1c,0,.059,.112,b*.42,b*.37,b*.39);
        } else {
            const dimensions = {suitcase:[.26,.3,.16],tray:[.38,.045,.17],seeds:[.23,.035,.17],tool:[.09,.18,.09]}[held.kind];
            models.box(model,held.kind==='suitcase'?models.materials.iron:models.materials.cream,0,.065,.045,...dimensions);
            if (held.kind==='tray')for(let i=-1;i<=1;i++)sphere(0x688a4f,i*.097,.13,.043,.054,.065,.055);
        }
        return model;
    }

    nearestPeer(range = 3.3) {
        const camera = this.game.camera, direction = camera.getWorldDirection(new THREE.Vector3());
        const layer = this.n.playerLayer();
        let nearest = null, best = range;
        for (const peer of this.mp.peers.values()) {
            if (!peer.state || peer.state.layer !== layer || peer.state.driving) continue;
            const point = new THREE.Vector3().fromArray(peer.state.position).add(new THREE.Vector3(0,1.28,0));
            const offset = point.clone().sub(camera.position), distance = offset.length();
            if (distance>=best || offset.normalize().dot(direction)<.62 ||
                !this.n.encounters.impacts.clearLine(point,layer)) continue;
            nearest=peer;best=distance;
        }
        return nearest;
    }

    sendGift() {
        if (this.pendingGift || this.controlsPlayer || this.n.driving.driving) return;
        const entry = this.heldEntry();
        if (!entry && this.mp.items.offerGift()) return;
        if (!entry || !this.game.storage.canUnpack(entry) ||
            entry.kind==='plant' && (!entry.held.paid||entry.plant.userData.dead)) {
            this.game.city.notice('Gift', 'Hold an item you own and look at a nearby player.');
            return;
        }
        const peer = this.nearestPeer(3.7);
        if (!peer) {
            this.game.city.notice('Gift', 'Look at a nearby player.');
            return;
        }
        const {storage} = this.game, {food,airport,encounters} = this.n;
        const descriptor = this.describe(entry);
        const form = this.mp.items.form(entry);
        if (entry.kind === 'balloon') food.setBalloon(null);
        else if (entry.kind === 'suitcase') airport.suitcase = 'gifted';
        else if (entry.kind === 'bat') encounters.stow();
        else {
            storage.takeFromHand(entry);
            entry.model.parent?.remove(entry.model);
        }
        entry.storedAt = performance.now();
        this.pendingGift = entry;
        this.socket.timeout(5700).emit('room:gift', {target:peer.id,item:descriptor,form}, (error, accepted) => {
            this.pendingGift = null;
            if (!error && accepted) {
                this.disposeGift(entry);
                this.game.city.notice('Gift sent', 'Delivered to ' + peer.nickname + '.');
            } else {
                if (entry.kind === 'balloon') food.setBalloon(entry.color);
                else if (entry.kind === 'suitcase') airport.restoreGiftSuitcase();
                else if (entry.kind === 'bat') encounters.batKey();
                else if (storage.handsFree()) storage.unpackToHand(entry,performance.now());
                else storage.park({...entry,id:storage.nextId++,storedAt:performance.now()});
                this.game.city.notice('Gift returned', peer.nickname + ' needs to be nearby with free hands.');
            }
            this.game.persistence?.queueSave();
        });
    }

    disposeGift(entry) {
        const m = this.game.market;
        if (entry.kind === 'plant') m.removeOwnedPlant(entry.model);
        if (entry.kind === 'seeds') m.seedSystem.dispose(entry.model);
        if (entry.kind === 'bug') m.bugs.clearBug(entry.data);
        if (entry.kind === 'tool') this.game.city.disposeTool(entry.data);
        if (entry.kind === 'tray') {
            for (const clone of entry.data.clones) m.removeOwnedPlant(clone.model);
            m.disposePlantModel(entry.model);
        }
    }

    receiveGift({id,item,form,nickname}) {
        if (this.gifts.has(id)) return true;
        const g=this.game,m=g.market,now=performance.now(),storage=g.storage,{airport,food}=this.n;
        if (!this.mp.room || this.game.paused || this.controlsPlayer || this.n.driving.driving ||
            !storage.handsFree() || !storage.canUse() || this.n.encounters.equipped) return false;
        if (form && ['plant','tray'].includes(item.kind)) {
            this.mp.items.adopt(this.mp.items.makeEntry({ id, item, form }));
        } else if (item.kind === 'balloon') {
            if (food.balloonColor !== null) return false;
            food.setBalloon(item.color);
        } else if (item.kind === 'suitcase') {
            if (!['unclaimed','gifted'].includes(airport.suitcase)) return false;
            airport.restoreGiftSuitcase();
        } else if (item.kind === 'seeds') {
            const source=item.complimentary?'Nursery seed drawer':'Gift';
            if(!storage.canUnpack({kind:'seeds',data:{origin:item.complimentary?'complimentary':'harvested'}})||
                !g.seeds.giveSeeds(item.species,source,now,false,{bitingHamata:item.biting}))return false;
        } else if (item.kind === 'bat') {
            this.n.encounters.batKey();
        } else if (item.kind === 'food') {
            food.hold(food.makeItem({label:item.label,type:item.drink?'drink':'food',restoration:item.hunger,health:item.health}));
        } else if (item.kind === 'tool') {
            g.city.carryTool(g.city.makeTool(item.tool,item));
        } else if (item.kind === 'bug') {
            const bug=g.bugs.createBug(item.big);
            storage.unpackToHand({kind:'bug',data:bug,model:bug.model},now);
            bug.model.position.set(.38,-.4,-.85);
        } else if (item.kind === 'tray') {
            const tray=g.propagation.makeTray(item.species);
            tray.stage=item.ready?'ready':'needs-acclimation';
            for(let i=0;i<item.count;i++){
                const clone=g.propagation.makeClone(item.species,now);
                clone.plant.userData.propagationStage=tray.stage;
                clone.model.position.set((i-(item.count-1)/2)*.53,.08,0);
                tray.model.add(clone.model);tray.clones.push(clone);
            }
            storage.unpackToHand({kind:'tray',data:tray,model:tray.model,storedAt:now},now);
        } else if (item.kind === 'plant') {
            const model=m.makePlant(item.species,{seedling:item.seedling,now}),plant=model.userData.pottedPlant;
            g.garden.provenance.assign(plant,item.origin,item.variegated);
            plant.userData.owned=true;plant.userData.seedVigor=item.vigor;
            plant.growthState.startedAt=now-item.age*1000;
            plant.growthState.hamataFatal=item.hamataFatal;plant.growthState.failureAge=item.failureAge;
            Object.assign(plant.userData,{feedCount:item.feedCount,adultNurserySeconds:item.nurserySeconds,pestInfested:item.pestInfested});
            if(item.biting){
                g.city.biting.transform(plant);
                Object.assign(plant.userData,{bitingMeals:item.meals,bitingSize:item.size,bitingQueuedBlooms:item.blooms});
            }
            if(item.flowering>=0){
                g.garden.varieties.sproutFlower(plant,now-item.flowering*1000);
                if(item.biting)plant.flower.bitingSeeds=true;
            }
            const held={paid:true,grown:true,item:{species:item.species,model,plant,state:'owned'}};
            storage.unpackToHand({kind:'plant',held,plant,model,storedAt:now},now);
        } else return false;
        this.gifts.add(id);
        if (this.gifts.size > 100) this.gifts.delete(this.gifts.values().next().value);
        g.city.notice('Gift received', 'From ' + nickname + '.');
        g.persistence?.queueSave();
        return true;
    }

    pickCombat(direction, layer) {
        if (!this.mp.room || this.controlsPlayer) return null;
        const camera = this.game.camera, origin = camera.position;
        const ray = new THREE.Ray(origin,direction);
        let best = null;
        const choose = (peer,point,kind,reach) => {
            const distance = origin.distanceTo(point);
            if (distance < reach && distance < (best?.distance??Infinity) &&
                this.n.encounters.impacts.clearLine(point,layer)) best={target:peer.id,kind,distance};
        };
        for (const peer of this.mp.peers.values()) {
            const {state,car}=peer;
            if(!state)continue;
            if(state.layer===layer && !state.driving && peer.avatar.root.visible){
                const center=peer.avatar.root.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,1.12,0));
                if(center.clone().sub(origin).normalize().dot(direction)>.70)choose(peer,center,'player',2.8);
            }
            if(state.car?.layer!==layer || !car?.model.root.visible)continue;
            const root=car.model.root;
            const box=this.n.driving.bounds(new THREE.Box3(),car.model,root.getWorldPosition(new THREE.Vector3()),root.rotation.y);
            const point=ray.intersectBox(box,new THREE.Vector3());
            if(point)choose(peer,point,'car',3.6);
        }
        return best;
    }

    sendCombat(action, done = ()=>{}) {
        this.socket.timeout(2500).emit('room:combat',action,(error,ok)=>done(!error&&ok));
    }

    receiveCombat(value) {
        const {kind,attacker,target,from,damage,selfDamage,glass}=value;
        const self=this.socket.id, now=performance.now();
        if (kind==='player') {
            if(target===self && !this.controlledBy)this.n.encounters.startPush(new THREE.Vector3().fromArray(from),now);
            const peer=this.mp.peers.get(target);
            if(peer)peer.hitUntil=now+650;
        } else {
            const damageCar = (id, amount) => {
                if(id===self){this.n.driving.multiplayerDamage(amount,glass);return;}
                const other=this.mp.peers.get(id)?.state?.car;
                if(other){other.condition=Math.min(100,other.condition+amount);other.glass ||= glass;}
            };
            damageCar(target,damage);
            if(kind==='crash')damageCar(attacker,selfDamage);
            if(glass&&this.n.playerLayer()===value.layer)
                this.n.encounters.impacts.glassBurst(new THREE.Vector3().fromArray(value.at).add(new THREE.Vector3(0,1.25,0)),
                    new THREE.Vector3(0,0,1),value.layer);
        }
    }

    shipImpact(hit,direction,layer) {
        if(!this.mp.room||this.controlsPlayer||hit.object?.keepParent)return false;
        this.socket.timeout(2500).emit('room:impact',{
            kind:hit.water?'water':hit.glass?'glass':'prop',layer,
            origin:this.game.camera.position.toArray(),hit:hit.point.toArray(),direction:direction.toArray()
        },(error,accepted)=>{
            if(error||!accepted)this.n.encounters.impacts.strike(hit,direction,layer);
        });
        return true;
    }

    addImpact(impact){
        if(this.seenImpacts.has(impact.id))return;
        this.seenImpacts.add(impact.id);this.impacts.push(impact);
        if(this.impacts.length>180)this.impacts.shift();
        if(this.seenImpacts.size>350)this.seenImpacts.delete(this.seenImpacts.values().next().value);
    }

    update(layer, now) {
        if (this.controlling && now >= (this.nextControl||0)) {
            this.nextControl=now+80;
            const has=(...keys)=>Number(keys.some(key=>this.keys.has(key)));
            const direction=this.game.camera.getWorldDirection(new THREE.Vector3());
            this.socket.volatile.emit('room:admin-input',{
                forward:has('KeyW','ArrowUp')-has('KeyS','ArrowDown'),
                right:has('KeyD','ArrowRight')-has('KeyA','ArrowLeft'),
                heading:Math.atan2(direction.x,direction.z),jump:Boolean(has('Space'))
            });
        }
        const origin=this.game.camera.position;
        this.impacts=this.impacts.filter(effect=>{
            if(effect.layer!==layer || origin.distanceToSquared(new THREE.Vector3().fromArray(effect.hit))>110*110) return true;
            const hits=this.n.encounters.impacts, direction=new THREE.Vector3().fromArray(effect.direction);
            const hit=hits.target(direction,layer,new THREE.Vector3().fromArray(effect.origin),true);
            const point=new THREE.Vector3().fromArray(effect.hit);
            if (hit && point.distanceTo(hit.point)<.85 && effect.kind===(hit.water?'water':hit.glass?'glass':'prop'))
                hits.strike(hit,direction,layer);
            else if(effect.kind==='water')hits.ripple({point,normal:direction.clone().normalize().negate()},layer);
            return false;
        });
    }
}
