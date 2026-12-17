// The room records the owner of each shared placement. A remote display is never indexed as a local item.
class CityMultiplayerItems {
    constructor(multiplayer) {
        this.mp = multiplayer;
        this.game = multiplayer.game;
        this.n = this.game.city.neighborhood;
        this.socket = multiplayer.socket;
        this.native = new Map();
        this.items = new Map();
        this.pending = new Set();
        this.socket.on('room:item:placed', (code, item) => {
            if (code === this.mp.room?.code) this.show(item);
        });
        this.socket.on('room:item:removed', (code, id) => {
            if (code === this.mp.room?.code) this.hide(id);
        });
        this.socket.on('room:item:received', (code, from) => {
            if (code === this.mp.room?.code) this.game.city.notice('Gift received', from + ' gave you an item. You can pick it up now.');
        });

        this.dialog = document.createElement('dialog');
        this.dialog.className = 'city-multiplayer-panel';
        this.dialog.setAttribute('aria-labelledby', 'room-gift-title');
        this.dialog.innerHTML = '<header><h2 id="room-gift-title">Gift this item</h2>'+
            '<button type="button" aria-label="Close gift picker">×</button></header><div data-recipients></div>';
        multiplayer.display.append(this.dialog);
        this.dialog.querySelector('button').onclick = () => this.closeGift();
        this.dialog.addEventListener('cancel', event => { event.preventDefault(); this.closeGift(); });
    }

    get connected() { return Boolean(this.mp.room && this.socket.connected); }

    join(ownerId, records) {
        this.clear();
        this.ownerId = ownerId;
        const now = performance.now();
        let index = 0;
        for (const entry of this.localPlacements()) {
            if (this.isPrivate(entry.model)) {
                this.untag(entry.model);
                continue;
            }
            const { roomItemId, roomItemCode } = entry.model.userData;
            if (roomItemId && roomItemCode === this.mp.room.code) {
                this.native.set(roomItemId, { entry, layer: entry.model.userData.roomItemLayer, next: now + index++ * 55 });
            } else {
                const layer = entry.layer || this.layerOf(entry.model);
                this.track(entry, layer, now + ++index * 55);
            }
        }
        for (const record of records) this.show(record);
    }

    clear() {
        this.closeGift(false);
        for (const id of this.items.keys()) this.hide(id);
        this.native.clear();
        this.pending.clear();
        this.ownerId = null;
    }

    localPlacements() {
        const { market, seeds } = this.game;
        const plants = market.placedPots.filter(model => model.parent).map(model => this.plantEntry(model.userData.pottedPlant, model));
        for (const {plant, layer, below} of seeds.planted) {
            if (plant.parent && !plant.userData.harvested) plants.push({ ...this.plantEntry(plant), layer: layer || (below ? 'lower' : 'surface') });
        }
        for (const {marker, species, layer, below} of seeds.sownSeeds) {
            plants.push({ kind: 'seed-marker', species, model: marker, layer: layer || (below ? 'lower' : 'surface') });
        }
        if (this.n.airport.suitcase === 'dropped') plants.push({ kind: 'suitcase', model: this.n.airport.suitcaseModel });
        return plants.concat(this.n.drops.items);
    }

    plantEntry(plant, model = plant) {
        return { kind: 'plant', model, plant, held: { paid: true, grown: true,
            item: { model, plant, species: plant.userData.growthSpecies, state: 'owned' } } };
    }

    layerOf(model) {
        for (let parent = model.parent; parent; parent = parent.parent) {
            if (parent === this.game.ocean.root) return 'ocean';
        }
        const y = model.getWorldPosition(new THREE.Vector3()).y;
        return y < this.game.ocean.topY ? 'ocean' : y < -8 ? 'lower' : 'surface';
    }

    isPrivate(model) {
        return NurseryLayout.privateAt(model.getWorldPosition(new THREE.Vector3()).toArray());
    }

    isPlaced(entry) {
        if (!entry.model.parent) return false;
        if (entry.kind === 'plant') return entry.model === entry.plant ?
            this.game.seeds.planted.some(({plant}) => plant === entry.plant) :
            this.game.market.placedPots.includes(entry.model);
        if (entry.kind === 'seed-marker') return this.game.seeds.sownSeeds.some(({marker}) => marker === entry.model);
        if (entry.kind === 'suitcase') return this.n.airport.suitcase === 'dropped';
        return this.n.drops.items.some(item => item.model === entry.model);
    }

