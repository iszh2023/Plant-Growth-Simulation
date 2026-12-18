class CityStreets {
    constructor(neighborhood) {
        this.n=neighborhood;
        this.city=neighborhood.city;
        this.market=this.city.market;
        this.root=new THREE.Group();
        this.city.surface.root.add(this.root);
        this.keys=new Set();
        this.lost=new Set();
        this.drops=new Map();
        this.exhibits=new Map();
        this.houseReaction=null;
        this.houseLight=new THREE.PointLight(0xffbc76,0,17,2);
        this.root.add(this.houseLight);
        this.neighborCars=new Map();
        this.route=null;
        this.nextDrop=performance.now()+11000;
        this.police=this.makePolice();
        this.speech=this.makeSpeech();
        this.arrows=[];
        const shape=new THREE.Shape();
        shape.moveTo(-.32,.23);shape.lineTo(0,-.25);shape.lineTo(.32,.23);
        shape.lineTo(.32,.02);shape.lineTo(0,-.49);shape.lineTo(-.32,.02);shape.closePath();
        const pointer=new THREE.ShapeGeometry(shape);
        const gold=new THREE.MeshBasicMaterial({color:0xffcf6f,side:THREE.DoubleSide});
        for(let i=0;i<7;i++){
            const arrow=new THREE.Mesh(pointer,gold);
            arrow.visible=false;this.root.add(arrow);this.arrows.push(arrow);
        }
        const panel=document.createElement('div');
        panel.className='home-shop-modal keyring-modal';panel.hidden=true;
        panel.innerHTML='<section class="home-shop-panel" role="dialog" aria-modal="true" aria-label="Keyring">'+
            '<button type="button" class="exploration-close" aria-label="Close keyring">×</button>'+
            '<h2>Keyring</h2><div class="keyring-contents"></div></section>';
        this.panel=panel;neighborhood.display.append(panel);
        panel.querySelector('button').onclick=()=>this.close(true);
        document.addEventListener('keydown',event=>{
            if(!window.activeNurseryGame||activeNurseryGame.paused||/^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName))return;
            if(event.code==='Escape'&&this.open){event.preventDefault();event.stopImmediatePropagation();this.close(false);}
            if(event.code!=='KeyK'||event.repeat||neighborhood.driving.driving||(!this.open&&neighborhood.menus.blocking))return;
            event.preventDefault();event.stopImmediatePropagation();
            if(this.open)this.close(true);
            else this.show();
        },true);
    }

    get open(){return !this.panel.hidden;}
    canEnter(door){return this.n.admin?.enabled||this.keys.has(door.id);}
    houseAt(point){
        return this.n.buildings.houses.find(house=>Math.abs(point.x-house.x)<house.w/2+1.35&&
            Math.abs(point.z-house.z)<house.d/2+1.35);
    }

    makeSpeech(){
        const canvas=document.createElement('canvas');canvas.width=512;canvas.height=100;
        const texture=new THREE.CanvasTexture(canvas);
        const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthWrite:false}));
        sprite.scale.set(4.6,.9,1);sprite.visible=false;this.root.add(sprite);
        return {canvas,texture,sprite,until:0,person:null};
    }

    say(person,text,now=performance.now()){
        if(!person)return;
        const {canvas,texture}=this.speech,ctx=canvas.getContext('2d');
        ctx.clearRect(0,0,512,100);ctx.fillStyle='#fff0ce';ctx.fillRect(4,4,504,72);
        ctx.beginPath();ctx.moveTo(236,72);ctx.lineTo(256,96);ctx.lineTo(282,72);ctx.fill();
        ctx.fillStyle='#352d27';ctx.font='bold 24px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(text,256,39,476);texture.needsUpdate=true;
        Object.assign(this.speech,{person,until:now+4100});
        person.root.userData.reactUntil=now+3500;
    }

    planted(point){
        const house=this.houseAt(point),bed=house?.bedPoint;
        if(bed&&Math.abs(point.y-bed.y)<.43&&Math.abs(point.x-bed.x)<1.12&&Math.abs(point.z-bed.z)<1.32){
            if(!this.exhibits.has(house.door.id))this.exhibits.set(house.door.id,this.city.day()+1);
        }
        const road=this.roadAt(point);
        if(road&&!this.incident){
            this.incident={point:point.clone(),road,elapsed:0,driver:null,blocks:driver=>this.roadBlocks(driver)};
            return;
        }
        const neighbors=[...this.n.residents.walkers,...this.n.residents.households];
        const nearest=neighbors.reduce((best,item)=>!best||item.person.root.position.distanceToSquared(point)<
            best.person.root.position.distanceToSquared(point)?item:best,null);
        if(nearest&&nearest.person.root.position.distanceToSquared(point)<260){
            const remarks=house?['Is that growing in my house?','My furniture isn’t a flowerpot!','I’m calling that the guest plant.']:
                ['That fern looks better dressed than I am.','Who put that there?','Please keep the sidewalk clear.','Finally, a little shade!'];
            this.say(nearest.person,remarks[Math.floor(Math.random()*remarks.length)]);
        }
    }

    roadAt(point){
        if(point.y>.34||point.y<-.1||Math.max(Math.abs(point.x),Math.abs(point.z))<49.8||this.n.park.inside(point))return null;
        const region=this.n.airport?.region(point)||'city';
        if(region==='meadow')return this.n.meadow.roadAt(point);
        if(region==='cabin')return null;
        const streets=[-122.5,-98,-74,-50,-25,0,25,50,74,98,122.5];
        const nearest=value=>streets.reduce((best,x)=>Math.abs(value-x)<Math.abs(value-best)?x:best,streets[0]);
        const x=nearest(point.x),z=nearest(point.z),vertical=Math.abs(point.x-x)<Math.abs(point.z-z);
        const center=vertical?x:z,difference=(vertical?point.x:point.z)-center;
        if(Math.abs(difference)>2.95)return null;
        const sidewalk=point.clone().setY(.165);
        if(vertical)sidewalk.x=center+(difference<0?-1:1)*4.0;
        else sidewalk.z=center+(difference<0?-1:1)*4.0;
        return {vertical,center,sidewalk};
    }

    roadBlocks(driver){
        const incident=this.incident;
        if(!incident||incident.cleared)return false;
        const p=driver.car.root.position,v=incident.point.clone().sub(p);
        const fx=Math.sin(driver.car.root.rotation.y),fz=Math.cos(driver.car.root.rotation.y);
        const front=v.x*fx+v.z*fz,side=v.x*fz-v.z*fx;
        if(front < -1||front>7.6||Math.abs(side)>2.4)return false;
        if(!incident.driver&&front<5.5)this.attachComplainant(incident,driver);
        return true;
    }

    attachComplainant(incident,driver){
        incident.driver=driver;incident.calledAt=incident.elapsed;
        incident.person=this.n.residents.makePerson(107);
        this.root.add(incident.person.root);incident.person.root.position.copy(driver.car.root.position).setY(.13);
        const phone=new THREE.Mesh(this.n.models.unit,this.n.models.materials.iron);
        phone.scale.set(.075,.14,.025);phone.position.set(.02,-.25,.075);
        incident.person.arms.find(arm=>arm.side===1).elbow.add(phone);incident.phone=phone;phone.visible=false;
        this.say(incident.person,'Who put a plant in the road?');
    }

    makePolice(){
        const patrol=this.makePatrolCar();
        const m=this.n.models,officer=this.n.residents.makePerson(114);
        this.root.add(officer.root);officer.root.visible=false;
        m.box(officer.head,m.paint(0x27394e),0,.105,.02,.21,.105,.201);
        m.box(officer.head,m.paint(0x182333),0,.078,.13,.207,.023,.125);
        return {...patrol,officer};
    }

    makePatrolCar(){
        const m=this.n.models,car=m.car('mustang',0x324760);
        this.root.add(car.root);car.root.visible=false;
        const white=m.paint(0xdfebeb);
        for(const side of [-1,1])m.box(car.shell,white,side*.95,.89,-.07,.08,.36,1.39);
        m.box(car.shell,m.materials.iron,0,1.648,-.1,1.21,.079,.26);
        const lights=[0xff202f,0x2c82ff].map((color,i)=>{
            const mat=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.75});
            return m.box(car.shell,mat,i?.37:-.37,1.72,-.10,.38,.113,.25);
        });
        const bounce=new THREE.PointLight(0xff3555,0,12,1.7);bounce.position.y=1.55;car.root.add(bounce);
        return {car,lights,bounce};
    }

    flashPatrol({lights,bounce},now) {
        const red=Math.floor(now/130)%2===0;
        lights[0].visible=red;lights[1].visible=!red;
        bounce.intensity=red?1.7:2.1;bounce.color.setHex(red?0xff3555:0x2c82ff);
    }

    reportGlassBreak() {
        this.pursuit??={panes:0};
        const panes=++this.pursuit.panes;
        this.city.notice('Police pursuit',panes+' '+(panes===1?'window':'windows')+' broken · '+this.market.money(panes*1000)+' fine if caught.');
        window.activeNurseryGame?.persistence?.queueSave();
    }

    patrolSpawn(target,region) {
        const paths=new Map(this.n.traffic.cars.map(driver=>[driver.path,driver.length]));
        const occupied=this.n.traffic.cars.filter(driver=>driver.car.root.visible).map(driver=>driver.car.root.position);
        let spawn=null,best=Infinity;
        for(const [path,length] of paths){
            if(this.n.airport.region(path.getPoint(0))!==region)continue;
            for(let along=0;along<length;along+=8){
                const point=path.getPoint(along/length),distance=point.distanceTo(target);
                const score=Math.abs(distance-22);
                if(distance<13||score>=best||occupied.some(car=>car.distanceToSquared(point)<25))continue;
                spawn=point;best=score;
            }
        }
        return spawn;
    }

    patrolObstruction(from,target,boxes) {
        const start=from.clone().setY(1),direction=target.clone().setY(1).sub(start),length=direction.length();
        if(length<.01)return null;
        const ray=new THREE.Ray(start,direction.divideScalar(length)),contact=new THREE.Vector3();
        const margin=new THREE.Vector3(.9,0,.9),bounds=new THREE.Box3();
        let nearest=length,obstacle=null;
        for(const box of boxes){
            bounds.min.copy(box.min).sub(margin);bounds.max.copy(box.max).add(margin);
            if(!ray.intersectBox(bounds,contact))continue;
            const distance=start.distanceTo(contact);
            if(distance<nearest){nearest=distance;obstacle=box;}
        }
        return obstacle;
    }

    updatePursuit(layer,dt,now) {
        const pursuit=this.pursuit,d=this.n.driving;
        if(!pursuit){
            if(this.pursuitPatrol&&now>=this.pursuitStoppedUntil)this.pursuitPatrol.car.root.visible=false;
            return;
        }
        const driving=d.driving&&d.layer==='surface';
        const target=driving?d.position:this.city.camera.position,region=this.n.airport.region(target);
        if(layer!=='surface'||region==='cabin'){
            if(this.pursuitPatrol)this.pursuitPatrol.car.root.visible=false;
            pursuit.previousTarget=null;
            return;
        }
        this.pursuitPatrol??=this.makePatrolCar();
        const patrol=this.pursuitPatrol,p=patrol.car.root.position;
        const destination=target.clone().setY(.04);
        const last=pursuit.previousTarget;
        pursuit.previousTarget=destination;
        const distance=last?last.distanceTo(destination):0;
        const playerSpeed=driving?Math.abs(d.speed):distance<8?distance/Math.max(dt,.001):0;
        if(!patrol.car.root.visible||pursuit.region!==region||distance>=8||p.distanceToSquared(destination)>140*140){
            const spawn=this.patrolSpawn(destination,region);
            if(!spawn){patrol.car.root.visible=false;return;}
            p.copy(spawn);patrol.car.root.visible=true;pursuit.region=region;
        }
        this.flashPatrol(patrol,now);
        const minX=Math.min(p.x,destination.x)-5,maxX=Math.max(p.x,destination.x)+5;
        const minZ=Math.min(p.z,destination.z)-5,maxZ=Math.max(p.z,destination.z)+5;
        const garden=this.city.surface.garden;
        const boxes=garden.colliders.filter(box=>box!==d.parkedBox&&!box.isEmpty()&&box.max.y>.28&&box.min.y<1.8&&
            box.max.x>=minX&&box.min.x<=maxX&&box.max.z>=minZ&&box.min.z<=maxZ);
        const obstacle=this.patrolObstruction(p,destination,boxes);
        const catchDistance=driving?d.car.long*d.car.root.scale.x+1.75:2.45;
        if(!obstacle&&target.y>-.45&&target.y<(driving?1:3.15)&&p.distanceToSquared(destination)<catchDistance**2){
            const fine=Math.min(this.market.balanceCents,pursuit.panes*1000);
            this.market.spend(fine,{fixed:true});
            this.pursuit=null;this.pursuitStoppedUntil=now+1700;
            patrol.bounce.intensity=0;
            for(const light of patrol.lights)light.visible=true;
            this.city.notice('Police',this.market.money(fine)+' fine for '+pursuit.panes+' '+(pursuit.panes===1?'broken window.':'broken windows.'));
            window.activeNurseryGame?.persistence?.save();
            return;
        }
        const turn=obstacle?this.city.residents.walkAroundCar(p,destination,obstacle.clone().expandByScalar(.65)).point:destination;
        const travel=turn.clone().sub(p).setY(0);
        const speed=Math.max(3.2,playerSpeed*1.25);
        travel.clampLength(0,speed*dt);
        const before=p.clone().setY(1.54),next=before.clone().add(travel);
        WorldCollision.resolveMovement(before,next,boxes,garden.greenhouses,.95,1.5);
        const dx=next.x-p.x,dz=next.z-p.z,moved=Math.hypot(dx,dz);
        if(moved>.002){
            patrol.car.root.rotation.y=Math.atan2(dx,dz);
            p.set(next.x,.04,next.z);
            this.n.models.roll(patrol.car,moved);
        }
    }

    roadPlants(point){
        const seeds=this.market.seedSystem;
        const near=spot=>Math.abs(spot.y-point.y)<.28&&Math.hypot(spot.x-point.x,spot.z-point.z)<1.32;
        return [
            ...seeds.sownSeeds.filter(seed=>seed.layer==='surface'&&near(seed.point)).map(seed=>({root:seed.marker,point:seed.point})),
            ...seeds.planted.filter(seed=>seed.layer==='surface'&&seed.plant.parent&&near(seed.plant.position)).map(seed=>({root:seed.plant})),
            ...this.market.placedPots.filter(pot=>pot.parent&&near(pot.position)).map(root=>({root}))
        ];
    }

    queueTraffic(incident,time,dt){
        if(!incident.queue){
            const heading=incident.driver.car.root.rotation.y,vertical=incident.road.vertical;
            const sign=Math.sign(vertical?Math.cos(heading):Math.sin(heading))||1;
            const forward=new THREE.Vector3(vertical?0:sign,0,vertical?sign:0),styles=['honda','supra','jeep','mustang','classic'];
            incident.queue=styles.map((style,i)=>{
                const car=this.n.models.car(style,[0x6d8887,0xa38661,0x43596a,0x803e43,0x819376][i]);
                const stop=incident.driver.car.root.position.clone().addScaledVector(forward,-(i+1)*5.65).setY(.045);
                car.root.rotation.y=Math.atan2(forward.x,forward.z);
                car.root.position.copy(stop).addScaledVector(forward,-13-i*2.15);
                this.root.add(car.root);
                return {car,stop,forward,delay:1.35+i*.50};
            });
        }
        for(const {car,stop,forward,delay} of incident.queue){
            if(time<delay){car.root.visible=false;continue;}
            car.root.visible=true;
            const p=car.root.position,current=p.clone().sub(stop).dot(forward);
            const distance=time>=16+delay?5.8*dt:Math.min(Math.max(0,-current),dt*5.2);
            if(distance<=0)continue;
            const next=p.clone().addScaledVector(forward,distance);
            const nearby=[...this.n.traffic.cars.filter(driver=>driver.active!==false).map(driver=>driver.car.root),
                ...incident.queue.filter(entry=>entry.car!==car&&entry.car.root.visible).map(entry=>entry.car.root),
                this.n.driving.car.root];
            if(time<19&&nearby.some(root=>root.position.distanceToSquared(next)<14.0&&root.position.distanceToSquared(next)<root.position.distanceToSquared(p)))continue;
            p.copy(next);this.n.models.roll(car,distance);
        }
    }

    updateIncident(dt,now){
        const incident=this.incident;
        if(!incident)return;
        const {point,road}=incident,{car,officer,bounce}=this.police,rig=this.city.residents;
        incident.elapsed+=dt;
        if(!incident.driver&&incident.elapsed>12){
            const p=point.clone();if(road.vertical)p.z-=5;else p.x-=5;
            const vehicle=this.n.models.car('honda',0xb39362);
            vehicle.root.position.copy(p);vehicle.root.rotation.y=road.vertical?0:Math.PI/2;
            this.root.add(vehicle.root);incident.fallback=vehicle;
            this.attachComplainant(incident,{car:vehicle});
        }
        if(!incident.driver)return;
        const time=incident.elapsed-incident.calledAt,caller=incident.person,parked=incident.driver.car.root.position;
        if(this.city.atmosphere.state?.daylight>.23||incident.queue||incident.thrown)this.queueTraffic(incident,time,dt);
        const curb=road.sidewalk.clone();curb.y=.14;
        const callerSpot=parked.clone().lerp(curb,.50).setY(.14);
        if(time<2.5)rig.walk(caller,callerSpot,dt,now);
        else if(time<13){
            rig.animate(caller,false,dt,now);
            if(time<6){
                incident.phone.visible=true;
                const arm=caller.arms.find(limb=>limb.side===1);arm.arm.rotation.x=-.74;arm.elbow.rotation.x=-1.65;
                if(!incident.callSpoken&&time>3.0){this.say(caller,'Hello, police? The road’s blocked.');incident.callSpoken=true;}
            } else incident.phone.visible=false;
        } else rig.walk(caller,parked,dt,now);
        if(time<5.25)return;
        const along=new THREE.Vector3(road.vertical?0:1,0,road.vertical?1:0);
        const stop=point.clone().addScaledVector(along,5).setY(.044);
        const origin=stop.clone().addScaledVector(along,42);
        car.root.visible=true;car.root.rotation.y=road.vertical?Math.PI:-Math.PI/2;
        this.flashPatrol(this.police,now);
        car.root.position.copy(time<9?origin.lerp(stop,THREE.MathUtils.clamp((time-5.25)/3.75,0,1)):
            time<16?stop:stop.clone().addScaledVector(along,-(time-16)*8));
        officer.root.visible=time>=9&&time<16;
        if(time>=9&&time<12.3){
            if(!incident.officerAppeared){officer.root.position.copy(stop).setY(.11);incident.officerAppeared=true;}
            rig.walk(officer,point,dt,now);
        }
        if(time>=12.3&&!incident.cleared){
            const plants=this.roadPlants(point);
            incident.cleared=true;incident.carried=plants;
            this.say(officer,'Let’s get these onto the sidewalk.');
        }
        if(time>=12.3&&time<14&&incident.carried){
            const progress=THREE.MathUtils.clamp((time-12.3)/1.7,0,1);
            officer.root.position.copy(point).lerp(curb,progress).setY(.13);
            rig.animate(officer,true,dt,now);
            const heading=curb.clone().sub(point);officer.root.rotation.y=Math.atan2(heading.x,heading.z);
            for(const {arm,elbow} of officer.arms){arm.rotation.x=-.55;elbow.rotation.x=-.84;}
            incident.carried.forEach((item,i)=>{
                const target=point.clone().lerp(curb,progress);
                target.addScaledVector(along,(i-(incident.carried.length-1)/2)*.32);
                target.y+=Math.sin(progress*Math.PI)*.72;item.root.position.copy(target);item.point?.copy(target);
            });
        } else if(time>=14&&time<16)rig.walk(officer,stop,dt,now);
        if(time>=25){
            car.root.visible=officer.root.visible=false;bounce.intensity=0;
            this.root.remove(caller.root);rig.allPeople.delete(caller);
            if(incident.fallback)this.root.remove(incident.fallback.root);
            for(const {car:queued} of incident.queue||[])this.root.remove(queued.root);
            this.incident=null;window.activeNurseryGame?.persistence?.save();
        }
    }

    makeNeighborCar(house){
        const id=house.door.id;
        if(this.neighborCars.has(id))return this.neighborCars.get(id);
        const vehicle=this.n.models.car('honda',0x8e6050);
        const at=(x,z)=>new THREE.Vector3(x,.15,z),side=house.w/2+1.75;
        const candidates=[at(house.x+side,house.z+house.d*.29),at(house.x-side,house.z+house.d*.29),
            at(house.x+3.1,house.lot.back+.43),at(house.x-3.1,house.lot.back-1.75)];
        const box=new THREE.Box3(),edge=this.city.surface.boundary-2.4;
        const point=candidates.find(spot=>{
            this.n.driving.bounds(box,vehicle,spot,Math.PI);
            return Math.max(Math.abs(spot.x),Math.abs(spot.z))<edge&&
                !this.city.surface.garden.colliders.some(solid=>solid.max.y>.28&&solid.intersectsBox(box));
        })||candidates.at(-1);
        vehicle.root.position.copy(point);vehicle.root.rotation.y=Math.PI;
        this.root.add(vehicle.root);
        const entry={vehicle,house,damage:0};this.neighborCars.set(id,entry);return entry;
    }

    makeDrop(house,type,position){
        const keyId=type==='house'?house.door.id:house.door.id+'-car';
        if(this.keys.has(keyId)||this.lost.has(keyId)||this.drops.has(keyId))return;
        const material=this.n.models.materials.stripe,root=new THREE.Group();
        const ring=new THREE.Mesh(new THREE.TorusGeometry(.095,.024,7,18),material);
        ring.rotation.x=Math.PI/2;root.add(ring);
        this.n.models.box(root,material,0,0,.19,.06,.036,.235);
        this.n.models.box(root,material,.046,0,.263,.083,.036,.062);
        root.position.copy(position).setY(.24);this.root.add(root);
        this.drops.set(keyId,{root,house,type});
    }

    label(id){
        const house=this.n.buildings.houses.find(site=>id===site.door.id||id===site.door.id+'-car');
        return house?house.name+(id.endsWith('-car')?' · car':''):'House key';
    }

    show(){
        this.n.menus.closeOtherPanels();this.n.menus.closeTravel(false);this.n.stopMovement();this.n.controls.unlock();
        const list=this.panel.querySelector('.keyring-contents');list.replaceChildren();
        if(!this.keys.size)list.textContent='No keys.';
        for(const id of this.keys){
            const row=document.createElement('div'),name=document.createElement('strong');
            const route=document.createElement('button'),lose=document.createElement('button');
            name.textContent=this.label(id);route.textContent='Show route';lose.textContent='Lose key';
            route.onclick=()=>{this.route=id;this.close(true);};
            lose.onclick=()=>{
                if(lose.dataset.confirm!=='yes'){lose.dataset.confirm='yes';lose.textContent='Lose permanently';return;}
                this.keys.delete(id);this.lost.add(id);if(this.route===id)this.route=null;this.show();
                window.activeNurseryGame?.persistence?.save();
            };
            row.append(name,route,lose);list.append(row);
        }
        this.panel.hidden=false;this.panel.querySelector('button').focus();
    }

    close(relock=false){
        if(!this.open)return;
        this.panel.hidden=true;document.activeElement?.blur();
        if(relock)this.n.controls.lock();
    }

    near(point,radius){
        const camera=this.city.camera,delta=point.clone().sub(camera.position);
        return delta.length()<radius&&delta.normalize().dot(camera.getWorldDirection(new THREE.Vector3()))>.46;
    }

    silentInteract(){
        const delivery=this.n.delivery;
        if(delivery.canBorrow()&&this.near(delivery.van.root.position.clone().add(new THREE.Vector3(0,1.05,0)),3.8)&&
            this.n.driving.borrow(delivery.van,delivery.borrowedDamage||0,damage=>delivery.returnVan(damage))){
            delivery.chase={returning:false,departure:0};return true;
        }
        for(const [id,drop] of this.drops){
            if(!this.near(drop.root.position,3.0))continue;
            this.keys.add(id);this.route=id;
            if(drop.type==='car')this.makeNeighborCar(drop.house);
            this.root.remove(drop.root);this.drops.delete(id);
            window.activeNurseryGame?.persistence?.save();return true;
        }
        for(const [id,entry] of this.neighborCars){
            if(this.keys.has(id+'-car')&&this.near(entry.vehicle.root.position.clone().add(new THREE.Vector3(0,.86,0)),3.25))
                return this.n.driving.borrow(entry.vehicle,entry.damage,damage=>{entry.damage=damage;});
        }
        return false;
    }

    updateRoute(now){
        const id=this.route,house=this.n.buildings.houses.find(site=>id===site.door.id||id===site.door.id+'-car');
        const goal=house?(id.endsWith('-car')?this.makeNeighborCar(house).vehicle.root.position:house.porch):null;
        const p=this.city.camera.position;
        for(const [i,arrow] of this.arrows.entries()){
            const distance=goal?Math.hypot(goal.x-p.x,goal.z-p.z):0,step=(i+1)*3.5;
            arrow.visible=Boolean(goal&&step<distance+2&&distance>1.1);
            if(!arrow.visible)continue;
            arrow.position.copy(p).lerp(goal,Math.min(1,step/distance)).setY(1.05+Math.sin(now*.004-i*.61)*.15);
            arrow.lookAt(p);
        }
        if(goal&&Math.hypot(goal.x-p.x,goal.z-p.z)<2.1)this.route=null;
    }

    update(layer,dt,now){
        this.root.visible=layer==='surface';
        this.updatePursuit(layer,dt,now);
        if(layer!=='surface')return;
        this.updateHomes(dt,now);
        for(const house of this.n.buildings.houses){
            const day=this.exhibits.get(house.door.id);
            if(day===undefined||house.alienProof||this.city.day(now)<day)continue;
            this.makeExhibit(house);
        }
        if(now>=this.nextDrop&&this.drops.size<2){
            this.nextDrop=now+9000+Math.random()*9500;
            const camera=this.city.camera.position;
            const canDrop=id=>!this.keys.has(id)&&!this.lost.has(id)&&!this.drops.has(id);
            const locals=this.n.residents.households.filter(({person,house})=>
                person.root.position.y<.4&&!this.houseAt(person.root.position)&&person.root.position.distanceToSquared(camera)<38*38&&
                (canDrop(house.door.id)||canDrop(house.door.id+'-car')));
            if(locals.length){
                const {person,house}=locals[Math.floor(Math.random()*locals.length)];
                const type=canDrop(house.door.id)&&(!canDrop(house.door.id+'-car')||Math.random()<.72)?'house':'car';
                this.makeDrop(house,type,person.root.position);
            }
        }
        for(const {root} of this.drops.values()){root.rotation.y=now*.002;root.position.y=.23+Math.sin(now*.004)*.055;}
        this.updateRoute(now);this.updateIncident(dt,now);
        const {person,sprite,until}=this.speech;
        sprite.visible=Boolean(person&&now<until);
        if(sprite.visible){person.root.getWorldPosition(sprite.position);sprite.position.y+=2.2;}
    }

    snapshot(save){
        const incident=this.incident;
        return {keys:[...this.keys],lost:[...this.lost],route:this.route,exhibits:[...this.exhibits],
            wantedPanes:this.pursuit?.panes??0,
            incident:incident&&!incident.cleared?incident.point.toArray():null,
            thrownIncident:Boolean(incident?.thrown),
            houseReaction:this.houseReaction&&save?{
                plant:save.id(this.houseReaction.model.userData.pottedPlant),road:this.houseReaction.road.toArray()
            }:null,
            drops:[...this.drops.values()].map(({house,type,root})=>({id:house.door.id,type,at:root.position.toArray()})),
            cars:[...this.neighborCars].map(([id,{vehicle,damage}])=>({
                id,position:vehicle.root.position.toArray(),angle:vehicle.root.rotation.y,damage
            }))};
    }

    restore(data,save){
        if(!data)return;
        this.keys=new Set(data.keys);this.lost=new Set(data.lost);this.exhibits=new Map(data.exhibits);this.route=data.route;
        this.pursuit=Number.isSafeInteger(data.wantedPanes)&&data.wantedPanes>0?{panes:data.wantedPanes}:null;
        for(const drop of data.drops||[]){
            const house=this.n.buildings.houses.find(site=>site.door.id===drop.id);
            if(house)this.makeDrop(house,drop.type,new THREE.Vector3().fromArray(drop.at));
        }
        for(const saved of data.cars||[]){
            const house=this.n.buildings.houses.find(site=>site.door.id===saved.id);
            if(!house)continue;
            const car=this.makeNeighborCar(house);car.damage=saved.damage;
            car.vehicle.root.position.fromArray(saved.position);car.vehicle.root.rotation.y=saved.angle;
        }
        if(data.incident)this.planted(new THREE.Vector3().fromArray(data.incident));
        if(this.incident&&data.thrownIncident)this.incident.thrown=true;
        if(data.houseReaction&&save){
            const plant=save.plants.get(data.houseReaction.plant);
            if(plant){
                const model=save.node(plant),road=new THREE.Vector3().fromArray(data.houseReaction.road);
                model.position.copy(road);model.rotation.set(0,0,0);
                this.planted(road);
                if(this.incident)this.incident.thrown=true;
            }
        }
    }

    onBed(point,house){
        const bed=house.bedPoint;
        return Math.abs(point.y-bed.y)<.35&&Math.abs(point.x-bed.x)<1.04&&Math.abs(point.z-bed.z)<1.3;
    }

    makeExhibit(house){
        const bed=house.bedPoint,wall=house.z+house.d/2-.21;
        if(!house.alienProof){
            house.alienProof=true;
            house.bedding.position.set(bed.x,bed.y+.74,wall);
            house.bedding.rotation.x=Math.PI/2;
            const surface=this.city.surface;
            surface.sign('PROOF OF ALIEN EXISTENCE',bed.x,bed.y+1.94,wall-.10,Math.PI,2.8);
            for(const offset of [-1,0,1]){
                const x=bed.x+offset;
                const hook=new THREE.Mesh(surface.boxGeometry,surface.materials.trim);
                hook.scale.set(.10,.09,.47);
                hook.position.set(x,bed.y+1.59,wall-.26);
                this.root.add(hook);
                for(const side of [-1,1]){
                    const cord=new THREE.Mesh(surface.boxGeometry,surface.materials.light);
                    cord.position.set(x+side*.10,bed.y+1.18,wall-.42);
                    cord.rotation.z=side*.24;
                    cord.scale.set(.019,.81,.019);
                    this.root.add(cord);
                }
            }
        }
        const pots=this.market.placedPots.filter(pot=>this.onBed(pot.position,house));
        const spaces=[0,-1,1].map(offset=>new THREE.Vector3(bed.x+offset,bed.y+.64,wall-.42));
        for(const pot of pots){
            const slot=spaces.find(point=>!this.market.placedPots.some(other=>pot!==other&&other.position.distanceToSquared(point)<.40));
            if(slot)pot.position.copy(slot);
        }
    }

    updateHomes(dt,now){
        const reaction=this.houseReaction;
        if(reaction){
            const {model,road,window:opening,start}=reaction;
            reaction.elapsed+=dt;
            const t=reaction.elapsed;
            if(t>=2.25&&t<3){
                model.position.copy(start).lerp(opening,(t-2.25)/.75);
                model.rotation.z=(t-2.25)*1.25;
            } else if(t>=3){
                const progress=Math.min(1,(t-3)/1.55);
                model.position.copy(opening).lerp(road,progress);
                model.position.y+=Math.sin(progress*Math.PI)*2.6;
                model.rotation.set(progress*31,progress*38,progress*26);
                if(progress===1){
                    model.rotation.set(0,0,0);
                    delete model.userData.cityThrown;
                    this.houseReaction=null;
                    this.houseLight.intensity=0;
                    this.planted(road);
                    if(this.incident)this.incident.thrown=true;
                    window.activeNurseryGame?.persistence?.save();
                }
            }
            return;
        }
        if((this.city.atmosphere.state?.daylight??1)>=.23||now<(this.houseCheckAt||0))return;
        this.houseCheckAt=now+800;
        for(const model of this.market.placedPots){
            if(!model.visible||!model.parent)continue;
            const point=model.position,house=this.houseAt(point);
            if(!house||Math.abs(point.x-house.x)>=house.w/2-.13||Math.abs(point.z-house.z)>=house.d/2-.13)continue;
            if(this.onBed(point,house)){
                this.exhibits.set(house.door.id,this.city.day(now));
                this.makeExhibit(house);
                continue;
            }
            const floor=this.n.buildings.floorAt(point.clone().add(new THREE.Vector3(0,2,0)),2);
            if(this.incident||Math.abs(point.y-floor)>.18)continue;
            const side=point.x<house.x?-1:1;
            const edge=side<0?house.lot.left:house.lot.right;
            const opening=new THREE.Vector3(house.x+side*house.w/2,floor+1.55,house.z);
            const stand=opening.clone().setY(floor);
            stand.x-=side*.94;
            const road=new THREE.Vector3(edge-side*1.12,.026,house.z);
            if(!this.roadAt(road))continue;
            this.houseReaction={model,house,window:opening,road,stand,start:point.clone(),elapsed:0};
            model.userData.cityThrown=true;
            this.houseLight.position.set(house.x,floor+2.62,house.z);
            this.houseLight.intensity=2.7;
            const resident=this.n.residents.households.find(person=>person.house===house);
            if(resident)this.say(resident.person,'What is that doing in my house?!',now);
            break;
        }
    }
}
