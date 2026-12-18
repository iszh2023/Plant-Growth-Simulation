class CityImpact {
    constructor(n){
        this.n=n;
        this.city=n.city;
        this.surface=this.city.surface;
        this.scene=this.surface.root.parent;
        this.effects=new THREE.Group();this.effects.name='Bat impacts';this.scene.add(this.effects);
        this.airborne=[];
        this.raycaster=new THREE.Raycaster(undefined,undefined,0,3.6);
        this.ring=new THREE.RingGeometry(.86,1,36);
        this.shard=new THREE.TetrahedronGeometry(.12,0);
        this.glass=new THREE.MeshStandardMaterial({color:0xbce6ef,roughness:.2,transparent:true,opacity:.7,side:THREE.DoubleSide});
        this.furniture=new Set(['oak','cedar','darkWood','linen','oliveFabric','blueFabric','porcelain','ceramic','clay']
            .map(name=>this.surface.materials[name]));
    }

    visible(node){
        for(let current=node;current;current=current.parent){
            if(!current.visible)return false;
            if(current.isScene)return true;
        }
        return false;
    }

    clearLine(point,layer,allowed=[],from=this.city.camera.position){
        const origin=from.clone(),direction=point.clone().sub(origin),distance=direction.length();
        if(distance<.025||layer==='ocean')return true;
        const lower=layer==='lower',market=this.city.market;
        if(lower)origin.sub(market.root.position);
        const ray=new THREE.Ray(origin,direction.divideScalar(distance)),hit=new THREE.Vector3();
        return !market.seedSystem.blockers(lower).some(box=>!box.isEmpty()&&!allowed.includes(box)&&
            ray.intersectBox(box,hit)&&origin.distanceTo(hit)<distance-.13);
    }

    target(direction,layer,origin=this.city.camera.position,shared=false){
        const camera=this.city.camera,ray=this.raycaster.ray;
        this.raycaster.set(origin,direction);
        let best=this.waterTarget(ray,layer,origin===camera.position);
        if(layer==='ocean')return best;
        const point=new THREE.Vector3();
        const nearer=distance=>distance>=.035&&distance<(best?.distance??this.raycaster.far);
        const choose=(candidate,allowed)=>{
            if(this.clearLine(candidate.point,layer,allowed,origin))best=candidate;
        };
        if(layer==='surface')for(const {bounds,impactParts} of [...this.surface.chunks,...this.surface.impactBatches]){
            if(bounds.distanceToPoint(origin)>this.raycaster.far||!ray.intersectsBox(bounds))continue;
            for(const part of impactParts){
                if(part.removed||!ray.intersectBox(part.bounds,point))continue;
                const distance=origin.distanceTo(point);
                if(!nearer(distance))continue;
                const allowed=part.prop?part.prop.parts.map(item=>item.collider):[part.collider,part.blocker];
                choose({part,point:point.clone(),distance,glass:part.glass},allowed);
            }
        }
        const loose=this.looseObjects(layer);
        this.scene.updateMatrixWorld(true);
        this.scene.traverseVisible(mesh=>{
            if(!mesh.isMesh||mesh.isInstancedMesh)return;
            const traits=mesh.material?.userData;
            const glass=Boolean(traits?.breakableGlass);
            let object,vehicleBlocker;
            for(let node=mesh;node;node=node.parent){
                if(node===camera||node===this.effects||node.userData.remotePlayerId||node.userData.roomItemPreview||node.userData.batActor||node.userData.batFlying||
                    (shared&&loose.has(node))||!glass&&node.userData.batVehicle)return;
                object??=loose.get(node)??this.surface.impactObjects.get(node);
                if(node.userData.batVehicle)vehicleBlocker=node.impactBlocker;
            }
            if(object?.flying)return;
            if(!glass&&!object&&!traits?.batProp&&!this.furniture.has(mesh.material))return;
            const geometry=mesh.geometry;
            if(!geometry.boundingSphere)geometry.computeBoundingSphere();
            const sphere=geometry.boundingSphere.clone().applyMatrix4(mesh.matrixWorld);
            if(origin.distanceTo(sphere.center)>this.raycaster.far+sphere.radius||!ray.intersectsSphere(sphere))return;
            if(!glass&&!object&&sphere.radius>2.85)return;
            const hit=this.raycaster.intersectObject(mesh,false)[0];
            if(hit&&nearer(hit.distance))choose({mesh,object,point:hit.point,distance:hit.distance,glass},
                glass?[mesh.impactCollider,vehicleBlocker,...(mesh.impactColliders||[])]:object?.colliders??[mesh.impactCollider]);
        });
        return best;
    }

    looseObjects(layer){
        const objects=new Map(),market=this.city.market;
        for(const root of market.placedPots){
            if(root.userData.cityThrown||root.userData.batFlying)continue;
            objects.set(root,{label:'Potted plant',root,colliders:[],keepParent:true,onThrow:()=>{
                const slot=root.userData.tableSlot;
                if(slot){slot.occupant=null;delete root.userData.tableSlot;}
                this.city.garden.vines?.detach(root.userData.pottedPlant);
                root.userData.cityThrown=true;
            },onLand:()=>{
                delete root.userData.cityThrown;
                if(layer==='surface')this.n.streets.planted(root.getWorldPosition(new THREE.Vector3()));
                window.activeNurseryGame?.persistence?.queueSave();
            }});
        }
        const airport=this.n.airport;
        if(layer==='surface'&&airport.suitcase==='dropped'&&!airport.suitcaseModel.userData.batFlying){
            const root=airport.suitcaseModel;
            objects.set(root,{label:'Suitcase',root,colliders:[],keepParent:true,onLand:offset=>{
                airport.suitcaseAt.add(offset);window.activeNurseryGame?.persistence?.queueSave();
            }});
        }
        for(const entry of this.n.drops.items){
            if(entry.layer!==layer||entry.model.userData.batFlying)continue;
            const root=entry.model;
            objects.set(root,{label:entry.label??(entry.kind==='balloon'?'Balloon':'Dropped item'),root,colliders:[],keepParent:true,
                onLand:offset=>{entry.point.add(offset);window.activeNurseryGame?.persistence?.queueSave();}});
        }
        return objects;
    }

    waterTarget(ray,layer,local){
        const origin=ray.origin,pointAt=distance=>ray.at(distance,new THREE.Vector3());
        const ocean=this.city.ocean;
        if(layer==='ocean'&&ocean.active)return {water:true,point:pointAt(1.65),distance:1.65,normal:ray.direction.clone().negate()};
        if(layer!=='surface')return null;
        const water=this.n.meadow.whiteglass.water;
        let closest=null;
        const check=(height,contains)=>{
            const distance=(height-origin.y)/ray.direction.y;
            if(!Number.isFinite(distance)||distance<.055||distance>this.raycaster.far||distance>=(closest?.distance??Infinity))return;
            const point=pointAt(distance);
            if(contains(point)&&this.clearLine(point,layer,[],origin))
                closest={water:true,point:point.add(new THREE.Vector3(0,.035,0)),distance,normal:new THREE.Vector3(0,1,0)};
        };
        for(const basin of water.basins)check(basin.waterY,point=>water.over(basin,point));
        const lake=this.city.atmosphere.lake;
        if(lake.visible){
            const radius=lake.geometry.parameters.radiusTop;
            check(lake.position.y+(lake.geometry.parameters.height??0)/2,point=>Math.hypot(point.x-lake.position.x,point.z-lake.position.z)<=radius);
        }
        if(local&&water.active&&!closest)return {water:true,point:pointAt(1.65),distance:1.65,normal:ray.direction.clone().negate()};
        return closest;
    }

    strike(hit,direction,layer,report=true){
        if(!hit)return;
        if(hit.water)this.ripple(hit,layer);
        else if(hit.glass)this.breakGlass(hit,direction,layer,report);
        else this.throwProp(hit,direction,layer);
    }

    ripple({point,normal},layer){
        const root=new THREE.Group();
        root.name='Water ripples';root.position.copy(point);
        root.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
        for(let i=0;i<3;i++){
            const material=new THREE.MeshBasicMaterial({color:0xa8edff,side:THREE.DoubleSide,transparent:true,opacity:0,depthWrite:false});
            const ring=new THREE.Mesh(this.ring,material);ring.position.z=i*.003;root.add(ring);
        }
        this.effects.add(root);this.airborne.push({kind:'ripple',root,layer,age:0});
    }

    removePart(part){
        part.mesh.setMatrixAt(part.index,new THREE.Matrix4().makeScale(0,0,0));
        part.mesh.instanceMatrix.needsUpdate=true;
        part.removed=true;
    }

    reportableGlass({part,mesh}) {
        const {buildings,driving,meadow}=this.n;
        const ownCar=(driving.borrowed?.car??driving.car).root;
        let property=part?.glassProperty,vehicle=null;
        for(let node=mesh;node;node=node.parent){
            property??=node.glassProperty;
            if(node.userData.batVehicle)vehicle=node;
        }
        if(property?.glassExempt||property===buildings.home)return false;
        if(vehicle)return vehicle!==ownCar;
        if(!part&&!property)return false;
        const site=property&&meadow.sites.find(candidate=>candidate===property||candidate.suite===property);
        return !site||!meadow.owned.has(site.id);
    }

    breakGlass({part,mesh,point},direction,layer,report=true){
        if(part?.removed||!part&&!mesh?.visible)return;
        if(part){this.removePart(part);part.collider?.makeEmpty();}
        else {
            mesh.visible=false;mesh.impactCollider?.makeEmpty();
            const driving=this.n.driving;
            for(let node=mesh;node;node=node.parent)if(node===driving.car.root){
                driving.models.setGlass(driving.car,true);break;
            }
            for(const collider of mesh.impactColliders||[])collider.makeEmpty();
        }
        this.glassBurst(point,direction,layer);
        if(report&&this.reportableGlass({part,mesh}))this.n.streets.reportGlassBreak();
    }

    glassBurst(point,direction,layer){
        const root=new THREE.Group();root.name='Broken glass';root.position.copy(point);this.effects.add(root);
        const shards=[];
        for(let i=0;i<13;i++){
            const shard=new THREE.Mesh(this.shard,this.glass),angle=i*2.4,spread=.3+(i%4)*.18;
            shard.position.set(Math.sin(angle)*.14,(i%3)*.042,Math.cos(angle)*.14);
            shard.scale.set(.40+(i%4)*.15,.65+(i%5)*.19,.16);
            root.add(shard);
            shards.push({shard,velocity:direction.clone().multiplyScalar(spread*2)
                .add(new THREE.Vector3(Math.sin(angle)*spread,1.1+(i%6)*.36,Math.cos(angle)*spread)),spin:2+i*.53});
        }
        this.airborne.push({kind:'glass',root,layer,age:0,shards});
        this.city.notice('Glass','The glass shattered.',1400);
    }

    throwProp({part,mesh,object},direction,layer){
        const root=new THREE.Group();root.name=object?.label??part?.prop?.label??'Tumbling object';
        const place=(visual,matrix)=>{matrix.decompose(visual.position,visual.quaternion,visual.scale);root.add(visual);};
        const colliders=[];
        const release=collider=>{
            if(collider&&!collider.isEmpty()){colliders.push({collider,original:collider.clone()});collider.makeEmpty();}
        };
        let visuals;
        if(part){
            for(const piece of part.prop?.parts??[part]){
                if(piece.removed)continue;
                const visual=new THREE.Mesh(piece.mesh.geometry,piece.mesh.material);
                place(visual,piece.matrix);
                this.removePart(piece);release(piece.collider);
            }
            visuals=[...root.children];
        }else if(object){
            object.flying=true;
            object.root.userData.batFlying=true;
            object.originalParent=object.root.parent;
            object.onThrow?.();
            this.effects.add(root);root.attach(object.root);
            object.colliders.forEach(release);
            visuals=[object.root];
        }else{
            const visual=new THREE.Mesh(mesh.geometry,mesh.material);
            place(visual,mesh.matrixWorld);
            mesh.visible=false;release(mesh.impactCollider);
            visuals=[visual];
        }
        root.updateMatrixWorld(true);
        const bounds=new THREE.Box3();
        root.traverse(child=>{
            if(!child.isMesh||child.isInstancedMesh||!child.visible)return;
            const geometry=child.geometry;
            if(!geometry.boundingBox)geometry.computeBoundingBox();
            bounds.union(geometry.boundingBox.clone().applyMatrix4(child.matrixWorld));
        });
        const center=bounds.getCenter(new THREE.Vector3());
        const bottom=center.y-bounds.min.y;
        root.position.copy(center);
        for(const visual of visuals)visual.position.sub(center);
        this.effects.add(root);
        const side=new THREE.Vector3(-direction.z,0,direction.x);
        const velocity=direction.clone().setY(0).multiplyScalar(3.2).addScaledVector(side,.67);
        velocity.y=4.1+Math.max(0,direction.y)*1.2;
        this.airborne.push({kind:'prop',root,layer,center,bottom,velocity,colliders,object,age:0});
        this.city.notice(root.name,'It spun away from the hit.',1500);
    }

    update(layer,dt){
        this.effects.visible=true;
        for(let i=this.airborne.length-1;i>=0;i--){
            const effect=this.airborne[i],{root}=effect;
            root.visible=effect.layer===layer;
            effect.age+=dt;
            if(effect.kind==='ripple'){
                for(const [index,ring] of root.children.entries()){
                    const phase=(effect.age-index*.115)/.65;
                    ring.visible=phase>=0&&phase<1;
                    ring.scale.setScalar(.10+Math.max(0,phase)*.96);
                    ring.material.opacity=.70*(1-THREE.MathUtils.clamp(phase,0,1));
                }
                if(effect.age<.89)continue;
                for(const ring of root.children)ring.material.dispose();
            }else if(effect.kind==='glass'){
                for(const {shard,velocity,spin} of effect.shards){
                    velocity.y-=dt*9.8;shard.position.addScaledVector(velocity,dt);
                    shard.rotateX(spin*dt);shard.rotateY((spin+2)*dt);
                }
                if(effect.age<.84)continue;
            }else{
                const {velocity,bottom,center}=effect;
                const oldY=root.position.y;
                velocity.y-=dt*11;root.position.addScaledVector(velocity,dt);
                root.rotateX(12*dt);root.rotateY(21*dt);root.rotateZ(16*dt);
                const supportProbe=root.position.clone().setY(oldY-bottom+2.06);
                const floor=effect.layer==='lower'?this.city.market.root.position.y:
                    this.n.buildings.floorAt(supportProbe,2);
                if(velocity.y>=0||root.position.y-bottom>floor)continue;
                root.position.y=floor+bottom;root.rotation.set(0,0,0);root.updateMatrixWorld(true);
                const offset=root.position.clone().sub(center);
                for(const {collider,original} of effect.colliders)collider.copy(original).translate(offset);
                const {object}=effect;
                const parent=effect.layer==='lower'?this.city.market.root:this.surface.root;
                if(object){
                    (object.keepParent?object.originalParent:parent).attach(object.root);
                    delete object.root.userData.batFlying;
                    object.flying=false;object.onLand?.(offset);
                }else{
                    parent.attach(root);
                    this.surface.registerImpactObject(root,root.name,effect.colliders.map(({collider})=>collider));
                    this.airborne.splice(i,1);
                    continue;
                }
            }
            root.parent?.remove(root);this.airborne.splice(i,1);
        }
    }
}