    track(entry, layer = this.n.playerLayer(), scheduled) {
        if (!this.connected || !this.ownerId || !entry.model.parent || !layer || this.isPrivate(entry.model)) return;
        const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
        const { model } = entry;
        this.native.set(id, { entry, layer, next: scheduled ?? 0 });
        Object.assign(model.userData, { roomItemId: id, roomItemCode: this.mp.room.code, roomItemLayer: layer });
        if (scheduled === undefined) this.publish(id, this.native.get(id), performance.now());
    }

    sprout(seed, plant) {
        const entry = this.plantEntry(plant);
        const {roomItemId: id, roomItemCode, roomItemLayer} = seed.marker.userData;
        if (!id || roomItemCode !== this.mp.room?.code) {
            this.track(entry, seed.layer || (seed.below ? 'lower' : 'surface'));
            return;
        }
        this.untag(seed.marker);
        Object.assign(plant.userData,{roomItemId:id,roomItemCode,roomItemLayer});
        const native = this.native.get(id);
        if (native) {
            native.entry = entry;
            native.next = 0;
        }
    }

    untag(model) {
        delete model.userData.roomItemId;
        delete model.userData.roomItemCode;
        delete model.userData.roomItemLayer;
    }

    packPlant(plant, now, node) {
        const save = this.game.persistence;
        const { container, pose, data, state, buds, pitchers, flower, snap, vineSeed } =
            save.plantRecord(plant, now, now);
        const body = plant.biting;
        const bite = body && { pose: save.transform(body.root), size: body.scale,
            joints: [body.head.rotation.y, body.top.rotation.x, body.bottom.rotation.x] };
        return { container, pose, node, data, state, buds, pitchers, flower, snap, vineSeed, bite };
    }

    form(entry, now = performance.now()) {
        if (entry.kind === 'plant') {
            const node = { p: [0, 0, 0], q: [0, 0, 0, 1], s: [1, 1, 1], visible: true };
            const form = this.packPlant(entry.plant, now, node);
            if (form.container === 'bare') form.pose = node;
            return form;
        }
        if (entry.kind === 'tray') return entry.data.clones.map(clone =>
            this.packPlant(clone.plant, entry.storedAt ?? now, this.game.persistence.transform(clone.model)));
        return null;
    }

