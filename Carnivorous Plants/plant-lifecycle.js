// One clock drives plant seasons, risk, nursery ageing and organ senescence.
class PlantLifecycle {
    constructor(garden,atmosphere,market) {
        this.garden=garden;this.atmosphere=atmosphere;this.market=market;
        garden.lifecycle=this;
        this.lastUpdate=performance.now();this.nextAppearanceAt=0;
    }

    carried(plant) {for(let p=plant.parent;p;p=p.parent)if(p.isCamera)return true;return false;}

    makeBaby(parent,now) {
        const g=this.garden,m=this.market,u=parent.userData,node=parent.parent?.userData.pottedPlant===parent?parent.parent:parent;
        const source=node.getWorldPosition(new THREE.Vector3()),species=parent.growthState.species;
        const family=u.reproductionId||(u.reproductionId='offset-parent-'+Date.now()+'-'+parent.id);
        // A finite wild habitat: offsets fill nearby gaps, not an exponential
        // population that eventually makes the rainforest unplayable.
        if(!u.owned&&(this.wildBabyCount>=64||g.livingPlants.filter(p=>p.userData.offsetParent===family&&!p.userData.owned&&!p.userData.dead&&g.isConnected(p)).length>=2))return false;
        const sourceSlot=node.userData.tableSlot||u.tableSlot;
        const local=source.clone().sub(m.root.position),inNursery=source.y< -8&&source.y> -40&&m.isNurseryPosition(local);
        let slot=null,point=null;
        if(u.owned&&(sourceSlot||inNursery)) {
            const tables=sourceSlot?[sourceSlot.table]:m.plantingTables.filter(t=>t.species===species);
            const slots=tables.flatMap(t=>t.slots).filter(s=>!s.occupant&&s.point.distanceTo(source)<12).sort((a,b)=>a.point.distanceToSquared(source)-b.point.distanceToSquared(source));
            slot=slots[0];if(slot)point=slot.point.clone();
            if(sourceSlot&&!point)return false;
        }
        if(!point) {
            const below=source.y< -8,ocean=window.activeNurseryGame?.ocean,inOcean=ocean&&source.y<ocean.topY;
            const floor=inOcean?ocean.bottomY+.04:below?m.root.position.y+.04:.04;
            // Never drop a new baby from a shelf, roof, tree or floating pot.
            if(source.y-floor>1.5)return false;
            const surfaceEdge=(m.city?.surface.boundary??49)-2;
            const boxes=below?m.colliders.concat(m.buildings.map(h=>h.doorBox)):g.colliders.concat(g.greenhouses.map(h=>h.doorBox));
            for(let i=0;i<24;i++) {
                const angle=i*2.39996+parent.id,radius=.85+Math.floor(i/8)*.45;
                const candidate=new THREE.Vector3(source.x+Math.cos(angle)*radius,floor,source.z+Math.sin(angle)*radius);
                const probe=below?candidate.clone().sub(m.root.position):candidate;
                if(inOcean?Math.hypot(candidate.x-ocean.center.x,candidate.z-ocean.center.z)>ocean.radius-2:
                    below?Math.hypot(probe.x,probe.z)>m.radius-2:Math.abs(candidate.x)>surfaceEdge||Math.abs(candidate.z)>surfaceEdge||Math.hypot(candidate.x+25,candidate.z)<9)continue;
                if(!inOcean&&boxes.some(b=>probe.x>b.min.x-.45&&probe.x<b.max.x+.45&&probe.z>b.min.z-.45&&probe.z<b.max.z+.45&&probe.y+.65>b.min.y&&probe.y<b.max.y))continue;
                if(g.livingPlants.some(p=>g.isConnected(p)&&!p.userData.inStorage&&p.getWorldPosition(new THREE.Vector3()).distanceTo(candidate)<.7))continue;
                point=candidate;break;
            }
        }
        if(!point)return false;
        const model=u.owned?m.makePlant(species,{seedling:true,now}):null;
        const baby=model?.userData.pottedPlant||g.createLivingPlant(species,{seedling:true,now}),object=model||baby;
        g.scene.add(object);object.position.copy(point);baby.growthState.hamataFatal=false;
        g.provenance.assign(baby,'clone');Object.assign(baby.userData,{owned:Boolean(u.owned),plantedByPlayer:Boolean(u.owned),naturalOffset:true,offsetParent:family,propagationLocked:false,propagationStage:'growing'});
        if(slot){slot.occupant=object;object.userData.tableSlot=slot;}
        if(u.owned) {
            m.placedPots.push(model);
            const items=m.city?.neighborhood?.menus.multiplayer?.items;
            if(items)items.track(items.plantEntry(baby,model),items.layerOf(model));
            m.notify('New baby plant!',m.catalog[species].name+' produced a tiny baby'+(slot?' in an empty growing slot.':' beside its parent.')+' G to move it. It grows to adulthood normally.');
        } else this.wildBabyCount++;
        u.babiesProduced=(u.babiesProduced||0)+1;return true;
    }

