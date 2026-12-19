class CityMultiplayerPlay {
    constructor(multiplayer) {
        this.mp = multiplayer;
        this.game = multiplayer.game;
        this.n = this.game.city.neighborhood;
        this.socket = multiplayer.socket;
        this.keys = new Set();
        this.forwardTimer = null;
        this.look = new THREE.Vector2();
        this.gifts = new Set();
        this.impacts = [];
        this.seenImpacts = new Set();
        this.display = multiplayer.display;
        this.makeUI();
        this.listen();
    }

    get open() { return !this.chatForm.hidden; }
    get controlsPlayer() { return Boolean(this.controlledBy || this.controlling); }
    get canModerate() { return Boolean(this.mp.room && this.mp.hostId === this.socket.id && this.mp.admin); }
    get viewedPlayer() { return this.mp.peers.get(this.controlling?.id)?.state; }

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
        this.makeStatsUI();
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
            if (this.replayingKey || !this.controlsPlayer || this.statsDialog.open) return;
            if (this.controlling && event.code === 'KeyW' && this.forwardTimer !== null) this.showPlayerStats();
            if (this.controlling && this.keys.delete(event.code)) this.sendKey(event.code, false);
            event.stopImmediatePropagation();
        }, true);
        window.addEventListener('mousemove', event => {
            if (!this.controlling || !this.mp.controls.isLocked) return;
            event.stopImmediatePropagation();
            this.look.x -= (event.movementX || 0) * .002;
            this.look.y -= (event.movementY || 0) * .002;
        }, true);
        window.addEventListener('blur', () => this.releaseKeys());
        this.mp.controls.addEventListener('unlock', () => {
            this.releaseKeys();
            if (this.controlling && !this.statsDialog.open) this.requestControl(null);
        });
    }

    makeStatsUI() {
        const dialog = this.statsDialog = document.createElement('dialog');
        dialog.className = 'city-multiplayer-panel room-player-stats';
        dialog.setAttribute('aria-labelledby', 'room-player-stats-title');
        dialog.innerHTML = `
            <h2 id="room-player-stats-title">Player stats</h2>
            <form>
                <fieldset>
                    <div class="room-stat-range">
                        <label for="room-player-health">Health</label><output for="room-player-health"></output>
                        <input id="room-player-health" name="health" type="range" min="0" max="100" step="1">
                    </div>
                    <div class="room-stat-range">
                        <label for="room-player-hunger">Hunger</label><output for="room-player-hunger"></output>
                        <input id="room-player-hunger" name="hunger" type="range" min="0" max="100" step="1">
                    </div>
                    <label>Wallet in coins <input name="wallet" type="number" min="0" step=".01" required></label>
                    <button type="submit">Apply changes</button>
                </fieldset>
                <p role="status"></p>
                <button type="button" data-resume>Resume control</button>
            </form>`;
        this.display.append(dialog);
        const form = dialog.querySelector('form');
        this.statsFields = form.querySelector('fieldset');
        this.statsStatus = form.querySelector('[role=status]');
        const [health, hunger, wallet] = form.querySelectorAll('input');
        this.statsInputs = { health, hunger, wallet };
        for (const slider of [health, hunger]) {
            slider.oninput = () => {
                const value = slider.value + '%';
                slider.parentElement.querySelector('output').value = value;
                slider.setAttribute('aria-valuetext', value);
            };
        }
        form.onsubmit = event => {
            event.preventDefault();
            const current = { health: health.valueAsNumber, hunger: hunger.valueAsNumber / 100,
                wallet: Math.round(wallet.valueAsNumber * 100) };
            if (!Number.isSafeInteger(current.wallet) || current.wallet < 0) {
                this.statsStatus.textContent = 'Enter a valid coin amount.';
                return;
            }
            const changes = Object.fromEntries(Object.entries(current).filter(([key, value]) => value !== this.statsSnapshot[key]));
            if (Object.keys(changes).length) this.requestPlayerStats(changes);
            else this.statsStatus.textContent = 'No changes to apply.';
        };
        form.querySelector('[data-resume]').onclick = () => this.closePlayerStats(true);
        dialog.addEventListener('keydown', event => event.stopPropagation());
        dialog.addEventListener('cancel', event => {
            event.preventDefault();
            this.requestControl(null);
        });
    }

    showPlayerStats() {
        this.releaseKeys();
        this.statsDialog.querySelector('h2').textContent = 'Player stats for ' + this.controlling.nickname;
        this.statsFields.disabled = true;
        this.statsDialog.showModal();
        this.mp.controls.unlock();
        this.requestPlayerStats(null);
    }

    closePlayerStats(relock = false) {
        this.statsRequest = this.statsSnapshot = null;
        if (!this.statsDialog.open) return;
        this.statsDialog.close();
        if (relock && this.controlling) this.mp.controls.lock();
    }

    requestPlayerStats(changes) {
        const request = this.statsRequest = { target: this.controlling.id, changes };
        this.statsFields.disabled = true;
        this.statsStatus.textContent = changes ? 'Applying changes…' : 'Loading player stats…';
        this.socket.timeout(3000).emit('room:admin-player-stats', request, (error, stats) => {
            if (request !== this.statsRequest) return;
            if (error || !stats) {
                this.statsFields.disabled = !this.statsSnapshot;
                this.statsStatus.textContent = changes ? 'Could not apply the changes.' :
                    'Could not load player stats. Resume control and try again.';
                return;
            }
            const { health, hunger, wallet } = this.statsInputs;
            const percent = Math.round(stats.hunger * 100);
            health.max = stats.healthLimit;
            health.value = Math.round(stats.health);
            hunger.value = percent;
            wallet.value = (stats.wallet / 100).toFixed(2);
            health.oninput();
            hunger.oninput();
            this.statsSnapshot = { health: health.valueAsNumber, hunger: percent / 100, wallet: stats.wallet };
            this.statsStatus.textContent = changes ? 'Player stats updated.' : '';
            this.statsFields.disabled = false;
        });
    }

    keyDown(event) {
        if (this.replayingKey) return;
        if (this.controlsPlayer) {
            if (this.statsDialog.open && event.code !== 'Escape' && event.code !== 'KeyX') return;
            event.preventDefault();
            event.stopImmediatePropagation();
            if (this.exitingControl || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
            if (this.controlledBy) {
                if (event.code === 'KeyY' && this.mp.admin) this.socket.emit('room:admin-reject', () => {});
                return;
            }
            if (event.code === 'KeyX' || event.code === 'Escape') this.requestControl(null);
            else if (event.code === 'KeyW') {
                if (this.keys.has('KeyW') || this.forwardTimer !== null) return;
                const shift = event.shiftKey;
                this.forwardTimer = setTimeout(() => {
                    this.forwardTimer = null;
                    this.keys.add('KeyW');
                    this.sendKey('KeyW', true, shift);
                }, 180);
            } else if (RoomControlKeys.has(event.code) && !this.keys.has(event.code)) {
                this.keys.add(event.code);
                this.sendKey(event.code, true, event.shiftKey);
            }
            return;
        }
        if (this.open && event.code === 'Escape') {
            event.preventDefault();event.stopImmediatePropagation();
            this.close(true);
            return;
        }
        if (!this.mp.room || this.game.paused || this.game.menus.blocking ||
            event.target.matches?.('input, textarea, select') || event.ctrlKey || event.metaKey || event.altKey) return;
        if (!event.repeat && ['Slash','Backslash','KeyX'].includes(event.code)) {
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

    sendKey(code, down, shift = false) {
        this.socket.emit('room:admin-key', { code, down, shift });
    }

    releaseKeys() {
        clearTimeout(this.forwardTimer);
        this.forwardTimer = null;
        if (this.controlling && this.socket.connected) for (const code of this.keys) this.sendKey(code, false);
        this.keys.clear();
        this.look.set(0, 0);
    }

    replayKey({code, down, shift}) {
        if (!this.controlledBy || !RoomControlKeys.has(code)) return;
        const type = down ? 'keydown' : 'keyup';
        const key = code.startsWith('Key') ? code.slice(3).toLowerCase() : code === 'Space' ? ' ' : code;
        this.replayingKey = true;
        try {
            document.dispatchEvent(new KeyboardEvent(type, {code, key, shiftKey: shift, bubbles: true, cancelable: true}));
        } finally { this.replayingKey = false; }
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
            if (host) this.wasLocked = this.mp.controls.isLocked;
            this.controlledBy = host;
            this.mp.stopMovement();
            if (host) {
                this.close();
                this.n.admin.setDragMode(null);
                this.n.admin.toolbar.hidden = true;
                this.game.menus.hide();
                this.mp.controls.unlock();
            } else if (this.wasLocked && !this.game.paused) this.mp.controls.lock();
            this.updateControlBanner();
        });
        this.socket.on('room:controlling', peer => {
            this.closePlayerStats();
            this.controlling = peer;
            this.releaseKeys();
            this.spectator = peer ? this.game.camera.clone(false) : null;
            this.spectatorLayer = null;
            this.mp.stopMovement();
            this.updateControlBanner();
            this.renderAdmin();
            if (peer) {
                this.n.admin.setDragMode(null);
                this.n.admin.toolbar.hidden = true;
                this.mp.close(false);
                this.mp.controls.lock();
            }
        });
        this.socket.on('room:player-stats', (changes, answer) => {
            if (!this.controlledBy) return answer(null);
            if (changes) this.n.admin.applyPlayerStats(changes);
            answer(this.n.admin.playerStats());
        });
        this.socket.on('room:input', ({yaw,pitch}) => {
            if (!this.controlledBy || this.game.paused || this.game.menus.blocking) return;
            const rotation = this.game.camera.rotation;
            rotation.reorder('YXZ');
            rotation.y += yaw;
            rotation.x = THREE.MathUtils.clamp(rotation.x + pitch, -Math.PI / 2, Math.PI / 2);
        });
        this.socket.on('room:key', value => this.replayKey(value));
        this.socket.on('room:removed', nickname => {
            this.mp.clearRoom();
            this.game.city.notice('Removed from the server', nickname + ' removed you from the room.', 6000);
        });
        this.socket.on('room:combat', value => this.receiveCombat(value));
        this.socket.on('room:splash', value => this.game.city.watering.receiveSplash(
            value,this.socket.id,this.viewedPlayer?.layer||this.n.playerLayer()));
        this.socket.on('room:impact', value => this.addImpact(value));
        this.socket.on('room:gift-receive', (gift, answer) => answer(this.receiveGift(gift)));
    }

    clearRoom() {
        this.close();
        this.closePlayerStats();
        if (this.controlsPlayer) this.mp.stopMovement();
        this.controlledBy = this.controlling = this.spectator = null;
        this.releaseKeys();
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
            this.controlling ? 'Controlling ' + this.controlling.nickname + ' · Tap W to edit stats · Esc or X to return' : '';
    }

    requestControl(id) {
        if (id === null && (!this.controlling || this.exitingControl)) return;
        if (id === null) {
            this.exitingControl = true;
            this.releaseKeys();
        }
        this.socket.timeout(3000).emit('room:admin-control', id, (error, allowed) => {
            if (id === null) this.exitingControl = false;
            if (error || !allowed) {
                const text = id === null ? 'Could not release the player.' : 'That player is unavailable.';
                this.mp.status.textContent = text;
                if (id === null) this.game.city.notice('Room admin', text);
            }
        });
    }

    viewCamera(dt) {
        const state = this.viewedPlayer;
        if (!state || !this.spectator) return null;
        const {position, rotation} = state.view || {};
        const camera = this.spectator;
        const target = new THREE.Vector3().fromArray(position || state.position);
        if (!position) target.y += state.crouched ? 1.2 : 2;
        const orientation = rotation ? new THREE.Quaternion().fromArray(rotation) :
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), Math.PI + state.heading);
        const blend = this.spectatorLayer !== state.layer || camera.position.distanceToSquared(target)>64 ?
            1 : 1 - Math.exp(-20 * dt);
        camera.position.lerp(target, blend);
        camera.quaternion.slerp(orientation, blend);
        camera.projectionMatrix.copy(this.game.camera.projectionMatrix);
        camera.projectionMatrixInverse.copy(this.game.camera.projectionMatrixInverse);
        this.spectatorLayer = state.layer;
        return camera;
    }

    renderAdmin() {
        if (!this.adminPanel) return;
        const host = this.mp.room && this.socket.id === this.mp.hostId;
        this.adminPanel.hidden = !host;
        const selected = this.adminPanel.querySelector('[aria-label="Player to control"]')?.value;
        const selectedForRemoval = this.adminPanel.querySelector('[aria-label="Player to remove"]')?.value;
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
        const picker = document.createElement('form');
        picker.className = 'multiplayer-inline';
        const selection = document.createElement('select');
        selection.setAttribute('aria-label', 'Player to control');
        const control = document.createElement('button');
        control.textContent = 'Control player';
        picker.append(selection, control);
        picker.onsubmit = event => {
            event.preventDefault();
            if (selection.value) this.requestControl(selection.value);
        };
        for (const peer of this.mp.peers.values()) {
            const option = document.createElement('option');
            option.value = peer.id;option.textContent = peer.nickname;
            selection.append(option);
        }
        if ([...selection.options].some(option => option.value === selected)) selection.value = selected;
        control.disabled = selection.disabled = !selection.options.length;
        this.adminPanel.append(picker);

        const candidates = [...this.mp.peers.values()].filter(peer => !peer.admin);
        const removalPicker = document.createElement('form');
        removalPicker.className = 'multiplayer-inline';
        removalPicker.tabIndex = -1;
        const removal = document.createElement('select');
        removal.setAttribute('aria-label', 'Player to remove');
        let prompt = 'Choose a player';
        if (!candidates.length) {
            prompt = this.mp.peers.size ? 'No non-admin players to remove' : 'Wait until a player joins';
        }
        const placeholder = new Option(prompt, '');
        placeholder.disabled = true;
        removal.add(placeholder);
        for (const peer of candidates) removal.add(new Option(peer.nickname, peer.id));
        removal.value = candidates.some(peer => peer.id === selectedForRemoval) ? selectedForRemoval : '';
        removal.disabled = !candidates.length;
        const remove = document.createElement('button');
        remove.textContent = 'Remove player';
        remove.disabled = !removal.value;
        removal.onchange = () => { remove.disabled = !removal.value; };
        removalPicker.onsubmit = event => {
            event.preventDefault();
            if (!removal.value) return;
            const name = removal.selectedOptions[0].textContent;
            remove.disabled = true;
            this.socket.timeout(3000).emit('room:admin-remove', removal.value, (error, allowed) => {
                this.mp.status.textContent = !error && allowed ? name + ' was removed.' : 'Could not remove that player.';
                remove.disabled = !removal.value;
            });
        };
        removalPicker.append(removal, remove);
        this.adminPanel.append(removalPicker);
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
            case 'tool': return {kind,tool:data.kind,species:data.species,uses:data.uses,mode:data.mode};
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
        const key = JSON.stringify([held.kind,held.species,held.label,held.color,held.biting,held.tool,held.big,held.mode]);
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
        } else if (held.kind === 'tool' && held.tool === 'watering') {
            const tool=this.game.city.watering.model(held.mode);
            tool.scale.setScalar(.58);tool.rotation.y=Math.PI;
            tool.traverse(node=>{if(node.isMesh)geometries.push(node.geometry);});
            model.add(tool);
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
            if(kind==='car'&&attacker===self&&glass)this.n.streets.reportGlassBreak();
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
        if(hit.glass)this.n.encounters.impacts.strike(hit,direction,layer);
        this.socket.timeout(2500).emit('room:impact',{
            kind:hit.water?'water':hit.glass?'glass':'prop',layer,
            origin:this.game.camera.position.toArray(),hit:hit.point.toArray(),direction:direction.toArray()
        },(error,accepted)=>{
            if(!hit.glass&&(error||!accepted))this.n.encounters.impacts.strike(hit,direction,layer);
        });
        return true;
    }

    addImpact(impact){
        if(impact.kind==='glass'&&impact.attacker===this.socket.id)return;
        if(this.seenImpacts.has(impact.id))return;
        this.seenImpacts.add(impact.id);this.impacts.push(impact);
        if(this.impacts.length>180)this.impacts.shift();
        if(this.seenImpacts.size>350)this.seenImpacts.delete(this.seenImpacts.values().next().value);
    }

    update(layer, now) {
        if (this.controlling && this.look.lengthSq() && now >= (this.nextControl||0)) {
            this.nextControl=now+50;
            this.socket.emit('room:admin-input', { yaw: this.look.x, pitch: this.look.y });
            this.look.set(0, 0);
        }
        const origin=this.game.camera.position;
        this.impacts=this.impacts.filter(effect=>{
            if(effect.layer!==layer || origin.distanceToSquared(new THREE.Vector3().fromArray(effect.hit))>110*110) return true;
            const hits=this.n.encounters.impacts, direction=new THREE.Vector3().fromArray(effect.direction);
            const hit=hits.target(direction,layer,new THREE.Vector3().fromArray(effect.origin),true);
            const point=new THREE.Vector3().fromArray(effect.hit);
            if (hit && point.distanceTo(hit.point)<.85 && effect.kind===(hit.water?'water':hit.glass?'glass':'prop'))
                hits.strike(hit,direction,layer,false);
            else if(effect.kind==='water')hits.ripple({point,normal:direction.clone().normalize().negate()},layer);
            return false;
        });
    }
}
