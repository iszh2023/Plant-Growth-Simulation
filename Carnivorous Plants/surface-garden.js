// Surface vegetation and enclosed, interactive greenhouses for the island game.
class SurfaceGarden {
    constructor(scene) {
        this.scene = scene;
        this.greenhouses = [];
        this.colliders = [];
        this.fronds = [];
        this.growingPlants = [];
        this.livingPlants = [];
        this.feedingEffects = [];
        this.retiringOrgans = [];
        this.lastUpdate = performance.now();
        this.insideGreenhouse = null;
        this.playerRadius = 0.38;
        this.prompt = document.getElementById('greenhouse-prompt');
        this.materials = {
            frame: new THREE.MeshStandardMaterial({ color: 0x344c45, roughness: 0.45, metalness: 0.55 }),
            stone: new THREE.MeshStandardMaterial({ color: 0x737c70, roughness: 0.95 }),
            wood: new THREE.MeshStandardMaterial({ color: 0x775337, roughness: 0.9 }),
            soil: new THREE.MeshStandardMaterial({ color: 0x30251a, roughness: 1 }),
            leaf: new THREE.MeshStandardMaterial({ color: 0x477c2e, roughness: 0.6, side: THREE.DoubleSide }),
            vein: new THREE.MeshStandardMaterial({ color: 0x93aa50, roughness: 0.7 }),
            trap: new THREE.MeshStandardMaterial({ color: 0x9f3344, roughness: 0.65, side: THREE.DoubleSide }),
            tooth: new THREE.MeshStandardMaterial({ color: 0xc9d397, roughness: 0.7 }),
            rim: new THREE.MeshStandardMaterial({ color: 0x9e3942, roughness: 0.4 }),
            nectar: new THREE.MeshStandardMaterial({ color: 0x718c45, roughness: 0.14,
                metalness: 0.15, side: THREE.DoubleSide }),
            pot: new THREE.MeshStandardMaterial({ color: 0x99704f, roughness: 0.95 })
        };
        this.mistTexture = this.makeMistTexture();
        this.pitcherMaterial = new THREE.MeshStandardMaterial({
            map: this.makePitcherTexture(), roughness: 0.52, side: THREE.DoubleSide
        });
        this.varieties = new PlantVarieties(this);
        this.exotics = new NurseryExotics(this);
        this.botanical = new BotanicalModels(this);
        this.temperate = new TemperatePlants(this);
        this.provenance = new PlantProvenance(this);
        this.materials.leaf.map=this.botanical.leafTexture;
    }

    mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.castShadow = !material.transparent;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }

    beam(parent, from, to, radius = 0.055, material = this.materials.frame) {
        const direction = to.clone().sub(from);
        const mesh = this.mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 6), material, parent);
        mesh.position.copy(from).add(to).multiplyScalar(0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
        return mesh;
    }

    collider(x, y, z, width, height, depth) {
        const box = new THREE.Box3(
            new THREE.Vector3(x - width / 2, y - height / 2, z - depth / 2),
            new THREE.Vector3(x + width / 2, y + height / 2, z + depth / 2)
        );
        this.colliders.push(box);
        return box;
    }

    // Combine small botanical details into a few draw calls per plant/frond.
    batchMeshes(root) {
        root.updateMatrixWorld(true);
        const inverseRoot = root.matrixWorld.clone().invert();
        const batches = new Map();
        root.traverse(object => {
            if (!object.isMesh) return;
            for (let node = object; node !== root; node = node.parent) {
                if (!node.visible) return;
            }
            const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
            geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverseRoot, object.matrixWorld));
            if (!batches.has(object.material)) batches.set(object.material, []);
            batches.get(object.material).push(geometry);
        });
        root.clear();
        for (const [material, parts] of batches) {
            const count = parts.reduce((sum, part) => sum + part.attributes.position.count, 0);
            const geometry = new THREE.BufferGeometry();
            const attributes=[['position',3],['normal',3],['uv',2]];
            if(material.vertexColors)attributes.push(['color',3]);
            for (const [name, itemSize] of attributes) {
                const values = new Float32Array(count * itemSize);
                if(name==='color')values.fill(1);
                let offset = 0;
                for (const part of parts) {
                    if (part.attributes[name]) values.set(part.attributes[name].array, offset);
                    offset += part.attributes.position.count * itemSize;
                }
                geometry.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
            }
            this.mesh(geometry, material, root);
            parts.forEach(part => part.dispose());
        }
    }

    createGreenhouse(x, z, width, depth, name, rearOpening=0) {
        const group = new THREE.Group();
        group.name = name;
        group.position.set(x, 0, z);
        this.scene.add(group);
        const height = 4.6, rise = 2.3, doorWidth = 2.8, doorHeight = 3.4;
        const glass = new THREE.MeshStandardMaterial({
            color: 0x91beb7, transparent: true, opacity: 0.22,
            roughness: 0.12, metalness: 0.18, side: THREE.DoubleSide, depthWrite: false
        });
        glass.userData.breakableGlass=true;
        const greenhouse = {
            group, x, z, width, depth, height, rise, doorWidth, doorHeight,
            frontZ: z + depth / 2, open: false, angle: 0, targetAngle: 0,
            doorBox: new THREE.Box3(), mist: []
        };
        const panel = (cx, cy, cz, w, h, d) => {
            const pane=this.mesh(new THREE.BoxGeometry(w, h, d), glass, group, cx, cy, cz);
            pane.impactCollider=this.collider(x + cx, cy, z + cz, w, h, d);
        };
        // The main house has a rear doorway for the stairs as well as its front door.
        panel(-width / 2, height / 2, 0, 0.16, height, depth);
        panel(width / 2, height / 2, 0, 0.16, height, depth);
        const rearCenter=rearOpening?BackupGreenhouse.topX-x:0;
        if(rearOpening){
            for(const side of [-1,1]){
                const outer=side*width/2,inner=rearCenter+side*rearOpening/2,span=Math.abs(outer-inner);
                panel((outer+inner)/2,height/2,-depth/2,span,height,.16);
                this.beam(group,new THREE.Vector3(inner,0,-depth/2),new THREE.Vector3(inner,height,-depth/2),.10);
            }
            panel(rearCenter,height-.68,-depth/2,rearOpening,1.36,.16);
        } else panel(0,height/2,-depth/2,width,height,.16);
        const sideWidth = (width - doorWidth) / 2;
        for (const side of [-1, 1]) {
            panel(side * (doorWidth / 2 + sideWidth / 2), height / 2, depth / 2, sideWidth, height, 0.16);
        }
        panel(0, doorHeight + (height - doorHeight) / 2, depth / 2,
            doorWidth, height - doorHeight, 0.16);

        const floor = this.mesh(new THREE.BoxGeometry(width, 0.18, depth), this.materials.stone, group, 0, -0.09, 0);
        floor.name = 'greenhouse-floor';
        this.collider(x, -0.09, z, width, 0.18, depth);
        for (const side of [-1, 1]) {
            this.mesh(new THREE.BoxGeometry(0.2, 0.38, depth), this.materials.stone, group,
                side * width / 2, 0.19, 0);
        }
        for (const end of [-1, 1]) {
            for (let i = 0; i <= 6; i++) {
                const px = -width / 2 + i * width / 6;
                if (end === 1 && Math.abs(px) < doorWidth / 2) continue;
                if (end === -1 && Math.abs(px-rearCenter) < rearOpening/2) continue;
                this.beam(group, new THREE.Vector3(px, 0, end * depth / 2),
                    new THREE.Vector3(px, height + rise * (1 - Math.abs(px) / (width / 2)), end * depth / 2), 0.065);
            }
        }
        for (let i = 0; i <= 5; i++) {
            const pz = -depth / 2 + i * depth / 5;
            for (const side of [-1, 1]) {
                this.beam(group, new THREE.Vector3(side * width / 2, 0, pz),
                    new THREE.Vector3(side * width / 2, height, pz), 0.065);
                this.beam(group, new THREE.Vector3(side * width / 2, height, pz),
                    new THREE.Vector3(0, height + rise, pz), 0.065);
            }
        }
        for (const y of [0.4, 2.3, height]) {
            for (const side of [-1, 1]) {
                this.beam(group, new THREE.Vector3(side * width / 2, y, -depth / 2),
                    new THREE.Vector3(side * width / 2, y, depth / 2));
            }
            if(rearOpening&&y<3.24){
                for(const side of [-1,1])this.beam(group,
                    new THREE.Vector3(side*width/2,y,-depth/2),
                    new THREE.Vector3(rearCenter+side*rearOpening/2,y,-depth/2));
            } else this.beam(group, new THREE.Vector3(-width / 2, y, -depth / 2),
                new THREE.Vector3(width / 2, y, -depth / 2));
        }
        this.beam(group, new THREE.Vector3(0, height + rise, -depth / 2),
            new THREE.Vector3(0, height + rise, depth / 2), 0.085);

        // Two pitched glass roof panels and closed triangular gables.
        const slope = Math.atan2(rise, width / 2),roofPairs=[];
        const roofWidth = Math.hypot(width / 2, rise);
        for (const side of [-1, 1]) {
            const roof = this.mesh(new THREE.BoxGeometry(roofWidth, 0.1, depth + 0.2),
                glass, group, side * width / 4, height + rise / 2, 0);
            roof.rotation.z = -side * slope;
            roof.impactColliders=[];roofPairs.push(roof);
        }
        for (const end of [-1, 1]) {
            const shape = new THREE.Shape();
            shape.moveTo(-width / 2, 0);
            shape.lineTo(width / 2, 0);
            shape.lineTo(0, rise);
            shape.closePath();
            const gable=this.mesh(new THREE.ShapeGeometry(shape), glass, group, 0, height, end * depth / 2);
            gable.impactCollider=this.collider(x, height + rise / 2, z + end * depth / 2, width, rise, 0.16);
        }
        // Thin roof strips follow its slope and block jumping/flying through either panel.
        for (let i = 0; i < 32; i++) {
            const left = -width / 2 + i * width / 32;
            const right = left + width / 32;
            const low = height + rise * (1 - Math.max(Math.abs(left), Math.abs(right)) / (width / 2));
            const high = height + rise * (1 - Math.min(Math.abs(left), Math.abs(right)) / (width / 2));
            const collider=this.collider(x + (left + right) / 2, (low + high) / 2, z,
                width / 32 + 0.01, high - low + 0.14, depth + 0.2);
            roofPairs[i<16?0:1].impactColliders.push(collider);
        }

        const pivot = new THREE.Group();
        pivot.position.set(-doorWidth / 2, 0, depth / 2 + 0.02);
        group.add(pivot);
        const leaf = new THREE.Group();
        leaf.name = 'greenhouse-door';
        pivot.add(leaf);
        this.mesh(new THREE.BoxGeometry(doorWidth, doorHeight, 0.12), glass, leaf,
            doorWidth / 2, doorHeight / 2, 0);
        for (const dx of [0, doorWidth]) {
            this.mesh(new THREE.BoxGeometry(0.1, doorHeight, 0.16), this.materials.frame, leaf,
                dx, doorHeight / 2, 0);
        }
        for (const y of [0.08, 1.15, doorHeight]) {
            this.mesh(new THREE.BoxGeometry(doorWidth, 0.1, 0.16), this.materials.frame, leaf,
                doorWidth / 2, y, 0);
        }
        for (const side of [-1, 1]) {
            this.mesh(new THREE.SphereGeometry(0.09, 8, 6), this.materials.rim, leaf,
                doorWidth - 0.23, 1.5, side * 0.17);
        }
        for (const dx of [-doorWidth / 2 - 0.08, doorWidth / 2 + 0.08]) {
            this.mesh(new THREE.BoxGeometry(0.13, doorHeight, 0.2), this.materials.frame, group,
                dx, doorHeight / 2, depth / 2);
        }
        greenhouse.pivot = pivot;
        greenhouse.doorLeaf = leaf;
        this.greenhouses.push(greenhouse);
        group.userData.type = 'greenhouse';

        // Side benches leave a wide central aisle from the door to the back.
        for (const side of [-1, 1]) {
            const bx = side * (width / 2 - 1.5);
            this.mesh(new THREE.BoxGeometry(1.6, 0.14, depth * 0.6),
                this.materials.wood, group, bx, 0.92, -0.4);
            for (const dz of [-depth * 0.24, depth * 0.24]) {
                this.mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), this.materials.frame,
                    group, bx, 0.45, dz - 0.4);
                this.createPottedPlant(x + bx, 1, z + dz - 0.4,
                    side === -1 ? (dz < 0 ? 'dionaea' : this.greenhouses.length%2?'drosera':'pinguicula') :
                        (dz < 0 ? 'nepenthes' : ['gaya','miranda','hamata'][this.greenhouses.length%3]), 0.85);
            }
        }
        this.createPottedPlant(x+width/2-1.5,1,z-.4,'purpurea',.85);
        for (let i = 0; i < 24; i++) {
            const material = new THREE.SpriteMaterial({
                map: this.mistTexture, color: 0xb5bfbd, transparent: true,
                opacity: 0.18, depthWrite: false
            });
            const puff = new THREE.Sprite(material);
            puff.name = 'drifting-greenhouse-mist';
            puff.userData = { phase: i * 2.399, baseY: 0.8 + (i % 5) * 0.72 };
            puff.scale.set(4.5 + i % 3, 2.5 + i % 2, 1);
            greenhouse.mist.push(puff);
            group.add(puff);
        }
        group.updateMatrixWorld(true);
        greenhouse.doorBox.setFromObject(leaf);
        return greenhouse;
    }

    nearestDoor(position) {
        if (position.y < 0 || position.y > 4.5) return null;
        let nearest = null, distance = 3.2;
        for (const house of this.greenhouses) {
            const d = Math.hypot(position.x - house.x, position.z - house.frontZ);
            if (d < distance) { nearest = house; distance = d; }
        }
        return nearest;
    }

    interactDoor(position) {
        const house = this.nearestDoor(position);
        if (!house) return;
        const inSweep = position.x > house.x - house.doorWidth / 2 - this.playerRadius &&
            position.x < house.x + house.doorWidth / 2 + this.playerRadius &&
            position.z > house.frontZ - 0.55 &&
            Math.hypot(position.x - (house.x - house.doorWidth / 2), position.z - house.frontZ) <
                house.doorWidth + this.playerRadius;
        if (house.open && inSweep) {
            this.prompt.textContent = 'Step clear of the doorway before closing the door.';
            this.prompt.dataset.blockedUntil = String(performance.now() + 1400);
            return;
        }
        house.open = !house.open;
        // Open away from the person using the handle, rather than sweeping into them.
        house.targetAngle = house.open ? (position.z >= house.frontZ ? 1 : -1) * Math.PI / 2 : 0;
    }

    resolveMovement(previous, position, eyeHeight = 2) {
        const movement = position.clone().sub(previous);
        const resolved = WorldCollision.recover(previous, this.colliders, this.greenhouses, this.playerRadius, eyeHeight);
        const steps = Math.max(1, Math.ceil(movement.length() / 0.16));
        const step = movement.divideScalar(steps);
        const blocked = { x: false, y: false, z: false };
        const overlaps = point => WorldCollision.firstBlocker(point, this.colliders,
            this.greenhouses, this.playerRadius, eyeHeight) !== null;
        for (let i = 0; i < steps; i++) {
            for (const axis of ['x', 'z', 'y']) {
                if (step[axis] === 0) continue;
                const old = resolved[axis];
                resolved[axis] += step[axis];
                if (overlaps(resolved)) { resolved[axis] = old; blocked[axis] = true; }
            }
        }
        position.copy(resolved);
        return blocked;
    }

    update(position, eyeHeight = 2, onFoot = true) {
        const now = performance.now();
        const dt = Math.min((now - this.lastUpdate) / 1000, 0.1);
        this.lastUpdate = now;
        const time = now / 1000;
        if(now>=(this.nextPlantUpdateAt||0)){
            this.nextPlantUpdateAt=now+33;
            this.updatePlantGrowth(now);
        }
        this.provenance.update(now);
        if (onFoot && position.y > 0 && this.greenhouses.some(h =>
            WorldCollision.doorOverlaps(position, h, this.playerRadius, eyeHeight))) {
            position.copy(WorldCollision.recover(position, this.colliders, this.greenhouses, this.playerRadius, eyeHeight));
        }
        for (const house of this.greenhouses) {
            const difference = house.targetAngle - house.angle;
            const previousAngle = house.angle;
            house.angle += Math.sign(difference) * Math.min(Math.abs(difference), dt * 2.2);
            house.motionBlocked = Math.abs(difference)>0.001 &&
                WorldCollision.doorOverlaps(position, house, this.playerRadius, eyeHeight);
            if (house.motionBlocked) house.angle = previousAngle;
            house.pivot.rotation.y = house.angle;
            house.pivot.updateMatrixWorld(true);
            house.doorBox.setFromObject(house.doorLeaf);
            for (const puff of house.mist) {
                const phase = puff.userData.phase;
                puff.position.set(
                    Math.sin(time * 0.075 + phase) * (house.width / 2 - 3.4),
                    puff.userData.baseY + Math.sin(time * 0.22 + phase) * 0.28,
                    Math.cos(time * 0.09 + phase * 1.7) * (house.depth / 2 - 3.4)
                );
                puff.material.opacity = 0.19 + Math.sin(time * 0.35 + phase) * 0.05;
                puff.material.rotation = Math.sin(time * 0.07 + phase) * 0.4;
            }
        }
        for (const frond of this.fronds) {
            frond.rotation.z = Math.sin(time * 0.8 + frond.userData.phase) * 0.025;
        }
        const interior = this.greenhouses.find(house =>
            Math.abs(position.x - house.x) < house.width / 2 &&
            Math.abs(position.z - house.z) < house.depth / 2 &&
            position.y > 0 && position.y < house.height + house.rise
        );
        this.insideGreenhouse = interior || null;
        const nearest = onFoot ? this.nearestDoor(position) : null;
        this.prompt.hidden = !nearest;
        if (nearest && now > Number(this.prompt.dataset.blockedUntil || 0)) {
            this.prompt.textContent = nearest.motionBlocked ? 'Door paused — step clear of its swing.' :
                'Press E to ' + (nearest.open ? 'close' : 'open') + ' the greenhouse door';
        }
    }

    makeMistTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 128;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
        gradient.addColorStop(0, 'rgba(220,226,224,0.75)');
        gradient.addColorStop(0.45, 'rgba(192,203,198,0.34)');
        gradient.addColorStop(1, 'rgba(192,203,198,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(canvas);
    }

    makePitcherTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 128; canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createLinearGradient(0, 0, 0, 256);
        gradient.addColorStop(0, '#a54850');
        gradient.addColorStop(0.18, '#b5b95d');
        gradient.addColorStop(1, '#526f34');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 256);
        ctx.strokeStyle = 'rgba(105,38,49,0.38)'; ctx.lineWidth = 0.7;
        for (let i = 0; i < 22; i++) {
            ctx.beginPath();
            ctx.moveTo(i * 6, 0);
            ctx.bezierCurveTo(i * 6 - 5, 60, i * 6 + 6, 130, i * 6, 256);
            ctx.stroke();
        }
        ctx.fillStyle = 'rgba(128,37,54,0.45)';
        for (let i = 0; i < 170; i++) {
            ctx.beginPath();
            ctx.ellipse(Math.random() * 128, Math.random() * 150, 0.8 + Math.random(), 1.8, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        return new THREE.CanvasTexture(canvas);
    }

    leaf(length, width, arch, parent) {
        const vertices = [], indices = [],uv=[];
        for (let i = 0; i <= 20; i++) {
            const t = i / 20;
            const w = Math.pow(Math.sin(Math.PI * t), 0.8) * width;
            for (const side of [-1, 0, 1]) {
                vertices.push(side*w,Math.sin(Math.PI*t)*arch-Math.abs(side)*w*.14+
                    Math.abs(side)*Math.sin(t*19)*.006*Math.sin(Math.PI*t),t*length);
                uv.push((side+1)/2,t);
            }
        }
        for (let i = 0; i < 20; i++) {
            for (let j = 0; j < 2; j++) {
                const a = i * 3 + j;
                indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
            }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
        geometry.setIndex(indices); geometry.computeVertexNormals();
        return this.mesh(geometry, this.materials.leaf, parent);
    }

    flytrapSprig(i, lengthOverride = null) {
        const sprig = new THREE.Group();
        sprig.rotation.y = i * 2.39996;
        const length = lengthOverride === null ? 0.35 + (i % 3) * 0.12 : lengthOverride;
        this.leaf(length, 0.12, 0.13, sprig);
        const trap = new THREE.Group();
        trap.position.set(0, 0.1, length);
        trap.rotation.x = -0.25 - (i % 2) * 0.18;
        const lobes = [];
        for (const side of [-1, 1]) {
            const hinge = new THREE.Group();
            trap.add(hinge);
            const points = [0, 0, 0], indices = [];
            for (let k = 0; k <= 16; k++) {
                const a = -Math.PI / 2 + k / 16 * Math.PI;
                points.push(side * Math.cos(a) * 0.21, Math.cos(a) * 0.13, Math.sin(a) * 0.27);
                if (k > 0) indices.push(0, k, k + 1);
            }
            const lobe = new THREE.BufferGeometry();
            lobe.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
            lobe.setIndex(indices); lobe.computeVertexNormals();
            this.mesh(lobe, this.materials.leaf, hinge);
            const interior = this.mesh(lobe, this.materials.trap, hinge, 0, 0.007, 0);
            interior.scale.set(0.82, 0.98, 0.86);
            for (let k = 1; k < 10; k++) {
                const a = -Math.PI / 2 + k / 10 * Math.PI;
                const tooth = this.mesh(new THREE.ConeGeometry(0.012, 0.12, 3),
                    this.materials.tooth, hinge,
                    side * Math.cos(a) * 0.22, Math.cos(a) * 0.13 + 0.04, Math.sin(a) * 0.27);
                tooth.rotation.z = -side * 0.48;
            }
            this.batchMeshes(hinge);
            lobes.push({ hinge, side });
        }
        sprig.add(trap);
        sprig.growthParts = { trap, lobes };
        return sprig;
    }

    createFlytrap() {
        const plant = new THREE.Group();
        plant.name = 'venus-flytrap';
        for (let i = 0; i < 4; i++) {
            plant.add(this.flytrapSprig(i));
        }
        return plant;
    }

    pitcher(parent, x, y, z, scale = 1, tall = false, species = 'nepenthes', upper = false) {
        if(['gaya','miranda','purpurea'].includes(species))return this.botanical.pitcher(parent,x,y,z,scale,species,upper);
        const group = new THREE.Group();
        group.position.set(x, y, z); group.scale.setScalar(scale);
        const profile = (tall ?
            [[0.035, 0], [0.06, 0.25], [0.1, 0.65], [0.15, 1.1], [0.2, 1.4], [0.17, 1.4], [0.12, 1.15]] :
            upper?[[.025,0],[.065,.15],[.08,.40],[.10,.70],[.13,.99],[.11,.99],[.09,.85]]:
            [[0.04, 0], [0.14, 0.06], [0.21, 0.28], [0.19, 0.53], [0.12, 0.78], [0.15, 0.85], [0.12, 0.85], [0.1, 0.72]]
        ).map(([r, h]) => new THREE.Vector2(r, h));
        const style = this.varieties.styles[species];
        this.mesh(new THREE.LatheGeometry(profile, 32), style ? style.body : this.pitcherMaterial, group);
        const top = tall ? 1.4 : upper ? .99 : .85, radius = tall ? 0.19 : upper ? .125 : .14;
        const rim = this.mesh(new THREE.TorusGeometry(radius, 0.027, 6, 20),
            style ? style.rim : this.materials.rim, group, 0, top, 0);
        rim.rotation.x = Math.PI / 2;
        if (species === 'hamata') {
            for (let tooth = 0; tooth < 14; tooth++) {
                const angle = tooth / 14 * Math.PI * 2;
                const hook = this.mesh(this.varieties.hamataTooth, this.varieties.materials.black, group,
                    Math.cos(angle)*(radius+0.014),top+0.018,Math.sin(angle)*(radius+0.014));
                hook.name='protruding-hamata-peristome-tooth';
                hook.rotation.y = -angle;
            }
        }
        group.userData.pitcherVariety = species;
        const dark = this.mesh(new THREE.CircleGeometry(radius * 0.35, 18),
            new THREE.MeshBasicMaterial({ color: 0x252a19, side: THREE.DoubleSide }), group, 0, top * 0.1, 0);
        dark.rotation.x = -Math.PI / 2;
        const lid = this.leaf(radius * 2.1, radius * 0.95, 0.06, group);
        lid.position.set(0, top + 0.07, -radius * 1.1);
        lid.rotation.x = -0.5;
        // The liquid sits inside the pitcher; it rises as the young pitcher inflates.
        const liquid = this.mesh(new THREE.CircleGeometry(1, 18), this.materials.nectar,
            group, 0, top * 0.74, 0);
        liquid.rotation.x = -Math.PI / 2;
        liquid.scale.setScalar(radius * 0.65);
        const seal = this.mesh(new THREE.SphereGeometry(radius, 14, 8),
            this.materials.leaf, group, 0, top + 0.01, 0);
        seal.scale.set(1, 0.18, 1);
        seal.visible = false;
        group.growthParts = { lid, liquid, seal, top, radius, profile };
        parent.add(group);
        return group;
    }

    createPitcherPlant(tall = false, species = 'nepenthes') {
        if(['cephalotus','darlingtonia'].includes(species))return this.temperate.plant(species);
        if(['nepenthes','gaya','miranda','hamata'].includes(species))return this.botanical.nepenthes(species);
        if(species==='purpurea')return this.botanical.purpurea();
        const plant = new THREE.Group();
        plant.name = tall ? 'sarracenia-pitcher-plant' : 'nepenthes-pitcher-plant';
        if (tall) {
            for (let i = 0; i < 3; i++) {
                const angle = i / 4 * Math.PI * 2;
                const tube = this.pitcher(plant, Math.cos(angle) * 0.17, 0, Math.sin(angle) * 0.17,
                    0.7 + i * 0.1, true);
                tube.rotation.z = Math.cos(angle) * 0.1;
            }
        } else {
            const factor = this.varieties.size(species);
            this.beam(plant, new THREE.Vector3(), new THREE.Vector3(0.03, 1.1*factor, 0), 0.025, this.materials.leaf);
            for (let i = 0; i < 5; i++) {
                const leaf = this.leaf(0.64, 0.16, 0.1, plant);
                leaf.position.y = (0.2 + i * 0.17) * factor;
                leaf.rotation.y = i * 2.4; leaf.rotation.x = -0.15;
            }
            for (const side of [-1, 1]) {
                const tendril = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(0, 0.82*factor, 0), new THREE.Vector3(side * 0.35, 0.95*factor, 0.12),
                    new THREE.Vector3(side * 0.55, 0.82*factor, 0.1), new THREE.Vector3(side * 0.55, 0.66*factor, 0.1)
                ]);
                this.mesh(new THREE.TubeGeometry(tendril, 12, 0.012, 4), this.materials.vein, plant);
                this.pitcher(plant, side * 0.55, 0.02, 0.1, 0.75*factor, false, species);
            }
        }
        return plant;
    }

    createLivingPlant(species, options = {}) {
        const seedling = Boolean(options.seedling);
        const plant = seedling ? new THREE.Group() : this.exotics.isSpecies(species)?this.exotics.plant(species):species === 'dionaea' ? this.createFlytrap() : species === 'pinguicula' ?
            this.varieties.butterwort() : species === 'drosera' ? this.varieties.sundew() :
                this.createPitcherPlant(species === 'sarracenia', species);
        if(seedling)plant.name='seed-grown-'+species;
        // One mature trap retains its hinges so it can snap when fed, even after growth finishes.
        const feedingSprig = !seedling && species === 'dionaea' ? plant.children[2] : null;
        const feedingLeaf = !seedling && ['pinguicula','drosera'].includes(species) ?
            plant.children[species==='pinguicula'?5:plant.children.length-1] : null;
        if (feedingSprig) plant.remove(feedingSprig);
        if (feedingLeaf) plant.remove(feedingLeaf);
        if(plant.vineStem)plant.remove(plant.vineStem);
        // Keep traps separate from leaves: each pitcher has its own two-day lifespan.
        const initialPitchers=[];
        if(['nepenthes','gaya','miranda','hamata'].includes(species)) {
            plant.updateMatrixWorld(true);
            plant.traverse(object=>{if(object.growthParts?.profile)initialPitchers.push(object);});
            for(const pitcher of initialPitchers) {
                const matrix=new THREE.Matrix4().copy(plant.matrixWorld).invert().multiply(pitcher.matrixWorld);
                pitcher.parent.remove(pitcher);matrix.decompose(pitcher.position,pitcher.quaternion,pitcher.scale);
            }
        }
        this.batchMeshes(plant);
        for(const pitcher of initialPitchers){this.batchMeshes(pitcher);plant.add(pitcher);}
        if(plant.vineStem)plant.add(plant.vineStem);
        if (feedingSprig) {
            plant.add(feedingSprig);
            plant.feedingTrap = feedingSprig.growthParts;
        }
        if(feedingLeaf){plant.add(feedingLeaf);plant.feedingLeaf=feedingLeaf;}
        // Keep new organs out of the static mesh batch so their growth remains visible.
        const now = options.now === undefined ? performance.now() : options.now;
        const state = { plant, species, startedAt: seedling ? now : now -
            (8 + this.growingPlants.length % 15) * 1000, buds: [], next: 0,
            interval: seedling ? (180-28)/7 : ['dionaea','pinguicula','drosera'].includes(species) ? 28 : 38,
            duration: seedling ? 28 : ['dionaea','pinguicula','drosera'].includes(species) ? 48 : 85, limit: seedling ? 8 : 5,
            seedling, adultAfter: 180, growthBoundsVersion: 2, growthPoseVersion: 1,
            lastGrowthAt: now, boostStartedAt: 0, boostUntil: 0 };
        state.growthRate = (species === 'hamata' ? .2 : 1)*(window.nurseryDifficulty?.growth||1);
        state.hamataFatal = seedling && species === 'hamata' && Math.random() < (window.nurseryDifficulty?.hamataRisk??.25);
        state.failureAge = 50 + Math.random() * 105;
        if(!seedling)plant.userData.lifeStage='adult';
        if(seedling) {
            plant.userData.lifeStage='baby';plant.scale.setScalar(0.18);
            const cotyledons = new THREE.Group();
            for(const side of [-1,1]) {
                const leaf=this.leaf(0.18,0.055,0.035,cotyledons);leaf.rotation.y=side*1.25;
            }
            cotyledons.position.y=0.025;plant.add(cotyledons);state.cotyledons=cotyledons;
            if(!['dionaea','pinguicula','drosera','sarracenia','purpurea','cephalotus','darlingtonia'].includes(species)&&(!this.exotics.isSpecies(species)||species==='palm')) {
                const height=species==='miranda'?2.45:species==='gaya'?1.55:1.25*this.varieties.size(species);
                const stem=this.mesh(new THREE.CylinderGeometry(0.015,0.022,height,6),this.materials.leaf,plant);
                state.seedStem=stem;state.stemHeight=height;state.stemGeometryHeight=height;
            }
        }
        plant.userData.growthSpecies = species;
        plant.userData.plantLabel = this.varieties.labels[species];
        plant.growthState = state;
        state.initialPitchers=initialPitchers.map(root=>({root,bornAt:now}));
        // Pots live outside the plant; these are only its original leaf/stem
        // roots, which can be shed without making the pot itself disappear.
        state.initialFoliage=[...plant.children];
        this.livingPlants.push(plant);
        this.growingPlants.push(state);
        return plant;
    }

    isConnected(plant) {
        let ancestor = plant;
        while (ancestor.parent) ancestor = ancestor.parent;
        return ancestor === this.scene;
    }

    feedPlant(plant, now = performance.now(), reward = {}) {
        if (!this.isConnected(plant) || !plant.growthState || plant.userData.dead || plant.userData.inStorage || this.exotics.isSpecies(plant.userData.growthSpecies)) return false;
        const state = plant.growthState;
        const biting=plant.userData.bitingHamata;
        if(plant.stickyMeal)return false;
        if(reward.prey&&plant.sundewCurl)return false;
        if(reward.prey&&['pinguicula','drosera'].includes(state.species)&&!plant.feedingLeaf)return false;
        if (now < state.boostUntil) return false;
        if (plant.snapStartedAt !== undefined && now < plant.snapStartedAt + 7500) return false;
        if (!biting&&!this.growingPlants.includes(state)) {
            // Mature plants can put out another leaf when fed, rather than wasting the boost.
            state.limit = state.next + 1;
            state.startedAt = now - Math.max(state.next * state.interval,state.seedling?state.adultAfter:0) * 1000;
            this.growingPlants.push(state);
        }
        state.lastGrowthAt = now;
        state.boostStartedAt = now;
        state.boostUntil = now + (reward.boostSeconds || 3) * 1000;
        plant.userData.feedCount=(plant.userData.feedCount||0)+1;
        plant.userData.growthBoostUntil = state.boostUntil;
        if (plant.feedingTrap) plant.snapStartedAt = now;
        if(biting){
            if(reward.prey)this.biting.ate(plant,now);
        }else{
            const feeds=plant.userData.smallBugFeeds=(plant.userData.smallBugFeeds||[]).filter(time=>now-time<=300000);
            if(!reward.bloom)feeds.push(now);
            if(reward.bloom||feeds.length>=3) {
                plant.userData.bloomEarned=true;
                plant.userData.smallBugFeeds=[];
                if(plant.userData.lifeStage==='adult'&&!plant.userData.dormant&&!plant.flower) {
                    this.varieties.sproutFlower(plant,now);plant.userData.bloomEarned=false;
                }
            }
        }
        if(reward.prey&&['pinguicula','drosera'].includes(state.species))this.attachStickyPrey(plant,reward.prey,now);
        const glow = this.mesh(new THREE.TorusGeometry(0.48, 0.018, 5, 32),
            new THREE.MeshBasicMaterial({ color: 0xbeec69, transparent: true, opacity: 0.65,
                depthWrite: false }), plant, 0, 0.25, 0);
        glow.name = 'feeding-growth-boost';
        glow.rotation.x = Math.PI / 2;
        this.feedingEffects.push({ mesh: glow, startedAt: now, until: state.boostUntil });
        if(reward.prey){
            const city=window.activeNurseryGame?.city;
            city?.progressMission('feed',plant,now);
        }
        return true;
    }

    attachStickyPrey(plant,bug,now) {
        const leaf=plant.feedingLeaf,state=plant.growthState,sundew=state.species==='drosera';
        if(sundew&&!leaf.growthParts) {
            // Only the leaf holding prey needs articulated segments. Keep all idle
            // sundews batched, including their growing leaves, for the dense jungle.
            const articulated=this.varieties.sundewLeaf(0,leaf.userData.sundewLength);
            leaf.traverse(object=>{if(object.isMesh)object.geometry.dispose();});leaf.clear();
            for(const child of [...articulated.children])leaf.add(child);
            leaf.growthParts=articulated.growthParts;
        }
        const anchor=sundew?leaf.growthParts.preyAnchor:leaf;
        anchor.add(bug.model);
        bug.model.name='stuck-'+(sundew?'sundew':'butterwort')+'-prey';
        bug.model.position.copy(sundew?new THREE.Vector3():leaf.userData.feedingPoint);
        bug.model.rotation.set(0,0.25,0);bug.model.scale.setScalar(bug.big?0.46:0.34);
        // Grow an actual replacement leaf over the caught insect. Its normal growth
        // progress, including feeding boosts, determines when the prey is obscured.
        const cover=this.newGrowthBud(state,state.next++);
        cover.started=(now-state.startedAt)/1000;
        cover.root.rotation.y=leaf.rotation.y;
        cover.root.position.copy(leaf.position).add(new THREE.Vector3(0,(sundew?0.18:0.105)*leaf.scale.y,0));
        cover.baseNodeHeight=cover.root.position.y/(state.seedling?.06+.94*(plant.userData.seedGrowth||0):1);
        cover.targetSize=Math.min(1.2,Math.max(cover.targetSize,leaf.scale.x*1.2));
        cover.root.userData.adultLeafSize=cover.targetSize;state.lastLeafSize=cover.targetSize;
        state.buds.push(cover);state.limit=Math.max(state.limit,state.next);
        plant.stickyMeal={bug,leaf,cover,startedAt:now};
        if(sundew)plant.sundewCurl={leaf,startedAt:now,releasedAt:null};
    }

    updateStickyPrey(plant,now) {
        const meal=plant.stickyMeal;
        if(meal) {
            const covered=(meal.cover.root.userData.growth||0)>=0.9;
            if(covered) {
                if(meal.bug.model.parent)meal.bug.model.parent.remove(meal.bug.model);
                meal.bug.model.traverse(object=>{if(object.isMesh)object.geometry.dispose();});
                if(plant.sundewCurl)plant.sundewCurl.releasedAt=now;
                delete plant.stickyMeal;
            }
        }
        const curl=plant.sundewCurl;
        if(!curl)return;
        const closing=THREE.MathUtils.smoothstep(now,curl.startedAt,curl.startedAt+6500);
        const opening=curl.releasedAt===null?1:1-THREE.MathUtils.smoothstep(now,curl.releasedAt,curl.releasedAt+8000);
        for(const [i,joint] of curl.leaf.growthParts.curlJoints.entries())joint.rotation.x=-closing*opening*(0.22+i*0.045);
        if(opening===0) {
            this.batchMeshes(curl.leaf);delete curl.leaf.growthParts;delete plant.sundewCurl;
        }
    }

    newGrowthBud(state, index) {
        if(this.exotics.isSpecies(state.species))return this.exotics.bud(state,index);
        const organIndex=Math.min(index,8);
        const flytrap = state.species === 'dionaea';
        const tall = ['sarracenia','purpurea'].includes(state.species);
        const butterwort = state.species === 'pinguicula';
        const sundew = state.species === 'drosera';
        const factor = this.varieties.size(state.species);
        const anatomical=['nepenthes','gaya','miranda','hamata'].includes(state.species);
        const temperate=['cephalotus','darlingtonia'].includes(state.species);
        const root = temperate ? this.temperate.organ(state.species,organIndex) : anatomical ? this.botanical.nepenthesOrgan(state.species,state.seedling?organIndex:organIndex+5) : flytrap ? this.flytrapSprig(organIndex + 4,state.seedling?0.55:null) : butterwort ?
            this.varieties.butterwortLeaf(organIndex + 9,state.seedling?0.55:0.52) : sundew ?
                this.varieties.sundewLeaf(organIndex+7,0.7) : new THREE.Group();
        // Yaw must stay independent of the unfolding pitch. XYZ quaternion
        // round-trips can encode a >90° yaw as X=Z=180°; animating X afterwards
        // then flips that leaf underneath its pot.
        root.rotation.set(0,index*2.39996,0,'YXZ');
        if(sundew){this.batchMeshes(root);delete root.growthParts;}
        root.name = flytrap ? 'growing-flytrap-leaf' : butterwort ? 'growing-butterwort-leaf' :
            sundew ? 'growing-sundew-leaf' : 'growing-pitcher-leaf';
        let pitcher = anatomical?root.growthParts.pitcher:null;
        const organParts=anatomical?root.growthParts:null;
        if(organParts) {
            organParts.youngMaterial=this.botanical.youngLeaf.clone();
            organParts.youngMaterial.userData.plantGrowthTint=true;organParts.blade.material=organParts.youngMaterial;
        }
        if (!flytrap && !butterwort && !sundew && !anatomical && !temperate) {
            root.rotation.y = (index + 5) * 2.39996;
            root.position.y = tall ? 0 : (0.3 + organIndex * (state.seedling?0.1:0.12)) * factor;
            this.leaf(tall ? 0.4 : 0.68, tall ? 0.065 : 0.16, 0.12, root);
            if (!tall) {
                const tendril = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(0, 0.02*factor, 0.64), new THREE.Vector3(0, 0.16*factor, 0.78),
                    new THREE.Vector3(0, 0.32*factor, 0.8)
                ]);
                this.mesh(new THREE.TubeGeometry(tendril, 10, 0.012, 4), this.materials.vein, root);
            }
            pitcher = this.pitcher(root, 0, tall ? 0 : -0.32*factor, tall ? 0.22 : 0.8,
                tall ? 0.85 : 0.75*factor, tall, state.species);
        }
        state.plant.add(root);
        // Juvenile leaves increase in size; adults replace leaves at their normal
        // mature size rather than gaining another 0.1 forever.
        const targetSize=state.seedling&&index<8 ? 0.34+index*0.1 : Math.min(1.2,1.04+.16*(1-Math.exp(-index/8)));
        state.lastLeafSize=targetSize;
        root.userData.leafSequence=index;
        root.userData.adultLeafSize=targetSize;
        const bud={ root, pitcher, organParts,basePitcherY:pitcher?.position.y||0,baseNodeHeight:root.position.y, started: index * state.interval,
            basePitcherScale: anatomical?organParts.scale:tall ? 0.85 : 0.75*factor, targetSize, mature: false };
        if(anatomical&&this.vines)this.vines.prepareBud(state,bud,index);
        return bud;
    }

    resetAdultScale(plant) {
        const state=plant.growthState,u=plant.userData;
        const base=state.seedling ? .18+.82*Math.pow(THREE.MathUtils.clamp(u.seedGrowth??(u.lifeStage==='adult'?1:0),0,1),1.6) :
            (u.basePlantScale??plant.scale.x/(u.giantScale||1));
        if(!state.seedling)u.basePlantScale=base;
        u.giantScale=1;plant.scale.setScalar(base);
    }

    updatePlantGrowth(now) {
        const smooth = (value, from, to) => {
            const t = THREE.MathUtils.clamp((value - from) / (to - from), 0, 1);
            return t * t * (3 - 2 * t);
        };
        this.growingPlants = this.growingPlants.filter(state => {
            // Purchased/stowed and replaced stock should not leave animation records behind.
            if (!this.isConnected(state.plant)) return false;
            if (state.plant.userData.inStorage) return true;
            if(state.plant.userData.dead)return false;
            // Integrate only the overlap with the timed feeding boost (8x growth).
            const boostedMs = Math.max(0, Math.min(now, state.boostUntil) -
                Math.max(state.lastGrowthAt, state.boostStartedAt));
            const stage=state.plant.userData.propagationStage;
            const rate=stage&&stage!=='growing'?(stage==='cloning'?.6:stage==='acclimating'?.5:0):state.growthRate===undefined?1:state.growthRate;
            const elapsedMs=Math.max(0,now-state.lastGrowthAt);
            state.startedAt += elapsedMs*(1-rate)-boostedMs*7*rate;
            state.lastGrowthAt = now;
            const age = (now - state.startedAt) / 1000;
            if(state.seedling) {
                const progress=THREE.MathUtils.clamp(age/state.adultAfter,0,1);
                state.plant.scale.setScalar(0.18+0.82*Math.pow(progress,1.6));
                state.plant.userData.seedGrowth=progress;
                state.plant.userData.lifeStage=progress===1?'adult':'baby';
                if(state.seedStem) {
                    state.seedStem.scale.y=(0.06+0.94*progress)*state.stemHeight/state.stemGeometryHeight;
                    state.seedStem.position.y=state.stemGeometryHeight*state.seedStem.scale.y/2;
                }
                state.cotyledons.visible=!state.plant.userData.bitingHamata&&progress<0.45;
                if(progress===1&&!state.adultBloomed) {
                    state.adultBloomed=true;
                }
            }
            if(state.plant.userData.bitingHamata)return state.seedling&&age<state.adultAfter;
            while (state.next < state.limit && age >= state.next * state.interval) {
                state.buds.push(this.newGrowthBud(state, state.next++));
            }
            for (const bud of state.buds) {
                if(state.seedling)bud.root.position.y=bud.baseNodeHeight*(.06+.94*state.plant.userData.seedGrowth);
                if(bud.organParts&&this.vines)this.vines.positionBud(state,bud);
                if(bud.organParts&&state.plant.vineStem) {
                    const height=Math.max(state.plant.vineBaseHeight,bud.root.position.y+.08);
                    state.plant.vineStem.scale.y=Math.max(state.plant.vineStem.scale.y,height/state.plant.vineBaseHeight);
                    state.plant.vineStem.position.y=state.plant.vineBaseHeight*state.plant.vineStem.scale.y/2;
                }
                if(bud.organParts&&state.seedStem)state.stemHeight=Math.max(state.stemHeight,bud.baseNodeHeight+.08);
                if (bud.mature) continue;
                const progress = THREE.MathUtils.clamp((age - bud.started) / state.duration, 0, 1);
                const leaf = smooth(progress, 0, 0.65);
                if(bud.organParts) {
                    bud.root.scale.setScalar(bud.targetSize);
                    bud.organParts.leafPivot.scale.set(.06+leaf*.94,.2+leaf*.8,.04+leaf*.96);
                    bud.organParts.leafPivot.rotation.x=-(1-leaf)*.82;
                    const extension=smooth(progress,.26,.64),geometry=bud.organParts.tendril.geometry;
                    geometry.setDrawRange(0,Math.floor(geometry.index.count*extension/3)*3);
                    bud.organParts.tendril.visible=extension>.01;
                    bud.pitcher.visible=progress>.52;
                } else bud.root.scale.set((0.04 + leaf * 0.96)*bud.targetSize,
                    (0.08 + leaf * 0.92)*bud.targetSize,(0.04 + leaf * 0.96)*bud.targetSize);
                if(!bud.organParts)bud.root.rotation.x = -(1-leaf)*1.05;
                if(bud.root.temperateParts)bud.root.temperateParts.lid.rotation.x=-.75*smooth(progress,.8,1);
                if(state.seedling&&bud.pitcher)bud.pitcher.position.y=Math.max(bud.basePitcherY,
                    (.012-bud.root.position.y)/Math.max(.001,bud.root.scale.y));
                if (state.species === 'dionaea') {
                    const parts = bud.root.growthParts;
                    parts.trap.scale.setScalar(0.08 + smooth(progress, 0.25, 0.9) * 0.92);
                    for (const { hinge, side } of parts.lobes) {
                        hinge.rotation.z = side * (1 - smooth(progress, 0.65, 1)) * 1.05;
                    }
                } else if (bud.pitcher) {
                    const inflation = smooth(progress, bud.organParts?0.52:0.32, 0.91);
                    const filling = smooth(progress, 0.68, 0.96);
                    const opening = smooth(progress, 0.91, 1);
                    const pitcher = bud.pitcher;
                    const { lid, liquid, seal, top, radius, profile } = pitcher.growthParts;
                    const size = bud.basePitcherScale;
                    pitcher.scale.set(size * (0.12 + inflation * 0.88),
                        size * (0.2 + smooth(progress, 0.12, 0.75) * 0.8),
                        size * (0.12 + inflation * 0.88));
                    lid.rotation.x = -opening * (pitcher.growthParts.openAngle||1.15);
                    seal.visible = opening < 0.98;
                    seal.scale.set(1 - opening, 0.18, 1 - opening);
                    liquid.position.y = top * (0.12 + filling * 0.62);
                    if(pitcher.growthParts.bend)liquid.position.z=pitcher.growthParts.bend*Math.sin(liquid.position.y/top*Math.PI/2);
                    // Fit the fluid to the interior profile rather than poking through the skin.
                    let fluidRadius = radius * 0.6;
                    for (let i = 1; i < profile.length; i++) {
                        const a = profile[i - 1], b = profile[i];
                        if (liquid.position.y >= a.y && liquid.position.y <= b.y && b.y > a.y) {
                            fluidRadius = THREE.MathUtils.lerp(a.x, b.x,
                                (liquid.position.y - a.y) / (b.y - a.y)) * 0.82;
                            break;
                        }
                    }
                    liquid.scale.setScalar(fluidRadius);
                    bud.root.userData.fillLevel = filling;
                    bud.root.userData.lidOpen = opening;
                    if(bud.organParts) {
                        let visible=true;
                        for(let node=state.plant;node;node=node.parent)if(!node.visible){visible=false;break;}
                        this.botanical.developOrgan(bud.organParts,progress,now,visible,progress===1);
                    }
                }
                bud.root.userData.growth = progress;
                if (progress === 1) {
                    bud.mature = true;
                    if(['pinguicula','drosera'].includes(state.species)&&!state.plant.stickyMeal&&
                        (!state.plant.feedingLeaf||!state.plant.feedingLeaf.visible||(state.seedling&&!state.plant.sundewCurl))) {
                        const previous=state.plant.feedingLeaf;
                        if(previous){this.batchMeshes(previous);delete previous.growthParts;}
                        state.plant.feedingLeaf=bud.root;
                    } else if(state.species==='dionaea'&&(state.seedling||!state.plant.feedingSprig?.visible)) {
                        const previous=state.plant.feedingSprig;
                        if(previous) {
                            for(const {hinge} of previous.growthParts?.lobes||[])hinge.rotation.z=0;
                            this.batchMeshes(previous);delete previous.growthParts;
                        }
                        state.plant.feedingSprig=bud.root;state.plant.feedingTrap=bud.root.growthParts;
                    } else {
                        const retainPitcher=bud.pitcher&&['nepenthes','gaya','miranda','hamata'].includes(state.species);
                        if(retainPitcher)bud.pitcher.parent.remove(bud.pitcher);
                        this.batchMeshes(bud.root);delete bud.root.growthParts;
                        if(retainPitcher){this.batchMeshes(bud.pitcher);bud.root.add(bud.pitcher);bud.pitcherBirthAt=now;}
                    }
                }
            }
            // Repeated feeding can replace older growth without accumulating unlimited geometry.
            while (state.buds.length > (['nepenthes','gaya','miranda','hamata'].includes(state.species)?12:7)) {
                const index=state.buds.findIndex(bud=>bud.mature&&bud.root!==state.plant.feedingLeaf&&
                    bud!==state.plant.stickyMeal?.cover);
                if(index<0)break;
                const [old] = state.buds.splice(index,1);
                // Senescing organs brown and droop before they are shed; no abrupt pop.
                const materials=new Map();
                old.root.traverse(object=>{
                    if(!object.isMesh)return;
                    if(!materials.has(object.material))materials.set(object.material,object.material.clone());
                    object.material=materials.get(object.material);
                });
                this.retiringOrgans.push({root:old.root,startedAt:now,rotation:old.root.rotation.x,
                    colors:[...materials.values()].map(material=>({material,color:material.color.clone()}))});
            }
            const growing=state.next<state.limit||state.buds.some(bud=>!bud.mature);
            if(!growing&&!state.adultBloomed) {
                state.adultBloomed=true;
            }
            return growing;
        });
        this.retiringOrgans=this.retiringOrgans.filter(organ=>{
            for(let parent=organ.root;parent;parent=parent.parent)if(parent.userData.inStorage)return true;
            const t=THREE.MathUtils.clamp((now-organ.startedAt)/45000,0,1);
            organ.root.rotation.x=organ.rotation+t*.22;
            for(const {material,color} of organ.colors)material.color.lerpColors(color,new THREE.Color(0x74603f),t*.8);
            if(t<1&&this.isConnected(organ.root))return true;
            if(organ.root.parent)organ.root.parent.remove(organ.root);
            organ.root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});organ.colors.forEach(({material})=>material.dispose());return false;
        });
        this.livingPlants = this.livingPlants.filter(plant => this.isConnected(plant));
        for (const plant of this.livingPlants) {
            if(plant.userData.inStorage)continue;
            if(plant.userData.giantScale) {
                const base=plant.growthState.seedling?.18+.82*Math.pow(plant.userData.seedGrowth||0,1.6):
                    (plant.userData.basePlantScale||(plant.userData.basePlantScale=plant.scale.x));
                plant.scale.setScalar(base*plant.userData.giantScale);
            }
            this.lifecycle?.applyDormancyAppearance(plant);
            if(!plant.userData.bitingHamata&&plant.userData.bloomEarned&&plant.userData.lifeStage==='adult'&&!plant.userData.dead&&!plant.userData.dormant&&!plant.flower) {
                this.varieties.sproutFlower(plant,now);plant.userData.bloomEarned=false;
            }
            this.varieties.updateFlower(plant, now);
            this.updateStickyPrey(plant,now);
            if (plant.snapStartedAt === undefined) continue;
            const elapsed = (now - plant.snapStartedAt) / 1000;
            const closed = elapsed < 0.18 ? smooth(elapsed, 0, 0.18) :
                elapsed < 6 ? 1 : 1 - smooth(elapsed, 6, 7.5);
            for (const { hinge, side } of plant.feedingTrap.lobes) {
                hinge.rotation.z = side * closed * 1.05;
            }
            if (elapsed >= 7.5) delete plant.snapStartedAt;
        }
        this.feedingEffects = this.feedingEffects.filter(effect => {
            if (now >= effect.until || !this.isConnected(effect.mesh)) {
                if (effect.mesh.parent) effect.mesh.parent.remove(effect.mesh);
                effect.mesh.geometry.dispose();
                effect.mesh.material.dispose();
                return false;
            }
            const t = (now - effect.startedAt) / (effect.until - effect.startedAt);
            effect.mesh.scale.setScalar(1 + Math.sin(t * Math.PI * 6) * 0.12);
            effect.mesh.material.opacity = (1 - t) * 0.65;
            return true;
        });
    }

    createPottedPlant(x, y, z, species, scale = 1) {
        const model=new THREE.Group();model.name='potted-'+species;model.position.set(x,y,z);this.scene.add(model);
        const pot = this.mesh(new THREE.CylinderGeometry(0.4 * scale, 0.29 * scale, 0.46 * scale, 18),
            this.materials.pot.clone(), model, 0, 0.23 * scale, 0);
        pot.userData = { type: 'carnivorous_plant', species, originalColor: 0x99704f,
            interactable: true, canKnockOver: true };
        const lip = this.mesh(new THREE.TorusGeometry(0.39 * scale, 0.04 * scale, 6, 20),
            this.materials.pot, model, 0, 0.45 * scale, 0);
        lip.rotation.x = Math.PI / 2;
        const soil = this.mesh(new THREE.CircleGeometry(0.36 * scale, 18),
            this.materials.soil, model, 0, 0.44 * scale, 0);
        soil.rotation.x = -Math.PI / 2;
        const plant = this.createLivingPlant(species);
        plant.scale.setScalar(scale); plant.position.set(0,0.45 * scale,0);model.add(plant);
        model.userData.pottedPlant=plant;model.userData.species=species;
        (this.pottedPlants||(this.pottedPlants=[])).push(model);
        return model;
    }

    createPlantStation(x, z, size) {
        const plot = this.mesh(new THREE.CylinderGeometry(size, size, 0.2, 32),
            this.materials.soil, this.scene, x, 0.1, z);
        plot.name = 'surface-plant-bed';
        const edging = this.mesh(new THREE.TorusGeometry(size, 0.1, 6, 32),
            this.materials.stone, this.scene, x, 0.17, z);
        edging.rotation.x = Math.PI / 2;
        const count = Math.floor(size * 1.5);
        for (let i = 0; i < count; i++) {
            const angle = i / count * Math.PI * 2;
            this.createPottedPlant(x + Math.cos(angle) * size * 0.66, 0.2,
                z + Math.sin(angle) * size * 0.66, ['dionaea', 'gaya', 'miranda', 'hamata', 'pinguicula', 'drosera', 'purpurea', 'nepenthes'][i % 8],
                0.8 + (i % 2) * 0.15);
        }
    }

    createPalmTree(x, z, height = 7) {
        const tree = new THREE.Group();
        tree.name = 'natural-palm-tree'; tree.position.set(x, 0, z);
        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(), new THREE.Vector3(0.08, height * 0.35, -0.1),
            new THREE.Vector3(0.3, height * 0.7, -0.17), new THREE.Vector3(0.6, height, 0)
        ]);
        const bark = new THREE.MeshStandardMaterial({ color: 0x79654b, roughness: 1 });
        this.mesh(new THREE.TubeGeometry(curve, 24, 0.24, 10), bark, tree);
        for (let i = 1; i < 17; i++) {
            const point = curve.getPoint(i / 18);
            const band = this.mesh(new THREE.TorusGeometry(0.245, 0.021, 4, 10),
                this.materials.wood, tree, point.x, point.y, point.z);
            band.rotation.x = Math.PI / 2;
        }
        for (let f = 0; f < 9; f++) {
            const frond = new THREE.Group();
            frond.position.set(0.6, height, 0);
            frond.rotation.y = f / 9 * Math.PI * 2;
            frond.userData.phase = f + x;
            const spine = new THREE.CatmullRomCurve3([
                new THREE.Vector3(), new THREE.Vector3(0, 0.55, 1),
                new THREE.Vector3(0, 0.05, 2.2), new THREE.Vector3(0, -1.1, 3.3)
            ]);
            this.mesh(new THREE.TubeGeometry(spine, 16, 0.025, 4), this.materials.vein, frond);
            for (let i = 1; i < 12; i++) {
                const t = i / 12, point = spine.getPoint(t);
                for (const side of [-1, 1]) {
                    const leaflet = this.leaf(Math.sin(t * Math.PI) * 0.95 + 0.1, 0.055, 0.09, frond);
                    leaflet.position.copy(point); leaflet.rotation.y = side * 1.12;
                    leaflet.rotation.x = 0.35 + t * 0.4;
                }
            }
            this.batchMeshes(frond);
            this.fronds.push(frond); tree.add(frond);
        }
        this.scene.add(tree);
    }
}