    reproduce(plant,dt,now) {
        const u=plant.userData,state=plant.growthState;
        if(u.lifeStage!=='adult'||u.dormant||u.onRetailShelf||u.propagationLocked||this.carried(plant))return;
        u.reproductionSeconds=(u.reproductionSeconds||0)+dt;
        if(u.reproductionSeconds>=600) {
            // Missed frames cannot spawn hundreds of babies at once.
            u.reproductionSeconds%=600;u.reproductionCycles=(u.reproductionCycles||0)+1;
            u.pendingNaturalBloom=Boolean(u.pendingNaturalBloom||state.species!=='fern'&&this.rollNaturalBloom());
            u.pendingNaturalBaby=true;state.babyRetryIn=0;
        }
        if(u.pendingNaturalBloom) {
            if(!plant.flower){this.garden.varieties.sproutFlower(plant,now);u.pendingNaturalBloom=false;}
            else if(now<plant.flower.blackAt&&!plant.flower.wilted)u.pendingNaturalBloom=false;
            // Do not destroy a harvestable black seed head. A queued bloom can
            // open once it is harvested or finishes wilting.
        }
        if(!u.pendingNaturalBaby)return;
        state.babyRetryIn=Math.max(0,(state.babyRetryIn||0)-dt);
        if(state.babyRetryIn>0)return;
        if(this.makeBaby(plant,now)||!u.owned)u.pendingNaturalBaby=false;
        else state.babyRetryIn=5;
    }

    rollNaturalBloom() {
        return Math.random()<.10;
    }

    tint(root,amount,dead=false) {
        root.traverse(object=>{
            if(!object.isMesh||!object.material?.color||object.name==='living-crown'||object.material.transparent)return;
            for(let p=object;p&&p!==root;p=p.parent)if(p.userData.pitcherDead)return;
            for(let p=object;p&&p!==root;p=p.parent)if(p===root.flower?.root)return;
            if(!object.userData.seasonTint) {
                if(amount===0)return;
                const original=object.material,copy=original.clone();
                object.userData.seasonTint={original,copy,color:original.color.clone()};object.material=copy;
            }
            const tint=object.userData.seasonTint;
            if(object.material!==tint.copy)return;
            tint.copy.color.copy(tint.color).lerp(new THREE.Color(dead?0x090909:0x12120f),amount);
        });
    }

