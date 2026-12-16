// Rare jungle beetles, carrying, and feeding any living carnivorous plant.
class JungleBugs {
    constructor(scene, camera, garden, jungle, market) {
        this.scene = scene;
        this.camera = camera;
        this.garden = garden;
        this.jungle = jungle;
        this.market = market;
        market.bugs = this;
        this.wildBug = null;
        this.wildBigBug = null;
        this.heldBug = null;
        this.encounterSeconds = window.nurseryDifficulty?.smallBugSeconds||30;
        this.jungleSeconds = 0;
        this.nextEncounter = this.encounterSeconds;
        this.bigEncounterSeconds = window.nurseryDifficulty?.bigBugSeconds||60;
        this.nextBigEncounter = this.bigEncounterSeconds;
        this.bigBugSpeed = 7.6; // Walking is 9 world units/sec; sprinting is faster still.
        this.lastUpdate = performance.now();
        this.wasExploring = false;
        this.noticeUntil = 0;
        this.notice = '';
        this.hud = document.getElementById('bug-status');
        this.materials = {
            shell: new THREE.MeshStandardMaterial({ color: 0x735c32, metalness: 0.35, roughness: 0.4 }),
            body: new THREE.MeshStandardMaterial({ color: 0x272b1c, roughness: 0.7 }),
            stripe: new THREE.MeshStandardMaterial({ color: 0xc8a659, roughness: 0.55 }),
            bigShell: new THREE.MeshStandardMaterial({ color: 0x346653, metalness: 0.5, roughness: 0.3 })
        };
    }

    message(text, now = performance.now()) {
        this.notice = text;
        this.noticeUntil = now + 4000;
        this.hud.textContent = text;
        this.hud.hidden = false;
    }

    createBug(big = false) {
        const model = new THREE.Group();
        model.name = big ? 'rare-large-jungle-beetle' : 'rare-jungle-beetle';
        model.scale.setScalar(big ? 1.5 : 1);
        const mesh = (geometry, material, x, y, z) =>
            this.garden.mesh(geometry, material, model, x, y, z);
        const abdomen = mesh(new THREE.SphereGeometry(0.15, 12, 8), big ? this.materials.bigShell : this.materials.shell, 0, 0.1, 0.08);
        abdomen.scale.set(1, 0.65, 1.5);
        mesh(new THREE.SphereGeometry(0.1, 10, 7), this.materials.body, 0, 0.11, -0.13);
        mesh(new THREE.SphereGeometry(0.075, 10, 7), this.materials.body, 0, 0.09, -0.26);
        mesh(new THREE.BoxGeometry(0.012, 0.012, 0.32), this.materials.stripe, 0, 0.197, 0.08);
        const legs = [];
        for (const side of [-1, 1]) {
            for (let i = 0; i < 3; i++) {
                const pivot = new THREE.Group();
                pivot.position.set(side * 0.07, 0.1, -0.13 + i * 0.15);
                model.add(pivot);
                const knee = new THREE.Vector3(side * 0.18, 0.03, (i - 1) * 0.07);
                const foot = new THREE.Vector3(side * 0.27, -0.09, (i - 1) * 0.11);
                this.garden.beam(pivot, new THREE.Vector3(), knee, 0.014, this.materials.body);
                this.garden.beam(pivot, knee, foot, 0.011, this.materials.body);
                legs.push({ pivot, phase: i * Math.PI + (side < 0 ? Math.PI : 0) });
            }
            this.garden.beam(model, new THREE.Vector3(side * 0.035, 0.12, -0.3),
                new THREE.Vector3(side * 0.11, 0.2, -0.43), 0.008, this.materials.body);
        }
        return { model, legs, big };
    }

    clearBug(bug) {
        if (bug.model.parent) bug.model.parent.remove(bug.model);
        bug.model.traverse(object => { if (object.isMesh) object.geometry.dispose(); });
    }

    canCrawl(x, z) {
        const dx = (x-this.jungle.center.x) / this.jungle.radii.x, dz = (z - this.jungle.center.y) / this.jungle.radii.y;
        return dx * dx + dz * dz < 0.92 * 0.92 && !this.jungle.trunks.some(tree =>
            Math.hypot(tree.x - x, tree.z - z) < tree.radius + 0.35);
    }

    spawn(now, big = false) {
        if ((big ? this.wildBigBug : this.wildBug) || (!big && this.heldBug)) return false;
        const position = this.camera.position.clone().sub(this.jungle.root.position);
        const forward = this.camera.getWorldDirection(new THREE.Vector3());
        const heading = Math.atan2(forward.x, forward.z);
        let point = null;
        for (let i = 0; i < 32; i++) {
            const angle = heading + (this.jungle.random() - 0.5) * (i < 16 ? 1.8 : Math.PI * 2);
            const distance = 2.8 + this.jungle.random() * 1.7;
            const x = position.x + Math.sin(angle) * distance;
            const z = position.z + Math.cos(angle) * distance;
            const separate=[this.wildBug,this.wildBigBug].every(other=>!other||
                Math.hypot(other.model.position.x-x,other.model.position.z-z)>1.8);
            if (this.canCrawl(x, z) && separate) { point = new THREE.Vector3(x, 0.095, z); break; }
        }
        if (!point) return false;
        const bug = this.createBug(big);
        bug.model.position.copy(point);
        bug.home = point.clone();
        bug.heading = this.jungle.random() * Math.PI * 2;
        bug.turnAt = now + (big ? 550 : 2000);
        bug.expiresAt = now + (big ? 90000 : 45000);
        this.jungle.root.add(bug.model);
        if (big) this.wildBigBug = bug;
        else this.wildBug = bug;
        this.message(big ? 'A large, fast beetle! Chase it and G to catch. Feeding it grows a flower!' :
            'Something is crawling nearby… Look down. G to catch it.', now);
        return true;
    }

