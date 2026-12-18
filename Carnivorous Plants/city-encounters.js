class CityEncounters {
    constructor(n){
        this.n=n;this.city=n.city;this.roadTime=0;this.driver=null;this.push=null;this.hit=null;
        this.civilianBumps=new Map();
        this.impacts=new CityImpact(n);
        this.bat=new THREE.Group();this.bat.name='Held bat';this.city.camera.add(this.bat);
        const {models}=n,m=models.materials;
        const wood=models.paint(0xb88755);
        const shape=new THREE.LatheGeometry([[0,-.42],[.034,-.42],[.039,-.37],[.041,-.12],[.075,.18],
            [.105,.52],[.101,.65],[.075,.70],[0,.72]].map(([x,y])=>new THREE.Vector2(x,y)),16);
        this.bat.add(new THREE.Mesh(shape,wood));
        const grip=new THREE.Mesh(new THREE.CylinderGeometry(.046,.046,.26,12),m.rubber);
        grip.position.y=-.27;this.bat.add(grip);
        const hand=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),models.paint(0xc78d68));
        hand.scale.set(.078,.10,.075);hand.position.set(.045,-.27,.025);this.bat.add(hand);
        this.equipped=false;this.bat.visible=false;
    }

    stow(){
        if(!this.equipped&&!this.swing)return false;
        this.equipped=false;this.swing=null;this.bat.visible=false;
        return true;
    }

    batKey(now=performance.now()){
        if(!this.equipped){
            if(!this.city.market.storage.handsFree()){
                this.city.notice('Bat','Free your hands before taking out the bat.');return;
            }
            this.equipped=true;this.city.notice('Bat','Q swings · Z puts it away.');return;
        }
        if(!this.swing)this.swing={at:now};
    }

    sidewalk(point){
        const road=this.n.streets.roadAt(point.clone().setY(.02));
        if(!road)return null;
        const axis=road.vertical?'x':'z';
        const preferred=Math.sign(point[axis]-road.center)||1;
        const {garden}=this.city.surface,boxes=garden.colliders;
        for(const sign of [preferred,-preferred])for(const offset of [0,1.9,-1.9,3.2,-3.2,5.5,-5.5,8,-8]){
            const target=road.sidewalk.clone();
            target[axis]=road.center+sign*4.15;target[road.vertical?'z':'x']+=offset;
            target.y=2+this.n.buildings.floorAt(target.clone().setY(2),2);
            if(!WorldCollision.firstBlocker(target,boxes,garden.greenhouses,.36,2))return target;
        }
        return null;
    }

    startPush(from,now){
        if(this.push||this.n.driving.driving)return;
        const camera=this.city.camera;
        const away=camera.position.clone().sub(from).setY(0);
        if(away.lengthSq()<.01)away.set(0,0,1);
        away.normalize();
        let target=this.sidewalk(camera.position);
        if(!target){
            const garden=this.city.surface.garden;
            target=camera.position.clone().addScaledVector(away,3);
            const start=camera.position.clone();
            if(this.n.playerLayer()==='lower')this.city.market.resolveMovement(start,target,2);
            else garden.resolveMovement(start,target,2);
        }
        this.n.stopMovement();
        this.push={at:now,start:camera.position.clone(),target,rotation:camera.quaternion.clone()};
        this.n.airport.adjustHealth(-10);
    }

    updatePush(now){
        const effect=this.push;
        if(!effect)return;
        const camera=this.city.camera,t=THREE.MathUtils.clamp((now-effect.at)/1000,0,1);
        camera.position.copy(effect.start).lerp(effect.target,THREE.MathUtils.smoothstep(t,0,1));
        camera.position.y+=Math.sin(t*Math.PI)*.65;
        camera.quaternion.copy(effect.rotation);
        camera.rotateZ(Math.PI*4*t);
        camera.rotateY(Math.sin(t*Math.PI*4)*.55);
        if(t>=1){camera.quaternion.copy(effect.rotation);this.push=null;}
    }

    roadside(){
        const p=this.city.camera.position;
        if(this.n.driving.driving||this.n.park.riding||this.n.airport.region(p)==='cabin'||p.y<.95||p.y>2.65)return null;
        return this.n.streets.roadAt(p.clone().setY(.02));
    }

    updateRoad(layer,dt,now){
        const road=layer==='surface'?this.roadside():null;
        const p=this.city.camera.position;
        if(!road){this.roadTime=0;this.roadAnchor=null;}
        else if(this.roadAnchor&&Math.hypot(p.x-this.roadAnchor.x,p.z-this.roadAnchor.z)<.64)this.roadTime+=dt;
        else {this.roadAnchor=p.clone();this.roadTime=dt;}
        if(!this.driver&&road&&this.roadTime>=5&&!this.push){
            const traffic=this.n.traffic.cars;
            const owner=traffic.find(car=>car.waitingForPedestrian&&!car.borrowed&&car.speed<.65);
            if(owner){
                const person=this.n.residents.makePerson(590+traffic.indexOf(owner));
                const p=owner.car.root.position;
                person.root.position.copy(p).setY(.12);
                person.root.position.x+=Math.cos(owner.car.root.rotation.y)*1.15;
                person.root.position.z-=Math.sin(owner.car.root.rotation.y)*1.15;
                this.driver={owner,person,door:person.root.position.clone(),polite:traffic.indexOf(owner)%2===0,asked:false,pushed:false};
                owner.outOfCar=true;
            }
        }
        const entry=this.driver;
        if(!entry)return road;
        const {owner,person,door}=entry,rig=this.city.residents;
        person.root.visible=layer==='surface';
        if(!road||entry.pushed){
            if(!person.root.visible||rig.walk(person,door,dt,now)){
                owner.outOfCar=false;person.root.parent?.remove(person.root);rig.allPeople.delete(person);this.driver=null;
            }
        } else {
            const target=p.clone().setY(.12),offset=person.root.position.clone().sub(target).setY(0).normalize();
            target.addScaledVector(offset,.86);
            rig.walk(person,target,dt,now);
            if(!entry.asked&&person.root.position.distanceToSquared(p.clone().setY(.12))<2.5){
                entry.asked=true;
                const line=entry.polite?'Could you please move onto the sidewalk?':'Move off the road!';
                this.n.streets.say(person,line,now);this.city.notice('Driver',line,3000);
                if(!entry.polite){
                    entry.pushed=true;
                    person.arms[1].arm.rotation.x=-1.4;
                    this.startPush(person.root.position,now);
                }
            }
        }
        return road;
    }

    personTarget(forward,layer){
        if(layer==='ocean'||this.hit)return null;
        const camera=this.city.camera;
        let best=null;
        for(const person of this.city.residents.allPeople){
            if(!this.impacts.visible(person.root)||person.root.userData.staggered)continue;
            const feet=person.root.getWorldPosition(new THREE.Vector3());
            if(Math.abs(feet.y-camera.position.y)>2.9)continue;
            const mid=feet.add(new THREE.Vector3(0,1.10*person.root.scale.y,0));
            const delta=mid.clone().sub(camera.position),distance=delta.length();
            if(distance<2.65&&distance<(best?.distance??Infinity)&&delta.normalize().dot(forward)>.63&&
                this.impacts.clearLine(mid,layer))best={person,distance};
        }
        return best;
    }

    updateBat(layer,now){
        const camera=this.city.camera;
        if(this.equipped&&!this.city.market.storage.handsFree())this.stow();
        const active=this.equipped&&layer&&!this.n.driving.driving&&!this.n.park.riding;
        this.bat.visible=Boolean(active);
        if(!active){this.swing=null;return;}
        const swing=this.swing,t=swing?THREE.MathUtils.clamp((now-swing.at)/420,0,1):0;
        const arc=swing?Math.sin(t*Math.PI):0;
        this.bat.position.set(.59-arc*.64,-.57+arc*.32,-1.02-arc*.42);
        this.bat.rotation.set(.21-arc*.68,-.2-arc*.89,-.37+arc*1.64);
        if(!swing)return;
        if(!swing.checked&&t>=.25){
            swing.checked=true;
            const direction=camera.getWorldDirection(new THREE.Vector3());
            const person=this.personTarget(direction,layer),object=this.impacts.target(direction,layer);
            const multiplayer=this.n.menus.multiplayer?.play,remote=multiplayer?.pickCombat(direction,layer);
            if(remote&&remote.distance<=Math.min(person?.distance??Infinity,object?.distance??Infinity)+.07){
                multiplayer.sendCombat(remote);
            }else if(person&&person.distance<=(object?.distance??Infinity)+.15){
                this.hit={person:person.person,at:now,layer,rotation:person.person.body.rotation.x};
                person.person.root.userData.staggered=true;
                this.city.notice('Bat','Hey! Watch where you swing that.',3000);
            }else if(object&&!multiplayer?.shipImpact(object,direction,layer))this.impacts.strike(object,direction,layer);
        }
        if(t>=1)this.swing=null;
    }

    updateHit(layer,dt,now){
        const hit=this.hit;
        if(!hit)return;
        const {person}=hit,t=(now-hit.at)/1000;
        if(layer!==hit.layer||t>4.5){
            delete person.root.userData.staggered;person.body.rotation.x=hit.rotation;this.hit=null;return;
        }
        const fall=t<.38?Math.sin(t/.38*Math.PI/2):t<1.12?1:Math.max(0,1-(t-1.12)/.54);
        if(!person.root.parent){delete person.root.userData.staggered;this.hit=null;return;}
        person.body.rotation.x=-fall*1.47;
        person.head.rotation.x=fall*.21;
        if(t<1.66||hit.retaliated)return;
        const camera=this.city.camera,p=person.root.getWorldPosition(new THREE.Vector3());
        const destination=camera.position.clone().sub(p).setY(0);
        const d=destination.length();
        if(d>1.3){
            const goal=person.root.parent.worldToLocal(p.clone().addScaledVector(destination.normalize(),d-1.1));
            person.root.userData.retaliating=true;
            this.city.residents.walk(person,goal,dt,now);
            delete person.root.userData.retaliating;
        } else {
            hit.retaliated=true;person.arms[1].arm.rotation.x=-1.45;
            this.startPush(p,now);
        }
    }

    civiliansNearCar(travel) {
        const d=this.n.driving;
        const people=this.n.airport.region(d.position)==='meadow'?this.n.meadow.people():this.n.residents.civilians;
        const reach=d.car.long*d.car.root.scale.x+Math.abs(travel)+.55,nearby=[];
        const feet=new THREE.Vector3();
        for(const person of people){
            const {root}=person;
            if(root.userData.staggered||root.userData.adminPinned||!this.impacts.visible(root))continue;
            root.getWorldPosition(feet);
            if(feet.distanceToSquared(d.position)<=reach*reach)nearby.push({person,feet:feet.clone()});
        }
        return nearby;
    }

    bumpCivilians(nearby,point,heading,now) {
        const d=this.n.driving;
        for(const {person,feet} of nearby){
            const flags=person.root.userData;
            if(flags.staggered||now<(flags.carBumpCooldown??0)||Math.abs(feet.y-point.y)>.68)continue;
            const gap=d.distanceFromBody(feet,point,heading);
            if(gap>.32||gap+.0001>=d.distanceFromBody(feet))continue;
            flags.carReaction=flags.staggered=true;
            const sidewalk=this.sidewalk(feet)??this.sidewalk(point);
            const home=sidewalk?sidewalk.setY(Math.max(.15,sidewalk.y-2)):feet.clone();
            this.civilianBumps.set(person,{car:d.car,phase:'fall',at:now,home,rotation:person.body.rotation.x});
            person.root.rotation.y=Math.atan2(point.x-feet.x,point.z-feet.z);
        }
    }

    moveCivilian(person,target,speed,dt,now,parked=null) {
        const {root}=person,parent=root.parent,previous=root.getWorldPosition(new THREE.Vector3());
        const usualSpeed=person.speed;
        root.userData.retaliating=true;person.speed=speed;
        this.city.residents.walk(person,parent.worldToLocal(target.clone()),dt,now,parked);
        person.speed=usualSpeed;delete root.userData.retaliating;
        const next=root.getWorldPosition(new THREE.Vector3());
        const eyeHeight=1.55*root.scale.y;
        previous.y+=eyeHeight;next.y+=eyeHeight;
        this.city.surface.garden.resolveMovement(previous,next,eyeHeight);
        next.y-=eyeHeight;
        root.position.copy(parent.worldToLocal(next.clone()));
        return next;
    }

    updateCivilianBumps(layer,dt,now) {
        if(!this.civilianBumps.size)return;
        const d=this.n.driving;
        const finish=(person,reaction)=>{
            delete person.root.userData.carReaction;delete person.root.userData.staggered;
            person.root.userData.carBumpCooldown=now+1500;
            person.body.rotation.x=reaction.rotation;person.head.rotation.x=0;
            this.civilianBumps.delete(person);
        };
        for(const [person,reaction] of this.civilianBumps){
            const {root,body,head}=person;
            if(!root.parent||root.userData.adminPinned){finish(person,reaction);continue;}
            const elapsed=(now-reaction.at)/1000,feet=root.getWorldPosition(new THREE.Vector3());
            if(reaction.phase==='fall'){
                const fall=elapsed<.3?Math.sin(elapsed/.3*Math.PI/2):elapsed<.8?1:Math.max(0,1-(elapsed-.8)/.5);
                body.rotation.x=-fall*1.47;head.rotation.x=fall*.19;
                if(elapsed>=1.3)reaction.phase='chase';
                continue;
            }
            if(reaction.phase==='chase'){
                const sameCar=layer==='surface'&&d.layer==='surface'&&d.car===reaction.car&&
                    feet.distanceToSquared(d.position)<120*120&&Math.abs(feet.y-d.position.y)<.9;
                if(sameCar){
                    const gap=d.distanceFromBody(feet);
                    if(gap>.68){
                        const target=d.position.clone().sub(feet).setY(0).normalize().multiplyScalar(gap-.45).add(feet);
                        const speed=Math.max(person.speed,Math.abs(d.speed)*1.25);
                        const arrived=this.moveCivilian(person,target,speed,dt,now);
                        reaction.blockedFor=arrived.distanceToSquared(feet)>.000025?0:(reaction.blockedFor??0)+dt;
                        if(reaction.blockedFor<2.5)continue;
                    } else {
                        const curb=this.sidewalk(feet)??this.sidewalk(d.position);
                        if(curb)reaction.home=curb.setY(Math.max(.15,curb.y-2));
                        root.rotation.y=Math.atan2(d.position.x-feet.x,d.position.z-feet.z);
                        reaction.phase='hit';reaction.at=now;
                        d.damage=Math.min(100,d.damage+5);this.n.airport.adjustHealth(-1);
                        this.city.notice('Civilian retaliation','The civilian hit your car.',2400);
                        window.activeNurseryGame?.persistence?.queueSave();
                        continue;
                    }
                }
                reaction.phase='return';reaction.at=now;
            }
            if(reaction.phase==='hit'){
                const arc=Math.sin(Math.PI*Math.min(1,elapsed/.52));
                person.arms[1].arm.rotation.x=-.38-arc*1.45;
                person.arms[1].elbow.rotation.x=-.2-arc*.46;
                body.rotation.x=.15*arc;
                if(elapsed<.52)continue;
                reaction.phase='return';reaction.at=now;body.rotation.x=0;
            }
            const parked=layer==='surface'&&d.layer==='surface'?
                d.bounds(new THREE.Box3(),d.car,d.position,d.heading):null;
            const returned=this.moveCivilian(person,reaction.home,person.speed,dt,now,parked);
            if(Math.hypot(returned.x-reaction.home.x,returned.z-reaction.home.z)<.16||now-reaction.at>20000){
                finish(person,reaction);
            }
        }
    }
}