    applyDormancyAppearance(plant) {
        const u=plant.userData,s=plant.growthState;if(!s||u.dead||u.inStorage)return;
        const dormant=Boolean(u.dormant)&&s.species!=='cephalotus';
        if(!dormant&&!s.dormancyMaterialsActive&&!s.baseFoliageShed)return;
        if(dormant)s.dormancyMaterialsActive=true;
        const initial=s.initialFoliage||[],buds=s.buds||[];
        const roots=[...initial,...buds.map(b=>b.root),...this.garden.retiringOrgans.filter(o=>o.root.parent===plant).map(o=>o.root)];
        if(dormant) {
            this.tint(plant,1);
            if(!u.crown) {
                const crown=this.garden.mesh(new THREE.SphereGeometry(.065,8,6),this.garden.materials.leaf.clone(),plant,0,.045,0);
                crown.scale.set(1,.5,1);crown.name='living-crown';u.crown=crown;
            }
        }
        const fade=dormant?THREE.MathUtils.clamp(((s.dormancySeconds||0)-5)/2,0,1):0;
        for(const root of roots)root.traverse(object=>{
            if(!object.isMesh||!object.material?.color)return;
            let effect=object.userData.dormancyFade;
            if(dormant&&!effect) {
                const original=object.material,material=object.userData.seasonTint?.copy===original?original:original.clone();
                effect=object.userData.dormancyFade={original,material,opacity:original.opacity,transparent:original.transparent,depthWrite:original.depthWrite,castShadow:object.castShadow};
                object.material=material;
            }
            if(!effect)return;
            if(dormant) {
                const material=effect.material,transparent=effect.transparent||fade>0;
                object.material=material;material.color.setHex(0x12120f);material.opacity=effect.opacity*(1-fade);
                if(material.transparent!==transparent){material.transparent=transparent;material.needsUpdate=true;}
                material.depthWrite=fade>0?false:effect.depthWrite;object.castShadow=fade>0?false:effect.castShadow;
            } else {
                const material=effect.material;
                material.opacity=effect.opacity;material.depthWrite=effect.depthWrite;
                if(material.transparent!==effect.transparent){material.transparent=effect.transparent;material.needsUpdate=true;}
                object.material=effect.original;object.castShadow=effect.castShadow;
                if(effect.material!==effect.original)effect.material.dispose();delete object.userData.dormancyFade;
            }
        });
        if(!dormant){this.tint(plant,0);s.dormancyMaterialsActive=false;}
        if(dormant&&fade===1) {
            // These leaves have died, rather than merely becoming transparent
            // until spring. Persist their identities, not material references.
            s.baseFoliageShed=true;s.dormancyShedThrough=Math.max(s.dormancyShedThrough??-1,s.next-1);
        }
        if(s.baseFoliageShed)for(const root of initial)root.visible=false;
        for(const bud of buds)if(bud.root.userData.leafSequence<=(s.dormancyShedThrough??-1))bud.root.visible=false;
        if(u.crown)u.crown.visible=dormant||Boolean(s.baseFoliageShed&&!buds.some(b=>b.root.userData.leafSequence>(s.dormancyShedThrough??-1)&&b.root.visible&&b.root.userData.growth>.4));
    }

    advanceDormancy(plant,dormant,dt,now) {
        const s=plant.growthState;
        if(dormant) {
            if(!s.dormancyVisualActive){s.dormancyVisualActive=true;s.dormancySeconds=0;}
            else s.dormancySeconds=(s.dormancySeconds||0)+dt;
        } else if(s.dormancyVisualActive) {
            s.dormancyVisualActive=false;s.dormancySeconds=0;
            if(s.baseFoliageShed) {
                const bud=this.garden.newGrowthBud(s,s.next++);bud.started=(now-s.startedAt)/1000;
                s.buds.push(bud);s.limit=s.next;s.lastGrowthAt=now;
                if(!this.garden.growingPlants.includes(s))this.garden.growingPlants.push(s);
            }
        }
        this.applyDormancyAppearance(plant);
    }