    nearbyBug() {
        const forward = this.camera.getWorldDirection(new THREE.Vector3());
        let nearest=null,score=Infinity;
        for(const bug of [this.wildBug,this.wildBigBug]) {
            if(!bug)continue;
            const point=bug.model.getWorldPosition(new THREE.Vector3());
            point.y+=bug.big?0.22:0.15;
            const delta=point.sub(this.camera.position),horizontal=Math.hypot(delta.x,delta.z);
            const vertical=Math.abs(delta.y),aim=delta.clone().normalize().dot(forward);
            // Eye-to-ground distance must not subtract from horizontal hand reach.
            // Small beetles directly underfoot are catchable without pixel-perfect aiming.
            const underfoot=horizontal<1.35,reach=bug.big?3.4:3.1;
            const candidate=(1-aim)*4+horizontal*0.4-(underfoot?1:0);
            if(horizontal<reach&&vertical<3.2&&(aim>0.12||underfoot)&&candidate<score){nearest=bug;score=candidate;}
        }
        return nearest;
    }

    grab(active, falling) {
        if (falling||this.market.city?.heldTool||this.market.propagation?.heldTray) return false;
        if (this.heldBug) {
            this.message('Bug in hand. Look at a nearby carnivorous plant and press E to feed.');
            return true;
        }
        if (!active) return false;
        const bug = this.nearbyBug();
        if (!bug) return false;
        if (this.market.held) {
            this.message('Place your paid pot with G, or return an unpaid plant, before catching a bug.');
            // Let the usual market G action free the hand.
            return false;
        }
        if(bug.big)this.wildBigBug=null;
        else this.wildBug = null;
        this.heldBug = bug;
        this.camera.add(bug.model);
        bug.model.position.set(0.38, -0.4, -0.85);
        bug.model.rotation.set(0.2, -0.45, 0.1);
        bug.model.scale.setScalar(0.8 * (bug.big ? 1.5 : 1));
        this.message(bug.big ? 'Caught the large beetle! E to feed: 8× growth for 5 seconds + a flower.' :
            'Caught a jungle beetle! E near a carnivorous plant to feed it.');
        return true;
    }

