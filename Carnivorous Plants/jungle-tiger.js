// A roaming, tree-leaping tiger with a timed knockdown camera sequence.
class JungleTiger {
    constructor(scene, camera, jungle, market) {
        this.camera = camera;
        this.jungle = jungle;
        this.market = market;
        this.root = new THREE.Group();
        this.root.name = 'Jungle Tiger';
        this.root.position.copy(jungle.root.position);
        scene.add(this.root);
        this.model = new THREE.Group();
        this.model.name = 'striped-jungle-tiger';
        this.root.add(this.model);
        this.legs = [];
        this.tail = [];
        this.perches = [];
        this.mode = 'walk';
        this.lastUpdate = performance.now();
        this.nextTreeAt = this.lastUpdate + 15000;
        this.attackCooldownUntil = 0;
        this.knockdown = null;
        this.attackRadius = 3.7;
        this.walkSpeed = 1.5;
        this.retreatSpeed = 3;
        this.contactGraceUntil = 0;
        this.fallSeconds = 0.4;
        this.lookUpSeconds = 3;
        this.riseSeconds = 1.8;
        this.status = document.getElementById('tiger-status');
        this.materials = {
            fur: new THREE.MeshStandardMaterial({ map: this.stripeTexture(), roughness: 0.87 }),
            white: new THREE.MeshStandardMaterial({ color: 0xe8ddc3, roughness: 0.95 }),
            black: new THREE.MeshStandardMaterial({ color: 0x201c17, roughness: 0.8 }),
            eye: new THREE.MeshStandardMaterial({ color: 0xcaa345, roughness: 0.35 })
        };
        this.buildModel();
        this.buildPerches();
        this.model.position.set(6, 0.1, 35);
        if (!this.validGround(this.model.position)) this.model.position.copy(this.groundTarget());
        this.target = this.groundTarget();
        this.bodyBox = new THREE.Box3();
        market.colliders.push(this.bodyBox);
        // Pointer-lock controls listen on document. Capture first while the fall owns the camera.
        document.addEventListener('mousemove', event => {
            if (this.blocksPlayer) event.stopImmediatePropagation();
        }, true);
    }

    get blocksPlayer() { return this.mode === 'pounce' || this.knockdown !== null; }

    stripeTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 512; canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#c57b32'; ctx.fillRect(0, 0, 512, 256);
        const shade = ctx.createLinearGradient(0, 0, 0, 256);
        shade.addColorStop(0, '#9c572b'); shade.addColorStop(0.5, '#dc913e');
        shade.addColorStop(1, '#ead7ae');
        ctx.fillStyle = shade; ctx.fillRect(0, 0, 512, 256);
        ctx.fillStyle = '#282019';
        for (let i = 0; i < 14; i++) {
            const x = i * 38, bend = Math.sin(i * 2.7) * 15;
            ctx.beginPath();
            ctx.moveTo(x - 8, 0);
            ctx.bezierCurveTo(x + 22, 45, x - 20 + bend, 100, x + bend, 188 + i % 3 * 16);
            ctx.bezierCurveTo(x + 15 + bend, 125, x + 2, 65, x + 10, 0);
            ctx.fill();
            if (i % 2 === 0) {
                ctx.beginPath(); ctx.moveTo(x + 19, 256);
                ctx.bezierCurveTo(x - 2, 212, x + 34, 180, x + 23, 139);
                ctx.bezierCurveTo(x + 48, 198, x + 12, 224, x + 31, 256); ctx.fill();
            }
        }
        return new THREE.CanvasTexture(canvas);
    }

    ellipsoid(parent, material, x, y, z, sx, sy, sz) {
        const mesh = this.jungle.mesh(new THREE.SphereGeometry(1, 16, 10), material, parent, x, y, z);
        mesh.scale.set(sx, sy, sz);
        return mesh;
    }

    buildModel() {
        const m = this.materials, model = this.model;
        this.body = this.ellipsoid(model, m.fur, 0, 1.1, 0, 0.38, 0.43, 1.15);
        this.ellipsoid(model, m.white, 0, 0.91, 0.1, 0.28, 0.21, 0.95);
        this.ellipsoid(model, m.fur, 0, 1.15, 0.65, 0.42, 0.51, 0.49);
        this.ellipsoid(model, m.fur, 0, 1.08, -0.75, 0.36, 0.42, 0.47);
        this.head = new THREE.Group();
        this.head.position.set(0, 1.3, 1.03);
        model.add(this.head);
        this.ellipsoid(this.head, m.fur, 0, 0.08, 0.24, 0.35, 0.34, 0.4);
        for (const side of [-1, 1]) {
            this.ellipsoid(this.head, m.white, side * 0.15, -0.06, 0.55, 0.19, 0.15, 0.2);
            this.ellipsoid(this.head, m.black, side * 0.28, 0.4, 0.14, 0.13, 0.15, 0.1);
            this.ellipsoid(this.head, m.white, side * 0.28, 0.4, 0.22, 0.075, 0.09, 0.035);
            this.ellipsoid(this.head, m.black, side * 0.26, 0.2, 0.53, 0.1, 0.065, 0.04);
            this.ellipsoid(this.head, m.eye, side * 0.26, 0.2, 0.56, 0.06, 0.042, 0.025);
            this.ellipsoid(this.head, m.black, side * 0.26, 0.2, 0.58, 0.015, 0.035, 0.009);
            for (let i = 0; i < 3; i++) {
                this.jungle.botanicals.beam(this.head,
                    new THREE.Vector3(side * 0.15, -0.05 - i * 0.035, 0.68),
                    new THREE.Vector3(side * 0.48, -0.06 - i * 0.04, 0.73), 0.004, m.white);
            }
            for (const front of [false, true]) {
                const pivot = new THREE.Group();
                pivot.position.set(side * 0.31, 1, front ? 0.68 : -0.72);
                model.add(pivot);
                this.jungle.mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.48, 10), m.fur,
                    pivot, 0, -0.23, 0);
                const shin = new THREE.Group(); shin.position.set(0, -0.46, 0.02);
                pivot.add(shin);
                this.jungle.mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.42, 10), m.fur,
                    shin, 0, -0.2, 0);
                this.ellipsoid(shin, m.white, 0, -0.45, 0.09, 0.16, 0.12, 0.22);
                this.legs.push({ pivot, shin, phase: (side > 0 ? Math.PI : 0) + (front ? 0 : Math.PI) });
            }
        }
        this.ellipsoid(this.head, m.black, 0, -0.005, 0.72, 0.1, 0.065, 0.065);
        this.ellipsoid(this.head, m.white, 0, -0.19, 0.52, 0.21, 0.07, 0.16);
        let parent = model;
        for (let i = 0; i < 7; i++) {
            const joint = new THREE.Group();
            joint.position.set(0, i === 0 ? 1.08 : 0, i === 0 ? -1 : -0.25);
            parent.add(joint);
            const segment = this.jungle.mesh(new THREE.CylinderGeometry(0.065 - i * 0.005,
                0.075 - i * 0.005, 0.28, 8), i === 6 ? m.black : m.fur, joint, 0, 0, -0.13);
            segment.rotation.x = Math.PI / 2;
            this.tail.push(joint); parent = joint;
        }
    }

    buildPerches() {
        const trees = this.jungle.trunks.filter(t =>
            Math.abs(t.z-this.jungle.center.y)<this.jungle.radii.y*0.75 && Math.abs(t.x-this.jungle.center.x)<this.jungle.radii.x*0.55)
            .sort((a, b) => Math.abs(a.x - this.jungle.trailX(a.z)) - Math.abs(b.x - this.jungle.trailX(b.z)))
            .slice(0, 9);
        for (const tree of trees) {
            const side = tree.x > this.jungle.trailX(tree.z) ? -1 : 1;
            const height = Math.min(tree.collider.max.y * 0.62, 4.3);
            const start = new THREE.Vector3(tree.x, height - 0.15, tree.z);
            const end = new THREE.Vector3(tree.x + side * 3.6, height, tree.z + 0.6);
            const branch = this.jungle.botanicals.beam(this.jungle.root, start, end, 0.2, this.jungle.materials.bark);
            branch.name = 'tiger-perch-branch';
            const point = start.clone().lerp(end, 0.67); point.y = height + 0.2;
            if (!this.validGround(point)) continue;
            this.jungle.botanicals.beam(this.jungle.root,
                new THREE.Vector3(tree.x, height - 1.3, tree.z), point.clone().add(new THREE.Vector3(0, -0.2, 0)),
                0.12, this.jungle.materials.bark);
            this.perches.push({ point, yaw: Math.atan2(side * 3.6, 0.6) });
        }
    }

    regionDistance(point) {
        const x = (point.x-this.jungle.center.x) / this.jungle.radii.x, z = (point.z - this.jungle.center.y) / this.jungle.radii.y;
        return Math.hypot(x, z);
    }

    groundClearance(point) {
        return Math.min(...this.jungle.trunks.map(tree =>
            Math.hypot(tree.x - point.x, tree.z - point.z) - tree.radius));
    }

    validGround(point) {
        return this.regionDistance(point) < 0.78 && this.groundClearance(point) >= 1.05;
    }

    groundTarget(awayFrom = null) {
        for (let i = 0; i < 80; i++) {
            const point = new THREE.Vector3(this.jungle.center.x+(this.jungle.random() - 0.5) * this.jungle.radii.x * 0.76, 0.1,
                this.jungle.southEdge + this.jungle.radii.y*2*(0.15+this.jungle.random()*0.7));
            const away = awayFrom && this.model.position.clone().sub(awayFrom).setY(0);
            const step = point.clone().sub(this.model.position).setY(0);
            if (this.validGround(point) && (!awayFrom ||
                (point.distanceTo(awayFrom) > 8 && step.dot(away) > 0))) return point;
        }
        return this.model.position.clone().setY(0.1);
    }

    face(point, dt = 1) {
        const delta = point.clone().sub(this.model.position);
        const desired = Math.atan2(delta.x, delta.z);
        const difference = Math.atan2(Math.sin(desired - this.model.rotation.y), Math.cos(desired - this.model.rotation.y));
        this.model.rotation.y += difference * Math.min(1, dt * 5);
    }

    leapTo(point, now, perch = null) {
        this.flight = { from: this.model.position.clone(), to: point.clone(), startedAt: now,
            duration: 0.9 + this.model.position.distanceTo(point) * 0.045, perch };
        this.face(point);
        this.mode = 'leap';
    }

    pounce(now) {
        const player = this.camera.position.clone().sub(this.root.position);
        const direction = player.clone().sub(this.model.position).setY(0).normalize();
        const landing = player.clone().addScaledVector(direction, -0.65).setY(0.1);
        this.savedPlayer = { position: this.camera.position.clone(), quaternion: this.camera.quaternion.clone() };
        this.flight = { from: this.model.position.clone(), to: landing, startedAt: now,
            duration: this.model.position.y > 2 ? 0.7 : 0.48 };
        this.face(player);
        this.mode = 'pounce';
        this.attackCooldownUntil = now + 20000;
        this.status.textContent = 'Too close! The tiger is pouncing!';
        this.status.hidden = false;
    }

    knockPlayerDown(now) {
        this.market.city?.neighborhood.airport.adjustHealth(-20);
        const standing = this.savedPlayer.position.clone();
        standing.y = this.root.position.y + 2;
        const tigerWorld = this.model.position.clone().add(this.root.position);
        const away = standing.clone().sub(tigerWorld).setY(0);
        if (away.lengthSq() < 0.01) away.set(0, 0, -1);
        away.normalize();
        const pushed = standing.clone().addScaledVector(away, 1.2);
        this.market.resolveMovement(standing, pushed, 2);
        // Overlap recovery may separate vertically from the tiger. Recovery must still
        // finish on the ground, not leave the player standing in mid-air.
        pushed.y = standing.y;
        const fallen = pushed.clone().setY(this.root.position.y + 0.33);
        const yaw = new THREE.Euler().setFromQuaternion(this.savedPlayer.quaternion, 'YXZ').y;
        const lookingUp = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.08, yaw, 0.1, 'YXZ'));
        this.knockdown = { startedAt: now, from: this.savedPlayer.position.clone(), fallen,
            standing: pushed, fromQuaternion: this.savedPlayer.quaternion.clone(), lookingUp };
        this.mode = 'retreat';
        this.target = this.groundTarget(pushed.clone().sub(this.root.position));
    }

    updateKnockdown(now) {
        if (!this.knockdown) return;
        const k = this.knockdown, elapsed = (now - k.startedAt) / 1000;
        const smooth = t => { t = THREE.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
        if (elapsed < this.fallSeconds) {
            const t = smooth(elapsed / this.fallSeconds);
            this.camera.position.lerpVectors(k.from, k.fallen, t);
            this.camera.quaternion.copy(k.fromQuaternion).slerp(k.lookingUp, t);
            this.status.textContent = 'Knocked down · Lost 20 health.';
        } else if (elapsed < this.fallSeconds + this.lookUpSeconds) {
            this.camera.position.copy(k.fallen);
            this.camera.quaternion.copy(k.lookingUp);
            this.status.textContent = 'On your back… looking up through the jungle canopy.';
        } else {
            const t = smooth((elapsed - this.fallSeconds - this.lookUpSeconds) / this.riseSeconds);
            this.camera.position.lerpVectors(k.fallen, k.standing, t);
            this.camera.quaternion.copy(k.lookingUp).slerp(k.fromQuaternion, t);
            this.status.textContent = 'Slowly getting back up…';
            if (t >= 1) {
                this.knockdown = null;
                this.savedPlayer = null;
                this.attackCooldownUntil = now + 12000;
                this.contactGraceUntil = now + 2500;
                this.nextTreeAt = now + 8000;
                this.status.textContent = 'Back on your feet. Give the tiger plenty of space.';
            }
        }
    }

    checkPlayerContact(previous, attempted, canAttack, now = performance.now()) {
        if(!canAttack||this.blocksPlayer||!this.root.visible||now<this.contactGraceUntil||this.bodyBox.isEmpty())return false;
        const from=previous.clone().sub(this.root.position),to=attempted.clone().sub(this.root.position);
        const box=this.bodyBox.clone().expandByVector(new THREE.Vector3(0.4,0.5,0.4));
        const direction=to.clone().sub(from),length=direction.length();
        let touching=box.containsPoint(from)||box.containsPoint(to);
        if(!touching&&length>0) {
            const hit=new THREE.Ray(from,direction.divideScalar(length)).intersectBox(box,new THREE.Vector3());
            touching=!!hit&&hit.distanceTo(from)<=length;
        }
        // Actual contact is distinct from proximity: it also triggers while walking,
        // and bypasses the longer "give the player room to escape" proximity cooldown.
        if(touching){this.pounce(now);return true;}
        return false;
    }

    update(active, canAttack, now = performance.now(), crouching=false) {
        const dt = Math.min(Math.max(0, (now - this.lastUpdate) / 1000), 0.1);
        this.lastUpdate = now;
        this.root.visible = active;
        if (!active) {
            this.bodyBox.makeEmpty();
            this.status.hidden = true;
            return;
        }
        const player = this.camera.position.clone().sub(this.root.position);
        const distance = Math.hypot(player.x - this.model.position.x, player.z - this.model.position.z);
        const inJungle = this.jungle.fogAmount(this.camera.position) > 0.1;
        if (canAttack && !this.blocksPlayer && now >= this.attackCooldownUntil &&
            distance < this.attackRadius && Math.abs(player.y - this.model.position.y) < 7) this.pounce(now);

        if (this.mode === 'leap' || this.mode === 'pounce') {
            const flight = this.flight, pouncing = this.mode === 'pounce';
            const t = THREE.MathUtils.clamp((now - flight.startedAt) / (flight.duration * 1000), 0, 1);
            this.model.position.lerpVectors(flight.from, flight.to, t);
            this.model.position.y += Math.sin(t * Math.PI) * (pouncing ? 0.9 : 1.8);
            if (t === 1) {
                if(pouncing&&crouching){
                    this.mode='retreat';this.savedPlayer=null;
                    this.contactGraceUntil=now+3000;
                    this.target=this.groundTarget(player);
                    this.market.city?.notice('Tiger dodged','The pounce passed over you.');
                } else if (pouncing) this.knockPlayerDown(now);
                else if (flight.perch) {
                    this.mode = 'perch'; this.currentPerch = flight.perch;
                    this.model.rotation.y = flight.perch.yaw;
                    this.perchUntil = now + 6500 + this.jungle.random() * 4000;
                } else {
                    this.mode = 'walk'; this.target = this.groundTarget();
                    this.nextTreeAt = now + 14000 + this.jungle.random() * 9000;
                }
            }
        } else if (this.mode === 'perch') {
            if (now >= this.perchUntil) {
                const nearby = this.perches.filter(p => p !== this.currentPerch && p.point.distanceTo(this.model.position) < 12);
                if (nearby.length && this.jungle.random() < 0.5) {
                    const perch = nearby[Math.floor(this.jungle.random() * nearby.length)];
                    this.leapTo(perch.point, now, perch);
                } else {
                    let ground = this.model.position.clone().setY(0.1);
                    if (!this.validGround(ground)) ground = this.groundTarget();
                    this.leapTo(ground, now);
                }
            }
        } else {
            if (now >= this.nextTreeAt && this.mode !== 'retreat' && this.perches.length) {
                const perch = this.perches.reduce((best, p) =>
                    p.point.distanceTo(this.model.position) < best.point.distanceTo(this.model.position) ? p : best);
                this.leapTo(perch.point, now, perch);
            } else {
                const delta = this.target.clone().sub(this.model.position).setY(0);
                if (delta.length() < 0.5) {
                    this.mode = 'walk'; this.target = this.groundTarget(distance < 7 ? player : null);
                } else {
                    const next = this.model.position.clone().addScaledVector(delta.normalize(), dt * (this.mode === 'retreat' ? this.retreatSpeed : this.walkSpeed));
                    // A pounce may land outside normal roaming margins. Allow steps that
                    // clear a nearby trunk or head back inward, rather than getting stuck.
                    const insideOrReturning = this.regionDistance(next) < 0.78 ||
                        this.regionDistance(next) < this.regionDistance(this.model.position);
                    const clearance = this.groundClearance(next);
                    const clearOrEscaping = clearance >= 1.05 ||
                        clearance > this.groundClearance(this.model.position);
                    if (insideOrReturning && clearOrEscaping) {
                        this.face(this.target, dt); this.model.position.copy(next);
                    } else this.target = this.groundTarget(distance < 7 ? player : null);
                }
            }
        }
        this.updateKnockdown(now);
        const airborne = this.mode === 'leap' || this.mode === 'pounce';
        const walking = this.mode === 'walk' || this.mode === 'retreat';
        for (const leg of this.legs) {
            leg.pivot.rotation.x = airborne ? -0.65 : walking ? Math.sin(now * 0.0085 + leg.phase) * 0.36 : 0;
            leg.shin.rotation.x = airborne ? 1.1 : walking ? Math.max(0, Math.sin(now * 0.0085 + leg.phase)) * 0.35 : 0;
        }
        this.body.position.y = 1.1 + (walking ? Math.sin(now * 0.012) * 0.025 : 0);
        this.tail.forEach((joint, i) => {
            joint.rotation.y = Math.sin(now * 0.0018 + i * 0.45) * 0.16;
            joint.rotation.x = i === 0 ? -0.3 : i > 4 ? 0.25 : 0.03;
        });
        this.head.rotation.y = Math.sin(now * 0.0005) * (this.mode === 'perch' ? 0.25 : 0.08);
        this.bodyBox.set(new THREE.Vector3(-0.6,0,-1.25),new THREE.Vector3(0.6,1.9,1.9));
        this.bodyBox.applyMatrix4(new THREE.Matrix4().compose(this.model.position,this.model.quaternion,new THREE.Vector3(1,1,1)));
        if (!this.blocksPlayer) {
            this.status.hidden = !canAttack || !inJungle || distance > 11;
            this.status.textContent = now < this.attackCooldownUntil ?
                'The tiger is moving away. Give it space.' : 'Wild tiger nearby — keep your distance!';
        } else this.status.hidden = false;
    }
}