    update(now=performance.now()) {
        const previous=this.lastUpdate,dt=Math.max(0,(now-previous)/1000);this.lastUpdate=now;
        const clock=this.atmosphere.stateAt((now-this.atmosphere.startedAt)/1000);
        const appearance=now>=this.nextAppearanceAt;
        if(appearance)this.nextAppearanceAt=now+600;
        this.wildBabyCount=this.garden.livingPlants.filter(p=>p.userData.naturalOffset&&!p.userData.owned&&!p.userData.dead&&this.garden.isConnected(p)).length;
        for(const plant of [...this.garden.livingPlants]) {
            if(!this.garden.isConnected(plant)||plant.userData.inStorage)continue;
            const state=plant.growthState,species=state.species;
            this.garden.resetAdultScale(plant);
            const nep=['nepenthes','gaya','miranda','hamata'].includes(species);
            const inPropagation=plant.userData.propagationStage&&plant.userData.propagationStage!=='growing';
            const dormant=!inPropagation&&clock.coolSeason&&!nep&&species!=='drosera'&&species!=='cephalotus'&&!this.garden.exotics.isSpecies(species);
            state.growthRate=(species==='hamata'?.2:1)*(clock.coolSeason?(dormant?.1:species==='cephalotus'?1:.75):1)*(window.nurseryDifficulty?.growth||1);
            state.growthRate*=(plant.userData.seedVigor||1)*(plant.userData.pestInfested?.55:1);
            if(plant.userData.dormant!==dormant) {
                plant.userData.dormant=dormant;plant.userData.seasonChangedAt=now;
            }
            if(state.hamataFatal&&plant.userData.lifeStage!=='adult'&&(now-state.startedAt)/1000>=state.failureAge) {
                plant.userData.dead=true;plant.userData.lifeStage='dead';plant.userData.diedAt=plant.userData.diedAt||now;
                if(plant.flower){plant.flower.seedReady=false;plant.flower.root.visible=false;}
            }
            if(plant.userData.dead) {
                state.growthRate=0;
                if(appearance)this.tint(plant,1,true);
                continue;
            }
            if(plant.userData.bitingHamata)continue;
            this.advanceDormancy(plant,dormant,dt,now);
            if(appearance) {
                this.tint(plant,dormant?1:0);
            }
            let inNursery=false;
            const growthSeconds=(dt+this.garden.wateredMillis(state,previous,now)/10000)*state.growthRate;
            if(plant.userData.owned) {
                const position=plant.getWorldPosition(new THREE.Vector3()).sub(this.market.root.position);
                inNursery=position.y<10&&position.y>-.5&&this.market.isNurseryPosition(position);
                if(inNursery) {
                    plant.userData.nurserySeconds=(plant.userData.nurserySeconds||0)+dt;
                    plant.userData.nurseryGrowthSeconds=(plant.userData.nurseryGrowthSeconds||0)+growthSeconds;
                    if(plant.userData.lifeStage==='adult')plant.userData.adultNurserySeconds=(plant.userData.adultNurserySeconds||0)+dt;
                }
                // Adults continue replacing old leaves, without enlarging the
                // whole plant. Coin appreciation remains independent of size.
                const growthMinutes=(plant.userData.nurseryGrowthSeconds||0)/60;
                const newLeaves=Math.floor(growthMinutes);
                if(newLeaves>(state.nurseryLeaves||0)&&plant.userData.lifeStage==='adult') {
                    state.nurseryLeaves=newLeaves;
                    const age=(now-state.startedAt)/1000;
                    const bud=this.garden.newGrowthBud(state,state.next++);
                    bud.started=age;state.buds.push(bud);state.limit=state.next;
                    state.lastGrowthAt=now;
                    if(!this.garden.growingPlants.includes(state))this.garden.growingPlants.push(state);
                }
            }
            this.reproduce(plant,dt,now);
            // Adults replace foliage too; the forest must not run out of living
            // pitchers after its first generation ages. Nursery stock grows faster.
            state.naturalSeconds=(state.naturalSeconds||0)+(inNursery?0:growthSeconds);
            if(state.naturalSeconds>=90&&plant.userData.lifeStage==='adult') {
                state.naturalSeconds%=90;
                const bud=this.garden.newGrowthBud(state,state.next++);
                bud.started=(now-state.startedAt)/1000;state.buds.push(bud);state.limit=state.next;state.lastGrowthAt=now;
                if(!this.garden.growingPlants.includes(state))this.garden.growingPlants.push(state);
            }
            if(nep) {
                const lifetime=clock.cycleSeconds*2*1000;
                const traps=[...(state.initialPitchers||[]),...state.buds.filter(b=>b.mature&&b.pitcherBirthAt&&b.pitcher).map(b=>({root:b.pitcher,bornAt:b.pitcherBirthAt}))];
                for(const trap of traps)if(now-trap.bornAt>=lifetime) {
                    if(!trap.root.userData.pitcherDead) {
                        trap.root.userData.pitcherDead=true;trap.root.userData.driedAt=now;
                        this.tint(trap.root,1,true);trap.root.rotation.z+=.24;
                    }
                    if(trap.root.userData.driedAt===undefined)trap.root.userData.driedAt=now;
                    // A black, dry husk remains briefly, then drops away; leaves stay green.
                    if(now-trap.root.userData.driedAt>60000)trap.root.visible=false;
                }
            }
        }
    }
}