    plantTarget() {
        const forward = this.camera.getWorldDirection(new THREE.Vector3());
        let nearest = null, nearestScore = Infinity;
        for (const plant of this.garden.livingPlants) {
            if(this.garden.exotics?.isSpecies(plant.userData.growthSpecies))continue;
            if(plant.userData.propagationLocked||plant.userData.inStorage)continue;
            if (!this.garden.isConnected(plant)) continue;
            const point = plant.feedingTrap ? plant.feedingTrap.trap.getWorldPosition(new THREE.Vector3()) :
                plant.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,
                    plant.getWorldScale(new THREE.Vector3()).y *
                        (['pinguicula','drosera'].includes(plant.userData.growthSpecies) ? 0.16 : 0.55), 0));
            const delta = point.clone().sub(this.camera.position), distance = delta.length();
            if (distance > 3.2 || distance < 0.05) continue;
            const direction = delta.normalize(), aim = direction.dot(forward);
            if (aim < 0.65) continue;
            // Glass walls, solid doors and shop counters still block reaching through them.
            const below = point.y < this.market.root.position.y + 10;
            const origin = this.camera.position.clone();
            if (below) origin.sub(this.market.root.position);
            const ray = new THREE.Ray(origin, direction), hit = new THREE.Vector3();
            const boxes = below ? this.market.colliders.concat(this.market.buildings.map(b => b.doorBox)) :
                this.garden.colliders.concat(this.garden.greenhouses.map(h => h.doorBox));
            if (boxes.some(box => ray.intersectBox(box, hit) && origin.distanceTo(hit) < distance - 0.2)) continue;
            const score = distance + (1 - aim) * 2;
            if (score < nearestScore) { nearest = plant; nearestScore = score; }
        }
        return nearest;
    }

    feed() {
        if (!this.heldBug) return false;
        const plant = this.plantTarget();
        if (!plant) return false; // Keep E working for doors, people and checkout.
        const big=this.heldBug.big,seconds=big?5:3;
        if (!this.garden.feedPlant(plant,performance.now(),{boostSeconds:seconds,bloom:big,prey:this.heldBug})) {
            this.message(plant.stickyMeal ? 'A bug is still stuck here. Wait for new leaves to cover it.' :
                plant.sundewCurl ? 'This sundew leaf is slowly reopening. Give it a moment.' :
                ['pinguicula','drosera'].includes(plant.userData.growthSpecies)&&!plant.feedingLeaf ?
                'This seedling needs a larger leaf before it can hold a bug.' : plant.snapStartedAt !== undefined ?
                'This trap is digesting. Wait for it to reopen before feeding again.' :
                'This plant is still enjoying its growth boost.');
            return true;
        }
        const sticky=plant.stickyMeal?.bug===this.heldBug;
        if(!sticky)this.clearBug(this.heldBug);
        this.heldBug = null;
        const label=plant.userData.plantLabel||'Plant';
        this.message((plant.userData.growthSpecies==='dionaea'?'Snap! ':'')+label+
            ' fed · 8× growth for '+seconds+' seconds.'+(sticky?' Bug stuck to the leaf.':'')+
            (plant.userData.growthSpecies==='drosera'?' Tentacles and leaf curling around it.':'')+
            (plant.userData.bitingHamata?' '+((plant.userData.bitingMeals||0)%3)+' of 3 bugs toward the next bloom.'+
                (plant.userData.bitingQueuedBlooms?' A bloom is queued.':plant.flower?' A flower is growing.':''):
                plant.flower?' Flower stalk sprouting!':plant.userData.bloomEarned?' Flowering earned; waiting for adulthood / growing season.':
                    ' Three small bugs within five minutes earn a flower.'));
        return true;
    }

    update(active, falling, now = performance.now()) {
        const elapsed = Math.max(0, (now - this.lastUpdate) / 1000);
        this.lastUpdate = now;
        const exploring = active && !falling && this.jungle.fogAmount(this.camera.position) > 0.1;
        if (exploring && this.wasExploring) this.jungleSeconds += elapsed;
        this.wasExploring = exploring;
        if(exploring&&this.jungleSeconds>=this.nextBigEncounter) {
            if(this.wildBigBug){this.clearBug(this.wildBigBug);this.wildBigBug=null;}
            const spawned=this.spawn(now,true);
            // A cramped forest edge should delay the encounter briefly, not skip a minute.
            this.nextBigEncounter=this.jungleSeconds+(spawned||this.wildBigBug?this.bigEncounterSeconds:5);
        }
        if (exploring && this.jungleSeconds >= this.nextEncounter) {
            // Refresh an uncaught small encounter at the next 30-second slot.
            if(this.wildBug){this.clearBug(this.wildBug);this.wildBug=null;}
            if (!this.heldBug) this.spawn(now);
            // Never accumulate a burst of encounters while a bug is already present/carried.
            this.nextEncounter = this.jungleSeconds + this.encounterSeconds;
        }
        for (const bug of [this.wildBug,this.wildBigBug]) {
            if(!bug)continue;
            if (now >= bug.expiresAt) {
                this.clearBug(bug);
                if(bug.big)this.wildBigBug=null;
                else this.wildBug = null;
            } else {
                const dt = Math.min(elapsed, 0.1);
                if (now > bug.turnAt) {
                    if(bug.big) {
                        const player=this.camera.position.clone().sub(this.jungle.root.position);
                        const away=Math.atan2(bug.model.position.x-player.x,bug.model.position.z-player.z);
                        bug.heading=away+(this.jungle.random()<0.5?-1:1)*(0.7+this.jungle.random()*1.4);
                        bug.turnAt=now+400+this.jungle.random()*450;
                    } else {
                        bug.heading += (this.jungle.random() - 0.5) * 1.8;
                        bug.turnAt = now + 1500 + this.jungle.random() * 2500;
                    }
                }
                const speed=bug.big?this.bigBugSpeed:0.35;
                const x = bug.model.position.x + Math.sin(bug.heading) * dt * speed;
                const z = bug.model.position.z + Math.cos(bug.heading) * dt * speed;
                if (this.canCrawl(x, z) && Math.hypot(x - bug.home.x, z - bug.home.z) < (bug.big?16:4)) {
                    bug.model.position.x = x;
                    bug.model.position.z = z;
                } else {bug.heading += Math.PI * 0.7;bug.turnAt=now+200;}
                bug.model.rotation.y = bug.heading + Math.PI;
                for (const { pivot, phase } of bug.legs) pivot.rotation.y = Math.sin(now * 0.012 + phase) * 0.35;
            }
        }
        if (now < this.noticeUntil) return;
        const target = this.heldBug ? this.plantTarget() : null;
        const nearby = exploring && this.nearbyBug();
        this.hud.hidden = !this.heldBug && !nearby;
        if (this.heldBug) this.hud.textContent = (this.heldBug.big?'LARGE BUG':'BUG')+' IN HAND · '+(target ?
            'E to feed '+target.userData.plantLabel : 'Look at a nearby carnivorous plant, then E to feed.');
        else if (nearby) this.hud.textContent = (nearby.big?'LARGE FAST BEETLE':'JUNGLE BEETLE')+' · G to catch';
    }
}
