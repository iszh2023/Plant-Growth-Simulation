class CityWatering {
    constructor(city,display) {
        this.city=city;
        this.groups={surface:city.surface.root,lower:city.market.root,ocean:city.ocean.root};
        this.droplet=new THREE.SphereGeometry(1,6,5);
        this.water=new THREE.MeshBasicMaterial({color:0xa5e6fa,transparent:true,opacity:.83,depthWrite:false});
        this.sprays=[];
        this.replies=new Map();
        this.pose=new THREE.Object3D();
        this.readyAt=0;
        this.vision=document.createElement('div');
        this.vision.className='water-splash';
        this.vision.hidden=true;
        this.vision.setAttribute('aria-hidden','true');
        display.append(this.vision);
    }

    model(mode) {
        const c=this.city,model=new THREE.Group();
        if(mode==='gun'){
            model.name='Water gun';
            const reservoir=(material,y,z,radius,length)=>{
                c.part(model,material,new THREE.CylinderGeometry(radius,radius,length,12),0,y,z).rotation.x=Math.PI/2;
                for(const side of [-1,1])c.part(model,material,new THREE.SphereGeometry(radius,12,8),0,y,z+side*length/2);
            };
            reservoir('sprayer',.055,.025,.103,.30);
            c.box(model,'nozzle',0,-.085,.114,.11,.24,.105).rotation.x=-.31;
            c.part(model,'nozzle',new THREE.CylinderGeometry(.053,.069,.16,12),0,.042,-.226).rotation.x=Math.PI/2;
            reservoir('tank',.15,.069,.07,.17);
            c.box(model,'rubber',0,-.046,-.011,.035,.06,.055);
            model.userData.nozzle=new THREE.Vector3(0,.042,-.31);
        } else {
            model.name='Watering can';
            c.part(model,'sprayer',new THREE.CylinderGeometry(.166,.207,.31,18),0,0,0);
            c.part(model,'tank',new THREE.CylinderGeometry(.083,.086,.045,16),0,.151,0);
            c.part(model,'sprayer',new THREE.TorusGeometry(.127,.023,8,20),0,.042,.185).rotation.y=Math.PI/2;
            c.part(model,'sprayer',new THREE.CylinderGeometry(.032,.058,.38,12),0,.009,-.268).rotation.x=-1.08;
            c.part(model,'nozzle',new THREE.CylinderGeometry(.079,.049,.06,14),0,.097,-.445).rotation.x=-1.08;
            for(let i=0;i<6;i++){
                const angle=i*Math.PI/3;
                c.part(model,'rubber',new THREE.SphereGeometry(.010,6,4),Math.cos(angle)*.048,.128+Math.sin(angle)*.043,-.475+Math.sin(angle)*.023);
            }
            model.userData.nozzle=new THREE.Vector3(0,.095,-.49);
        }
        return model;
    }

    get tool() {
        const tool=this.city.heldTool;
        return tool?.kind==='watering'?tool:null;
    }

    switchMode() {
        const tool=this.tool;
        if(!tool)return;
        const mode=tool.mode==='can'?'gun':'can';
        const replacement=this.city.makeTool('watering',{mode});
        this.city.disposeTool(tool);
        this.city.carryTool(replacement);
        this.switchedAt=performance.now();
        this.city.notice(this.city.toolName(this.tool),mode==='can'?'Aim at a plant and press E.':'Aim and press E to spray.',2300);
        window.activeNurseryGame?.persistence?.queueSave();
    }

    buy() {
        const c=this.city,m=c.market;
        if(!m.storage.handsFree()){
            c.notice('Tool rack','Free your hands to pick up the watering can.');
            return;
        }
        if(!m.spend(5000)){
            c.notice('Tool rack','The watering tool costs 50 coins.');
            return;
        }
        c.carryTool(c.makeTool('watering'));
        c.notice('Watering can','Aim at a plant and press E to water it. Y switches to the water gun.');
        window.activeNurseryGame?.persistence?.queueSave();
    }

    findTarget(ray,layer,gun,range) {
        const {neighborhood,garden}=this.city;
        const impact=neighborhood.encounters.impacts;
        const center=new THREE.Vector3(),hit=new THREE.Vector3(),box=new THREE.Box3();
        let best=null,distance=range;
        const choose=target=>{
            if(!ray.intersectBox(box,hit))return;
            const reach=ray.origin.distanceTo(hit);
            if(reach>=distance||!impact.clearLine(hit,layer))return;
            distance=reach;best={...target,point:hit.clone()};
        };
        for(const plant of garden.livingPlants) {
            if(plant.userData.dead||plant.userData.inStorage||plant.userData.onRetailShelf||!impact.visible(plant))continue;
            plant.getWorldPosition(center);
            if(center.distanceToSquared(ray.origin)>(range+2)**2)continue;
            const pot=plant.parent?.userData.pottedPlant===plant?plant.parent:plant;
            box.setFromObject(pot).expandByScalar(.12);
            box.expandByPoint(center.clone().add(new THREE.Vector3(-.18,-.1,-.18)));
            box.expandByPoint(center.clone().add(new THREE.Vector3(.18,.23,.18)));
            choose({plant});
        }
        if(!gun)return best;
        const personBox=root=>{
            root.getWorldPosition(center);
            box.min.copy(center).add(new THREE.Vector3(-.32,0,-.32));
            box.max.copy(center).add(new THREE.Vector3(.32,1.78*root.scale.y,.32));
        };
        const mp=neighborhood.menus.multiplayer;
        for(const person of this.city.residents.allPeople){
            if(!impact.visible(person.root)||person.root.userData.staggered)continue;
            personBox(person.root);
            choose({person});
        }
        if(mp?.room&&!mp.play.controlsPlayer){
            for(const peer of mp.peers.values()){
                if(peer.state?.layer!==layer||peer.state.driving||!peer.avatar.root.visible)continue;
                personBox(peer.avatar.root);
                choose({peer});
            }
        }
        return best;
    }

    use(layer) {
        const tool=this.tool;
        if(!tool||!layer)return false;
        const now=performance.now();
        if(now<this.readyAt)return true;
        this.readyAt=now+650;
        const c=this.city,gun=tool.mode==='gun',range=gun?11:3.8;
        const ray=new THREE.Ray(c.camera.position,c.camera.getWorldDirection(new THREE.Vector3()));
        const hit=this.findTarget(ray,layer,gun,range);
        const from=tool.model.localToWorld(tool.model.userData.nozzle.clone());
        this.spray(layer,from,hit?.point||ray.at(gun?range:2,new THREE.Vector3()),gun,now);
        if(hit?.plant){
            const state=hit.plant.growthState;
            state.waterBoost={from:state.waterBoost?.until>now?state.waterBoost.from:now,until:now+3000};
            c.notice(hit.plant.userData.plantLabel,'Watered · 1.1× growth for 3 seconds',2600);
        } else if(hit?.person){
            this.annoy(hit.person,layer,now);
        } else if(hit?.peer){
            const mp=c.neighborhood.menus.multiplayer,room=mp.room;
            const send=()=>{
                if(mp.room===room&&this.tool===tool)mp.socket.emit('room:splash',{target:hit.peer.id});
            };
            const settle=(this.switchedAt??0)+125-now;
            if(settle>0)setTimeout(send,settle);else send();
        }
        return true;
    }

    annoy(person,layer,now) {
        if(this.replies.has(person))return;
        const name=person.name||'Pedestrian';
        const line=['Hey! Watch where you aim that!','Oh, you’re getting splashed back.','Seriously? Two can play that game.'][Math.floor(Math.random()*3)];
        if(layer==='surface')this.city.neighborhood.streets.say(person,line,now);
        else this.city.notice(name,line,2600);
        this.replies.set(person,{layer,at:now+620});
    }

    spray(layer,from,to,gun,now=performance.now()) {
        const group=this.groups[layer];
        const mesh=new THREE.InstancedMesh(this.droplet,this.water,24);
        mesh.frustumCulled=false;
        group.add(mesh);
        this.sprays.push({mesh,from:group.worldToLocal(from.clone()),to:group.worldToLocal(to.clone()),started:now,gun});
    }

    splashVision() {
        clearTimeout(this.dryTimer);
        const drops=Array.from({length:17},()=>{
            const drop=document.createElement('i');
            const size=5+Math.random()*22;
            drop.style.cssText=`left:${5+Math.random()*90}%;top:${4+Math.random()*86}%;width:${size}px;height:${size*1.24}px`;
            return drop;
        });
        this.vision.replaceChildren(...drops);
        this.vision.hidden=false;
        this.dryTimer=setTimeout(()=>{this.vision.hidden=true;},5000);
    }

    receiveSplash({layer,attacker,target,from,at},self,viewLayer) {
        if(viewLayer!==layer)return;
        if(attacker!==self)this.spray(layer,new THREE.Vector3().fromArray(from),new THREE.Vector3().fromArray(at),true);
        if(target===self)this.splashVision();
    }

    update(layer,now) {
        const {neighborhood,camera}=this.city;
        const impact=neighborhood.encounters.impacts;
        for(const [person,reply] of this.replies){
            if(now<reply.at)continue;
            if(reply.tool){
                this.city.disposeTool(reply.tool);this.replies.delete(person);continue;
            }
            const from=person.root.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,1.22*person.root.scale.y,0));
            if(reply.layer!==layer||!impact.visible(person.root)||neighborhood.driving.driving||
                from.distanceTo(camera.position)>12||!impact.clearLine(camera.position,layer,[],from)){
                this.replies.delete(person);continue;
            }
            person.root.rotation.y=Math.atan2(camera.position.x-from.x,camera.position.z-from.z);
            const {arm,elbow}=person.arms[1];
            arm.rotation.x=-1.1;elbow.rotation.x=-.53;
            reply.tool=this.city.makeTool('watering',{mode:'gun'});
            elbow.add(reply.tool.model);reply.tool.model.position.set(0,-.22,.035);
            reply.tool.model.rotation.y=Math.PI;reply.tool.model.scale.setScalar(.62);
            reply.at=now+620;
            this.spray(layer,from,camera.position,true,now);
            this.splashVision();
        }
        const pose=this.pose;
        for(const spray of this.sprays) {
            const elapsed=(now-spray.started)/1000,travel=spray.gun?.23:.31;
            if(elapsed>travel+.23){
                spray.mesh.parent?.remove(spray.mesh);
                spray.mesh.dispose();
                continue;
            }
            for(let i=0;i<spray.mesh.count;i++){
                const t=(elapsed-i*.009)/travel,visible=t>=0&&t<=1;
                pose.position.copy(spray.from).lerp(spray.to,Math.max(0,Math.min(1,t)));
                pose.position.x+=Math.sin(i*12.99)*t*.13;
                pose.position.y+=(spray.gun?.13:.26)*Math.sin(Math.PI*t)+Math.cos(i*7.12)*t*.09;
                pose.position.z+=Math.cos(i*8.54)*t*.13;
                pose.scale.setScalar(visible?.023+(i%3)*.009:0);
                pose.updateMatrix();
                spray.mesh.setMatrixAt(i,pose.matrix);
            }
            spray.mesh.instanceMatrix.needsUpdate=true;
        }
        this.sprays=this.sprays.filter(spray=>spray.mesh.parent);
    }
}