// Low-cost curved blades, spatially chunked; no collision or coin-spawn obstacles.
class GroundCover {
    constructor(scene,garden,market,jungle) {
        this.chunks=[];this.market=market;this.jungle=jungle;
        this.time={value:0};
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute([-.045,0,0,.045,0,0,-.025,.34,.045,.025,.34,.045,0,.68,.16],3));
        geometry.setIndex([0,1,2,1,3,2,2,3,4]);geometry.computeVertexNormals();
        const material=new THREE.MeshStandardMaterial({color:0x4c843b,side:THREE.DoubleSide,roughness:.95});
        material.onBeforeCompile=shader=>{
            shader.uniforms.grassTime=this.time;
            shader.vertexShader='uniform float grassTime;\n'+shader.vertexShader;
            shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
                '#include <begin_vertex>\n transformed.x += sin(grassTime*1.6 + instanceMatrix[3].x*.4 + instanceMatrix[3].z*.3)*position.y*position.y*.09;');
        };
        const pose=new THREE.Object3D(),color=new THREE.Color();
        const seed={value:9384};const random=()=>{seed.value=(Math.imul(seed.value,1664525)+1013904223)>>>0;return seed.value/4294967296;};
        for(const lower of [false,true]) {
            const extent=lower?150:48,chunkSize=lower?16:12;
            for(let x=-extent;x<extent;x+=chunkSize)for(let z=-extent;z<extent;z+=chunkSize) {
                const blades=[];
                for(let i=0;i<(lower?750:190);i++) {
                    const px=x+random()*chunkSize,pz=z+random()*chunkSize;
                    if(lower&&Math.hypot(px,pz)>market.radius-2)continue;
                    const forest=lower&&jungle.regionDistance(px,pz)<.97;
                    if(lower) {
                        if(market.buildings.some(b=>market.contains(b,{x:px,z:pz},-.3)))continue;
                        if(forest&&Math.abs(px-jungle.trailX(pz))<1.5)continue;
                        if(!forest&&(random()>.20||Math.abs(pz)<2.8||Math.abs(px)<2.8&&Math.abs(pz+18)<55||market.buildings.some(b=>Math.abs(px-b.x)<2&&pz>-13&&pz<5)))continue;
                    } else {
                        if(Math.abs(px)<2.3&&Math.abs(pz)<40.3||Math.abs(px)<30.3&&Math.abs(Math.abs(pz)-20)<1.8||Math.hypot(px+25,pz)<9.5||Math.hypot(px-15,pz-15)<5.8||
                            garden.greenhouses.some(b=>Math.abs(px-b.x)<b.width/2+.3&&Math.abs(pz-b.z)<b.depth/2+.3))continue;
                    }
                    blades.push({x:px,z:pz,forest});
                }
                if(!blades.length)continue;
                const mesh=new THREE.InstancedMesh(geometry,material,blades.length*3);
                mesh.name=lower?'lower-living-grass':'surface-living-grass';
                let n=0;
                for(const blade of blades)for(let j=0;j<3;j++) {
                    pose.position.set(blade.x+random()*.12,blade.forest?.09:.025,blade.z+random()*.12);
                    pose.rotation.set((random()-.5)*.18,random()*Math.PI*2,0);
                    const size=(blade.forest?.65:.28)+random()*(blade.forest?.65:.4);
                    const width=.6+random()*.8;
                    const paved=lower?market.nurseryWalkways.some(([x,z,w,d])=>
                        Math.abs(blade.x-x)<w/2+.08&&Math.abs(blade.z-z)<d/2+.08):blade.x>1.8&&Math.abs(blade.z)<2.4;
                    color.setHSL(.23+random()*.10,.35+random()*.22,.18+random()*.14);
                    if(paved)continue;
                    pose.scale.set(width,size,size);pose.updateMatrix();mesh.setMatrixAt(n,pose.matrix);
                    mesh.setColorAt(n++,color);
                }
                mesh.count=n;
                if(lower)mesh.position.copy(market.root.position);
                scene.add(mesh);mesh.frustumCulled=false;
                this.chunks.push({mesh,lower,center:new THREE.Vector3(x+chunkSize/2,0,z+chunkSize/2).add(lower?market.root.position:new THREE.Vector3())});
            }
        }
    }
    update(below,camera,now) {
        this.time.value=now/1000;
        const distance=below?(this.jungle.fogAmount(camera)>.1?32:65):75;
        for(const chunk of this.chunks)chunk.mesh.visible=chunk.lower===below&&Math.hypot(camera.x-chunk.center.x,camera.z-chunk.center.z)<distance;
    }
}