    describe(id, native, now) {
        const { entry, layer } = native, { model } = entry;
        model.updateWorldMatrix(true, true);
        const position = new THREE.Vector3(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3();
        model.matrixWorld.decompose(position, rotation, scale);
        const item = entry.kind === 'seed-marker' ? {kind: entry.kind, species: entry.species} : this.mp.play.describe(entry);
        return { id, layer, position: position.toArray(), rotation: rotation.toArray(), scale: scale.toArray(),
            item, form: this.form(entry, now) };
    }

    publish(id, native, now) {
        const value = this.describe(id, native, now);
        // A growing or moved item is refreshed periodically. Unchanged items send no traffic.
        const revision = JSON.stringify(value);
        if (native.sending) return;
        native.next = now + 4000;
        if (revision === native.last) return;
        native.sending = true;
        this.socket.timeout(3500).emit('room:item:place', value, (error, ok) => {
            native.sending = false;
            if (this.native.get(id) !== native) return;
            if (ok && !error) native.last = revision;
            else if (!error && !this.items.has(id)) {
                this.native.delete(id);
                this.untag(native.entry.model);
                this.game.city.notice('Room items', 'This item could not be shared. It is still yours here.');
            }
        });
    }

    update(now) {
        for (const [id, native] of this.native) {
            if (this.pending.has(id)) continue;
            if (!this.isPlaced(native.entry) || this.isPrivate(native.entry.model)) {
                this.native.delete(id);
                this.untag(native.entry.model);
                this.socket.timeout(3000).emit('room:item:remove', id, () => {});
            } else if (now >= native.next) this.publish(id, native, now);
        }
    }

    restorePlant(record, id, now) {
        const { persistence:save, garden } = this.game;
        const saveId = 'room-preview-' + id;
        const plant = save.restorePlant({ ...record, id: saveId, parent: 'world', slot: null }, now);
        const model = save.node(plant);
        save.pose(plant, record.pose);
        if (record.bite && plant.biting) {
            const body = plant.biting;
            save.pose(body.root, record.bite.pose);
            body.scale = record.bite.size;
            [body.head.rotation.y, body.top.rotation.x, body.bottom.rotation.x] = record.bite.joints;
        }
        save.plants.delete(saveId);
        garden.livingPlants = garden.livingPlants.filter(current => current !== plant);
        garden.growingPlants = garden.growingPlants.filter(state => state !== plant.growthState);
        garden.retiringOrgans = garden.retiringOrgans.filter(organ => !plant.getObjectById(organ.root.id));
        plant.userData.inStorage = true;
        return { plant, model };
    }

    makeEntry(record) {
        const { item, form, id } = record, { kind } = item, now = performance.now();
        const { game, n } = this;
        let data, model, plant, held;
        switch (kind) {
            case 'seed-marker': model = game.seeds.makeSeedMarker(item.species); break;
            case 'plant':
                ({ plant, model } = this.restorePlant(form, id, now));
                held = { paid: true, grown: true, item: { species: item.species, model, plant, state: 'owned' } };
                break;
            case 'tray':
                data = game.propagation.makeTray(item.species);
                data.stage = item.ready ? 'ready' : 'needs-acclimation';
                data.clones = form.map((clone, index) => this.restorePlant(clone, id + '-' + index, now));
                for (const clone of data.clones) data.model.add(clone.model);
                model = data.model;
                break;
            case 'seeds': {
                const carried = game.seeds.heldSeeds;
                game.seeds.giveSeeds(item.species, item.complimentary ? 'Nursery seed drawer' : 'Collected', now, true, { bitingHamata: item.biting });
                data = game.seeds.heldSeeds;
                game.seeds.heldSeeds = carried;
                data.count = item.count;
                model = data.model;
                break;
            }
            case 'bug': data = game.bugs.createBug(item.big); model = data.model; break;
            case 'tool': data = game.city.makeTool(item.tool, item); model = data.model; break;
            case 'food':
                data = n.food.makeItem({ label: item.label, type: item.drink ? 'drink' : 'food', restoration: item.hunger, health: item.health });
                model = data.model;
                break;
            case 'balloon': ({ model } = n.drops.balloon(item.color)); break;
            case 'suitcase': model = n.airport.suitcaseModel.clone(true); break;
            default: return null;
        }
        model.userData.roomItemPreview = true;
        return { kind, data, model, plant, held, color: item.color, storedAt: now };
    }

    discard(entry) {
        if (!entry) return;
        entry.model.parent?.remove(entry.model);
        if (entry.kind === 'suitcase') return;
        if (entry.kind === 'seed-marker') { this.game.seeds.dispose(entry.model); return; }
        if (entry.kind === 'balloon') entry.model.children[0].material.dispose();
        else this.mp.play.disposeGift(entry);
    }

    show(record) {
        const { id } = record;
        if (NurseryLayout.privateAt(record.position)) { this.hide(id); return; }
        let native = this.native.get(id);
        let view = this.items.get(id);
        const mine = record.ownerId === this.ownerId;
        if (native && !mine) {
            this.native.delete(id);
            this.untag(native.entry.model);
            const entry = native.entry;
            if (entry.kind === 'suitcase') this.n.airport.suitcase = 'gifted';
            else {
                this.n.drops.items = this.n.drops.items.filter(item => item.model !== entry.model);
                this.discard(entry);
            }
            native = null;
            this.game.persistence?.queueSave();
        }
        const signature = native ? null : JSON.stringify([record.item, record.form]);
        if (view && view.signature !== signature) {
            this.hide(id);
            view = null;
        }
        const root = this.mp.layers[record.layer];
        if (!view) {
            const entry = native ? null : this.makeEntry(record);
            if (entry) root.add(entry.model);
            const label = this.mp.nameplate(record.ownerName + '’s item');
            label.scale.set(1.45, .31, 1);
            root.add(label);
            view = { entry, label, signature, name: record.ownerName, record };
            this.items.set(id, view);
        }
        if (view.name !== record.ownerName) {
            this.disposeLabel(view.label);
            view.label = this.mp.nameplate(record.ownerName + '’s item');
            view.label.scale.set(1.45, .31, 1);
            root.add(view.label);
            view.name = record.ownerName;
        }
        view.record = record;
        if (view.entry) {
            const { model } = view.entry;
            model.position.copy(root.worldToLocal(new THREE.Vector3().fromArray(record.position)));
            model.quaternion.fromArray(record.rotation);
            model.scale.fromArray(record.scale);
        }
        const model = native?.entry.model || view.entry?.model;
        const bounds = model && new THREE.Box3().setFromObject(model);
        const point = new THREE.Vector3().fromArray(record.position);
        view.solidBounds = null;
        if (bounds && !bounds.isEmpty()) {
            point.y = bounds.max.y;
            if (view.entry) {
                const parts = view.entry.plant?.biting?.solids;
                view.solidBounds = bounds;
                view.solidParts = parts ? parts.map(({mesh}) => new THREE.Box3().setFromObject(mesh)) : [bounds];
            }
        }
        view.label.position.copy(root.worldToLocal(point.add(new THREE.Vector3(0, .21, 0))));
    }

    solidBoxes(layer, position) {
        const boxes = [];
        for (const {record, solidBounds, solidParts} of this.items.values()) {
            if (record.layer === layer && solidBounds?.distanceToPoint(position) < 4) boxes.push(...solidParts);
        }
        return boxes;
    }

    floorAt(layer, position, eyeHeight, floor) {
        const feet = position.y - eyeHeight;
        const radius = this.game.garden.playerRadius;
        for (const box of this.solidBoxes(layer, position)) {
            if (feet >= box.max.y - .055 && position.x > box.min.x - radius && position.x < box.max.x + radius &&
                position.z > box.min.z - radius && position.z < box.max.z + radius) floor = Math.max(floor, box.max.y);
        }
        return floor;
    }

    disposeLabel(label) {
        label.parent?.remove(label);
        label.material.map.dispose();
        label.material.dispose();
    }

    hide(id) {
        const view = this.items.get(id);
        if (!view) return;
        this.discard(view.entry);
        this.disposeLabel(view.label);
        this.items.delete(id);
    }

    canCarry(entry) {
        const { storage } = this.game;
        if (!storage.canUse() || this.n.driving.driving || this.mp.play.controlsPlayer) return false;
        if (entry.kind === 'balloon') return this.n.food.balloonColor === null;
        if (entry.kind === 'seed-marker' || entry.kind === 'plant' && entry.model === entry.plant && entry.plant.userData.dead) return false;
        if (!storage.handsFree() || !storage.canUnpack(entry) || this.n.encounters.equipped) return false;
        return entry.kind !== 'suitcase' || ['unclaimed', 'gifted'].includes(this.n.airport.suitcase);
    }

    take(id, receive) {
        if (this.pending.has(id)) return;
        this.pending.add(id);
        this.socket.timeout(4000).emit('room:item:take', id, (error, record) => {
            this.pending.delete(id);
            if (error || !record) {
                this.game.city.notice('Room items', 'Only the current owner can pick this item up.');
                return;
            }
            receive(record);
            this.game.persistence?.queueSave();
        });
    }

    pickLocal(model, pickUp) {
        const { roomItemId: id, roomItemCode } = model.userData;
        if (!id || roomItemCode !== this.mp.room?.code) return false;
        if (!this.connected || !this.ownerId) {
            this.game.city.notice('Room items', 'Wait for the room to reconnect before picking up this item.');
            return true;
        }
        const native = this.native.get(id);
        if (!native) return false;
        if (this.pending.has(id)) return true;
        if (!this.items.has(id) && !native.sending) return false;
        this.take(id, () => {
            this.native.delete(id);
            this.untag(model);
            if (pickUp() === false && this.isPlaced(native.entry)) this.track(native.entry);
        });
        return true;
    }

    pickRemote(id) {
        const view = this.items.get(id);
        if (!view?.entry || view.record.ownerId !== this.ownerId) return;
        if (!this.canCarry(view.entry)) {
            this.game.city.notice('Pick up item', 'Free your hands and check that you can carry it here.');
            return;
        }
        this.take(id, record => {
            const entry = this.makeEntry(record);
            if (this.canCarry(entry)) {
                if (entry.kind === 'plant' && entry.plant === entry.model) entry.model.scale.fromArray(record.scale);
                this.adopt(entry);
                return;
            }
            // The hands may have filled while the server was answering.
            if (['balloon', 'suitcase'].includes(entry.kind) || entry.kind === 'plant' && entry.plant === entry.model) {
                this.discard(entry);
                this.socket.timeout(3500).emit('room:item:place', { ...record }, () => {});
                return;
            }
            this.adoptPlants(entry);
            entry.point = new THREE.Vector3().fromArray(record.position);
            entry.layer = record.layer;
            entry.hand = { position: entry.model.position.toArray(), rotation: entry.model.quaternion.toArray() };
            this.n.drops.park(entry);
            this.track(entry, record.layer);
        });
    }

    adoptPlants(entry) {
        delete entry.model.userData.roomItemPreview;
        for (const plant of this.game.storage.parkedPlants(entry)) {
            delete plant.userData.saveId;
            this.game.garden.livingPlants.push(plant);
            if (!plant.userData.dead) this.game.garden.growingPlants.push(plant.growthState);
        }
    }

    adopt(entry) {
        if (entry.kind === 'balloon') {
            this.n.food.setBalloon(entry.color);
            this.discard(entry);
        } else if (entry.kind === 'suitcase') {
            this.n.airport.restoreGiftSuitcase();
            this.discard(entry);
        } else {
            this.adoptPlants(entry);
            if (entry.kind === 'plant' && entry.model === entry.plant) {
                entry.plant.userData.inStorage = false;
                this.game.market.takeGrownPlant(entry.plant, true);
            } else this.game.storage.unpackToHand(entry, performance.now());
            if (entry.kind === 'bug') entry.model.position.set(.38, -.4, -.85);
            if (entry.kind === 'seeds') {
                entry.model.position.set(.37, -.60, -.95);
                entry.model.rotation.set(.12, -.12, .025);
            }
        }
    }

    targets(add, layer) {
        if (!this.connected) return;
        for (const [id, { record, entry }] of this.items) {
            if (record.layer !== layer || record.ownerId !== this.ownerId || !entry || !this.canCarry(entry)) continue;
            const point = new THREE.Vector3().fromArray(record.position).add(new THREE.Vector3(0, .28, 0));
            if (point.distanceToSquared(this.game.camera.position) < 14 &&
                this.game.seeds.clearLine(point, layer === 'lower')) add(point, 'room-item', 'E · Pick up your item', 3.5, id);
        }
    }

    offerGift() {
        if (!this.connected) return false;
        const camera = this.game.camera, layer = this.n.playerLayer(), direction = camera.getWorldDirection(new THREE.Vector3());
        let aimed, closest = 3.6;
        for (const { record } of this.items.values()) {
            if (record.ownerId !== this.ownerId || record.layer !== layer || record.item.kind === 'seed-marker') continue;
            const point = new THREE.Vector3().fromArray(record.position).add(new THREE.Vector3(0, .32, 0));
            const offset = point.clone().sub(camera.position), distance = offset.length();
            if (distance < closest && offset.normalize().dot(direction) > .69 && this.game.seeds.clearLine(point, layer === 'lower')) {
                aimed = record; closest = distance;
            }
        }
        if (!aimed) return false;
        const recipients = this.dialog.querySelector('[data-recipients]');
        recipients.replaceChildren();
        const position = new THREE.Vector3().fromArray(aimed.position);
        for (const peer of this.mp.peers.values()) {
            if (peer.state?.layer !== layer || peer.state.driving) continue;
            const feet = new THREE.Vector3().fromArray(peer.state.position);
            if (feet.distanceTo(position) > 6 || feet.distanceTo(camera.position) > 5) continue;
            const button = document.createElement('button');
            button.type = 'button'; button.textContent = 'Give to ' + peer.nickname;
            button.onclick = () => {
                if (this.pending.has(aimed.id)) return;
                this.pending.add(aimed.id);
                this.closeGift();
                this.socket.timeout(4000).emit('room:item:gift', { id: aimed.id, target: peer.id }, (error, ok) => {
                    this.pending.delete(aimed.id);
                    this.game.city.notice(ok && !error ? 'Gift sent' : 'Gift', ok && !error ?
                        peer.nickname + ' now owns this item.' : 'The item and the other player need to be nearby.');
                });
            };
            recipients.append(button);
        }
        if (!recipients.childElementCount) {
            this.game.city.notice('Gift', 'Ask a player to come closer to the item.');
            return true;
        }
        this.relock = this.mp.controls.isLocked;
        this.mp.stopMovement();
        this.mp.controls.unlock();
        this.dialog.showModal();
        return true;
    }

    closeGift(relock = true) {
        if (!this.dialog.open) return;
        this.dialog.close();
        if (relock && this.relock) this.mp.controls.lock();
    }
}
