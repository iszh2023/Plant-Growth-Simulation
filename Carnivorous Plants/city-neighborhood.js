class NeighborhoodResidents {
    constructor(buildings,rig) {
        this.buildings=buildings;this.rig=rig;
        this.root=new THREE.Group();this.root.name='City neighbors';buildings.root.add(this.root);
        this.walkers=[];this.households=[];this.graph=new Map();
        this.props=new THREE.Group();this.root.add(this.props);
        this.ellipsoid=new THREE.SphereGeometry(1,10,7);
        this.createSidewalks();
        const lotAt=(row,col)=>buildings.lots.find(lot=>lot.row===row&&lot.col===col);
        const startingLots=[[5,8],[4,8],[5,7],[4,7],[5,9],[6,8],[6,7],[4,9],[3,8],[6,9],[7,8],
            [6,6],[7,4],[8,6],[8,3],[8,4],[3,9],[2,8],[3,7],[2,7],[1,5],[1,3],[2,2],[3,1],[4,0],
            [6,0],[6,1],[7,2],[9,7],[9,8],[2,1],[8,2]];
        for(const [i,[row,col]] of startingLots.entries()){
            const lot=lotAt(row,col)||buildings.lots[i*2];
            const nodes=lot.sidewalkNodes,from=nodes[i%4],to=nodes[(i+1)%4];
            const person=this.makePerson(i);
            person.root.position.copy(from.point).lerp(to.point,.10+(i%7)*.105);
            person.root.rotation.y=Math.atan2(to.point.x-from.point.x,to.point.z-from.point.z);
            this.walkers.push({person,from,to,pause:0});
        }
        for(const [i,house] of buildings.houses.entries()){
            const person=this.makePerson(i+36,i%6===3);
            const props=this.activityProps(person,i);
            const initial=['water','dog','play','read','walk','porch'][i%6];
            const resident={person,house,props,plan:[],index:0,until:0,activity:null,previous:null};
            person.root.position.copy(i%3===0?house.yard:i%3===1?house.sidewalk:house.indoor);
            resident.inside=i%3===2;
            this.begin(resident,initial);
            this.households.push(resident);
        }
        this.mechanic=this.makePerson(64);
        this.mechanic.root.position.copy(buildings.garage.technician);
        this.mechanic.root.rotation.y=.3;
        this.shops=buildings.businesses.map((business,i)=>{
            const staff=this.makePerson(71+i),patron=this.makePerson(77+i);
            staff.root.name=business.name+' staff';staff.root.position.copy(business.staffPoint);
            patron.root.name=business.name+' visitor';patron.root.position.copy(business.visitorRoute[(i+1)%3]);
            return {business,staff,patron,next:(i+2)%3,pause:0};
        });
        this.civilians=[...this.walkers.map(entry=>entry.person),...this.households.map(entry=>entry.person),
            ...this.shops.map(entry=>entry.patron)];
    }

    makePerson(i,child=false) {
        const tones=[0xa66f54,0xc99477,0xe1ae92,0x784e39,0xd4a873,0xa87658,0xe7be9e,0x916448];
        const hair=[0x282622,0x382923,0x59412f,0x211c1b,0x7d5c44,0x554436,0x857b6f];
        const coats=[0x416b76,0x9b625b,0x64738b,0x596f4f,0xa28c5a,0x745275,0x8b745d,0x56736b,0x9c693f];
        const height=child?1.07+(i%4)*.08:1.56+(i%7)*.048;
        const person=this.rig.person(tones[i%tones.length],hair[i%hair.length],coats[i%coats.length],height,i);
        person.root.name=child?'Neighborhood kid':'Neighborhood pedestrian';
        person.speed=(child?1.1:1.04)+(i%6)*.088;
        this.root.add(person.root);return person;
    }

    createSidewalks() {
        const key=(r,c,k)=>r+','+c+','+k;
        for(const lot of this.buildings.lots){
            const {row,col,left,right,back,front}=lot;
            lot.sidewalkNodes=[[left+3.76,back+3.76],[right-3.76,back+3.76],
                [right-3.76,front-3.76],[left+3.76,front-3.76]].map(([x,z],k)=>{
                const node={point:new THREE.Vector3(x,.15,z),links:[],lot};this.graph.set(key(row,col,k),node);return node;
            });
        }
        for(const lot of this.buildings.lots)for(const [i,node] of lot.sidewalkNodes.entries()){
            const {row,col}=lot;
            node.links.push(lot.sidewalkNodes[(i+1)%4],lot.sidewalkNodes[(i+3)%4]);
            const crossX=this.graph.get(key(row,col+(i===0||i===3?-1:1),[1,0,3,2][i]));
            const crossZ=this.graph.get(key(row+(i<2?-1:1),col,[3,2,1,0][i]));
            if(crossX)node.links.push(crossX);
            if(crossZ)node.links.push(crossZ);
        }
    }

    shape(parent,color,x,y,z,sx,sy,sz) {
        const mesh=new THREE.Mesh(this.ellipsoid,this.rig.material(color));
        mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);parent.add(mesh);return mesh;
    }

    dog(i) {
        const root=new THREE.Group();root.name='Neighborhood dog';this.props.add(root);
        const fur=[0x79583d,0xb58b59,0x584338,0x8e7962][i%4],mark=i%2?0xc5a885:0x49392c;
        this.shape(root,fur,0,.40,0,.146,.164,.365);
        this.shape(root,fur,0,.46,.26,.134,.174,.166);
        const head=new THREE.Group();head.position.set(0,.54,.32);root.add(head);
        this.shape(head,fur,0,.075,.08,.12,.146,.143);
        this.shape(head,mark,0,.016,.203,.094,.077,.14);
        this.shape(head,0x241f1b,0,.033,.306,.062,.049,.039);
        for(const side of [-1,1]){
            const ear=this.shape(head,mark,.104*side,.079,.056,.036,.112,.066);ear.rotation.z=.26*side;
            this.shape(head,0x24201e,.077*side,.109,.18,.018,.018,.012);
        }
        const collar=this.shape(root,0xab5449,0,.522,.268,.145,.107,.048);collar.rotation.x=-.34;
        const tail=this.shape(root,fur,0,.51,-.39,.043,.147,.042);tail.rotation.x=-.62;
        const legs=[];
        for(const side of [-1,1])for(const end of [-1,1]){
            const joint=new THREE.Group();joint.position.set(side*.105,.34,end*.212);root.add(joint);
            this.shape(joint,fur,0,-.117,0,.049,.159,.053);
            this.shape(joint,mark,0,-.267,.025,.053,.057,.086);
            legs.push({joint,phase:side*end});
        }
        return {root,tail,head,legs};
    }

    activityProps(person,i) {
        const right=person.arms.find(limb=>limb.side===1).elbow;
        const dog=this.dog(i);
        const rope=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),
            new THREE.LineBasicMaterial({color:0x594a39}));
        this.props.add(rope);
        const can=new THREE.Group();can.position.set(0,-.255,.15);right.add(can);
        this.shape(can,0x68825c,0,-.03,.06,.122,.117,.154);
        const spout=this.shape(can,0x738a69,0,.009,.252,.035,.042,.116);spout.rotation.x=-.25;
        const handle=new THREE.Mesh(new THREE.TorusGeometry(.089,.016,6,12),this.rig.material(0x697b62));
        handle.rotation.y=Math.PI/2;handle.position.z=-.023;can.add(handle);
        const drops=new THREE.InstancedMesh(this.ellipsoid,new THREE.MeshBasicMaterial({color:0x9edadd,transparent:true,opacity:.77}),17);
        drops.frustumCulled=false;this.props.add(drops);
        const ball=this.shape(this.props,0xb97956,0,0,0,.112,.112,.112);
        const book=new THREE.Mesh(new THREE.BoxGeometry(.20,.028,.15),this.rig.material(0x89624f));
        right.add(book);book.position.set(-.041,-.247,.081);
        for(const prop of [dog.root,rope,can,drops,ball,book])prop.visible=false;
        return {dog,rope,can,drops,ball,book};
    }

    begin(resident,activity=null) {
        const choices=['dog','water','play','read','walk','porch'];
        if(!activity){
            const options=choices.filter(choice=>choice!==resident.previous);
            activity=options[Math.floor(Math.random()*options.length)];
        }
        const {house,inside,person}=resident;
        const nextInside=activity==='read';
        const place=activity==='water'?house.yard:activity==='play'?house.yard.clone().add(new THREE.Vector3(1.75,0,-.32)):
            activity==='porch'?house.porch:house.indoor;
        const plan=[];
        if(inside&&!nextInside)plan.push(house.front,house.porch);
        if(!inside&&nextInside)plan.push(house.porch,house.front);
        if(activity==='walk'||activity==='dog'){
            const {sidewalkNodes}=house.lot,end=sidewalkNodes[Math.random()<.5?0:1].point;
            const side=end.x<house.x?sidewalkNodes[3].point:sidewalkNodes[2].point;
            plan.push(house.sidewalk,end,side,end,house.sidewalk);
        } else if(person.root.position.distanceToSquared(place)>.005)plan.push(place);
        resident.plan=plan;resident.index=0;resident.until=0;resident.activity=activity;
        resident.previous=activity;resident.inside=nextInside;
    }

    setProps(resident,close,walking,now,started) {
        const {person,house,props,activity}=resident,{dog,rope,can,drops,ball,book}=props;
        const walkingDog=close&&activity==='dog',watering=close&&!walking&&activity==='water';
        const playing=close&&!walking&&activity==='play',reading=close&&!walking&&activity==='read';
        dog.root.visible=rope.visible=walkingDog;
        can.visible=drops.visible=watering;
        ball.visible=playing;book.visible=reading;
        if(!close)return;
        const arm=person.arms.find(limb=>limb.side===1);
        const yaw=person.root.rotation.y,right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
        const forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),personPos=person.root.position;
        if(walkingDog){
            dog.root.position.copy(personPos).addScaledVector(right,.72).addScaledVector(forward,.38+Math.sin(now*.002)*.14);
            dog.root.rotation.y=yaw+.12*Math.sin(now*.005);
            dog.tail.rotation.z=Math.sin(now*.013)*.59;dog.head.rotation.x=walking?Math.sin(now*.012)*.07:.25;
            for(const {joint,phase} of dog.legs)joint.rotation.x=walking?Math.sin(now*.013)*phase*.55:0;
            arm.arm.rotation.x=-.30;arm.elbow.rotation.x=-.67;
            arm.elbow.updateWorldMatrix(true,false);
            const hand=arm.elbow.localToWorld(new THREE.Vector3(0,-.25,.04));
            const collar=dog.root.position.clone().add(new THREE.Vector3(0,.52,0)).addScaledVector(forward,.24);
            const attr=rope.geometry.attributes.position;
            attr.setXYZ(0,hand.x,hand.y,hand.z);attr.setXYZ(1,collar.x,collar.y,collar.z);attr.needsUpdate=true;
            rope.frustumCulled=false;
        }
        if(watering){
            const aim=house.flowerbed.clone().sub(personPos);
            person.root.rotation.y=Math.atan2(aim.x,aim.z);
            arm.arm.rotation.x=-.68;arm.elbow.rotation.x=-.62;can.rotation.x=.49;
            const nozzle=can.localToWorld(new THREE.Vector3(0,.015,.355)),pose=new THREE.Object3D();
            for(let i=0;i<17;i++){
                const time=((now*.0019)+i/17)%1;
                pose.position.copy(nozzle).lerp(house.flowerbed,time);
                pose.position.y+=Math.sin(time*Math.PI)*.24;
                pose.position.x+=Math.sin(i*8+time)*.12*time;
                pose.scale.set(.015,.024,.015);pose.updateMatrix();drops.setMatrixAt(i,pose.matrix);
            }
            drops.instanceMatrix.needsUpdate=true;
        }
        if(playing){
            const phase=(now-started)%1100/1100,bounce=Math.abs(Math.sin(phase*Math.PI*2));
            arm.arm.rotation.x=-.74+Math.sin(phase*Math.PI*2)*.48;
            arm.elbow.rotation.x=-.78;person.body.rotation.x=.07*Math.sin(phase*Math.PI*2);
            ball.position.copy(personPos).addScaledVector(right,.27).addScaledVector(forward,.57);
            ball.position.y+=.14+bounce*.91;ball.rotation.set(now*.007,now*.003,0);
        } else person.body.rotation.x=0;
        if(reading){arm.arm.rotation.x=-.56;arm.elbow.rotation.x=-1.25;person.head.rotation.x=.22;}
        else person.head.rotation.x=0;
    }

    crossingPeople() {
        return this.walkers.filter(({person,from,to},i)=>(!this.night||i<3)&&!person.root.userData.carReaction&&from.lot!==to.lot&&
            person.root.position.distanceToSquared(from.point)>1.2&&person.root.position.distanceToSquared(to.point)>1.2)
            .map(({person})=>person.root);
    }

    update(dt,now,camera,active,vehicles=[],parkedCar=null,night=false,reaction=null) {
        this.root.visible=active;
        if(!active)return;
        this.night=night;
        for(const [i,walker] of this.walkers.entries()){
            const {person,to}=walker,position=person.root.position;
            if(person.root.userData.carReaction)continue;
            if(night&&i>=3){person.root.visible=false;continue;}
            const close=position.distanceToSquared(camera.position)<65*65;
            person.root.visible=close;
            if(now<person.root.userData.reactUntil){this.rig.animate(person,false,dt,now);person.arms[0].arm.rotation.x=-.62;continue;}
            if(now<walker.pause){if(close)this.rig.animate(person,false,dt,now);continue;}
            if(walker.from.lot!==to.lot&&position.distanceToSquared(walker.from.point)<.20){
                const crossing=walker.from.point.clone().lerp(to.point,.5);
                if(vehicles.some(car=>car.root.position.distanceToSquared(crossing)<23)){
                    if(close)this.rig.animate(person,false,dt,now);
                    walker.pause=now+330+Math.random()*360;continue;
                }
            }
            const arrived=this.rig.walk(person,to.point,dt,now,parkedCar);
            if(!arrived)continue;
            const links=to.links.filter(node=>node!==walker.from),next=links[Math.floor(Math.random()*links.length)];
            walker.from=to;walker.to=next;walker.pause=now+(Math.random()<.32?350+Math.random()*1650:40);
        }
        for(const resident of this.households){
            const {person,house,plan,index}=resident,position=person.root.position,point=plan[index];
            if(person.root.userData.carReaction){this.setProps(resident,false,false,now,0);continue;}
            const close=position.distanceToSquared(camera.position)<52*52;
            person.root.visible=close;
            if(night){
                this.sleep(resident,now,dt,reaction);
                person.root.visible=position.distanceToSquared(camera.position)<53*53;
                continue;
            }
            if(resident.sleeping){
                resident.sleeping=false;person.body.rotation.set(0,0,0);
                person.root.position.copy(house.stair?house.indoor:house.bedPoint);
                person.root.position.y=house.floor;resident.inside=true;this.begin(resident,'read');
                continue;
            }
            if(now<person.root.userData.reactUntil){this.rig.animate(person,false,dt,now);person.arms[0].arm.rotation.x=-.62;continue;}
            if(point){
                if(position.distanceToSquared(house.door.point.clone().setY(position.y))<8.8)house.door.automaticUntil=now+900;
                if(this.rig.walk(person,point,dt,now,parkedCar))resident.index++;
                position.y=THREE.MathUtils.lerp(position.y,point.y,Math.min(1,dt*6));
            } else {
                this.rig.animate(person,false,dt,now);
                if(!resident.until){
                    resident.started=now;
                    resident.until=now+(['water','play','read','porch'].includes(resident.activity)?7500+Math.random()*12000:2500+Math.random()*6500);
                }
                if(now>=resident.until)this.begin(resident);
            }
            this.setProps(resident,close,Boolean(point),now,resident.started||now);
        }
        for(const shop of this.shops) {
            const {staff,patron,business}=shop;
            if(night){
                staff.root.visible=false;
                if(!patron.root.userData.carReaction)patron.root.visible=false;
                continue;
            }
            const near=staff.root.position.distanceToSquared(camera.position)<49*49;
            staff.root.visible=near;
            if(near){
                this.rig.animate(staff,false,dt,now);
                staff.arms[1].arm.rotation.x=-.21+.13*Math.sin(now*.003);
                staff.arms[1].elbow.rotation.x=-1.14;
            }
            if(patron.root.userData.carReaction)continue;
            patron.root.visible=near;
            if(now<shop.pause){if(near)this.rig.animate(patron,false,dt,now);continue;}
            if(this.rig.walk(patron,business.visitorRoute[shop.next],dt,now,parkedCar)){
                shop.pause=now+(shop.next===3?5500+Math.random()*5200:400);
                shop.next=(shop.next+1)%business.visitorRoute.length;
            }
        }
        this.mechanic.root.visible=!night&&this.mechanic.root.position.distanceToSquared(camera.position)<45*45;
        if(this.mechanic.root.visible){
            this.rig.animate(this.mechanic,false,dt,now);
            this.mechanic.head.rotation.y+=Math.sin(now*.00052)*.24;
        }
    }

    sleep(resident,now,dt,reaction) {
        const {person,house}=resident,{root,body,head,arms,legs}=person;
        if(root.userData.adminPinned)return;
        resident.sleeping=true;
        this.setProps(resident,false,false,now,0);
        if(reaction?.house===house&&reaction.elapsed<4.25){
            this.rig.animate(person,false,dt,now);
            root.position.copy(reaction.stand);
            root.rotation.y=Math.atan2(reaction.window.x-root.position.x,reaction.window.z-root.position.z);
            const panic=reaction.elapsed<2.25;
            body.rotation.set(panic?.12:0,0,panic?Math.sin(now*.013)*.12:0);
            head.rotation.set(panic?.16:-.16,panic?Math.sin(now*.012)*.27:0,0);
            for(const {side,arm,elbow} of arms){
                arm.rotation.x=panic?-1.44:-.69-reaction.elapsed*.31;
                arm.rotation.z=panic?side*.50:side*.19;
                elbow.rotation.x=panic?-1.94:-.68;
                elbow.rotation.z=panic?-side*.55:0;
            }
            return;
        }
        const bed=house.bedPoint;
        root.position.copy(bed).add(new THREE.Vector3(0,.13,-.73));
        root.rotation.y=Math.PI;
        body.rotation.set(-Math.PI/2+Math.sin(now*.0018)*.012,0,0);
        head.rotation.set(.09,0,.06);
        for(const {side,arm,elbow} of arms){arm.rotation.set(0,0,side*.07);elbow.rotation.set(-.18,0,0);}
        for(const {hip,knee} of legs){hip.rotation.set(0,0,0);knee.rotation.set(.025,0,0);}
    }
}

class PorchDelivery {
    constructor(neighborhood,display) {
        this.neighborhood=neighborhood;this.city=neighborhood.city;this.market=this.city.market;
        this.home=neighborhood.buildings.home;this.models=neighborhood.models;this.rig=this.city.residents;
        this.order=null;
        this.van=this.models.car('truck',0x3b6256);this.city.surface.root.add(this.van.root);
        this.driver=this.rig.person(0xb88060,0x332823,0x325b57,1.75,4);
        this.driver.speed=1.42;this.driver.root.name='Root & Trap courier';this.city.surface.root.add(this.driver.root);
        this.models.box(this.driver.head,this.models.paint(0x325b57),0,.116,.025,.207,.082,.186);
        this.models.box(this.driver.head,this.models.paint(0x254640),0,.095,.113,.192,.028,.139);
        this.models.box(this.driver.body,this.models.materials.stripe,.111,1.336,.110,.071,.046,.021);
        this.parcel=this.packageMesh();
        this.city.surface.root.add(this.parcel);this.parcel.position.copy(this.home.parcel);
        this.carried=this.packageMesh();this.driver.body.add(this.carried);this.carried.position.set(0,.99,.36);
        const pullout=this.home.deliveryPullout;
        this.incoming=new THREE.LineCurve3(new THREE.Vector3(120,.035,pullout.z),pullout.clone());
        this.outgoing=new THREE.CurvePath();
        this.outgoing.add(new THREE.LineCurve3(pullout.clone(),new THREE.Vector3(77,.035,pullout.z)));
        this.outgoing.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(77,.035,pullout.z),
            new THREE.Vector3(72.55,.035,pullout.z),new THREE.Vector3(72.55,.035,6.1)));
        this.outgoing.add(new THREE.LineCurve3(new THREE.Vector3(72.55,.035,6.1),new THREE.Vector3(72.55,.035,47.3)));
        const step=pullout.clone().add(new THREE.Vector3(-1.28,.11,1.43));
        const porch=this.home.parcel.clone().add(new THREE.Vector3(-.34,-.13,.12));
        this.sidewalk=[step,new THREE.Vector3(step.x,.15,this.home.lot.back+3.55),
            new THREE.Vector3(this.home.x+.35,.16,this.home.lot.back+3.55),porch];
        this.stages=[['dispatch',7],['drive-in',7.6],['step-out',1.32],['to-porch',6.25],
            ['set-down',1.05],['to-truck',6.25],['step-in',1.42],['drive-out',10.4]];
        this.modal=document.createElement('div');this.modal.className='home-shop-modal';this.modal.hidden=true;
        this.modal.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="home-shop-title" class="home-shop-panel">'+
            '<button type="button" class="exploration-close" aria-label="Close TV shop">×</button>'+
            '<h2 id="home-shop-title">Root &amp; Trap delivery</h2><p class="home-shop-status" role="status"></p>'+
            '<div class="home-shop-products"></div></section>';
        display.append(this.modal);
        this.status=this.modal.querySelector('.home-shop-status');this.products=this.modal.querySelector('.home-shop-products');
        this.modal.querySelector('button').onclick=()=>this.close(true);
        this.modal.addEventListener('click',event=>{if(event.target===this.modal)this.close(true);});
        document.addEventListener('keydown',event=>{
            if(!this.open)return;
            if(event.code==='Escape'){event.preventDefault();event.stopImmediatePropagation();this.close(false);}
            if(event.code==='Tab') {
                const buttons=[...this.modal.querySelectorAll('button:not(:disabled)')],index=buttons.indexOf(document.activeElement);
                event.preventDefault();event.stopImmediatePropagation();buttons[(index+(event.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
            }
        },true);
        this.renderDelivery(0,0);
    }

    get open(){return !this.modal.hidden;}
    price(species){return this.market.price(Math.min(this.market.catalog[species].buyPrice,this.market.saleCaps[species]??Infinity));}

    packageMesh() {
        const parcel=new THREE.Group(),{parcel:card,cream,stripe}=this.models.materials;
        this.models.box(parcel,card,0,.13,0,.46,.26,.37);
        this.models.box(parcel,stripe,0,.264,0,.062,.012,.376);
        this.models.box(parcel,stripe,0,.134,.192,.062,.26,.016);
        this.models.box(parcel,cream,.114,.269,.072,.142,.013,.107);
        return parcel;
    }

    show() {
        const {menus,controls,stopMovement}=this.neighborhood;
        menus.storage?.close(false);menus.shop?.close(false);menus.trunk?.close(false);menus.closeTravel(false);menus.toggleHelp(false);
        stopMovement();controls.unlock();this.modal.hidden=false;this.refresh();this.modal.querySelector('button').focus();
    }

    close(relock=false) {
        if(!this.open)return;
        this.modal.hidden=true;this.neighborhood.stopMovement();document.activeElement?.blur();
        if(relock&&!window.activeNurseryGame?.paused)this.neighborhood.controls.lock();
    }

    refresh() {
        this.products.replaceChildren();
        if(this.order){
            const {species,ready,picked}=this.order;
            this.status.textContent=(this.market.catalog[species].name)+' · '+
                (picked?'Courier is leaving.':ready?'Ready on your porch.':'Your order is on the way.');
        } else this.status.textContent='One plant per delivery · Wallet '+this.market.money(this.market.balanceCents);
        for(const [species,entry] of Object.entries(this.market.catalog)){
            const button=document.createElement('button'),name=document.createElement('strong'),price=document.createElement('span');
            button.type='button';button.dataset.orderPlant=species;
            name.textContent=entry.name;price.textContent=this.market.money(this.price(species));
            button.append(name,price);button.disabled=!!this.order;
            button.onclick=()=>this.buy(species);this.products.append(button);
        }
    }

    buy(species) {
        const m=this.market;
        if(this.order||!m.catalog[species])return false;
        const price=this.price(species);
        if(!m.spend(price)){this.status.textContent='You need '+m.money(price)+' for this plant.';return false;}
        this.van.root.userData.adminPinned=false;
        this.order={species,stage:0,elapsed:0,ready:false,picked:false};
        this.city.notice('Plant delivery','Your '+m.catalog[species].name+' is on its way. Watch for the truck from your front yard.');
        this.close(true);window.activeNurseryGame?.persistence?.save();return true;
    }

    pickup() {
        const order=this.order,m=this.market;
        if(!order?.ready||order.picked)return false;
        if(!m.storage.handsFree()){
            this.city.notice('Porch delivery','Free your hands before opening the package.');return true;
        }
        const species=order.species,model=m.makePlant(species),plant=model.userData.pottedPlant;
        m.botanicals.provenance.assign(plant,'clone');plant.userData.owned=true;
        m.camera.add(model);model.position.set(.52,-.65,-1.35);model.rotation.set(0,-.25,0);model.scale.setScalar(.48);
        m.held={item:{species,model,plant,state:'owned'},paid:true,grown:true};
        order.picked=true;this.parcel.visible=false;
        if(order.stage>=this.stages.length)this.order=null;
        this.city.notice('Porch delivery','Unpacked '+m.catalog[species].name+'. Place it with G or put it in your backpack with Z.');
        if(this.open)this.refresh();
        window.activeNurseryGame?.persistence?.save();return true;
    }

    positionOnRoute(points,t) {
        const lengths=points.slice(1).map((point,i)=>point.distanceTo(points[i]));
        let distance=lengths.reduce((sum,l)=>sum+l,0)*THREE.MathUtils.clamp(t,0,1);
        for(const [i,length] of lengths.entries()){
            if(distance<=length||i===lengths.length-1)return points[i].clone().lerp(points[i+1],Math.min(1,distance/length));
            distance-=length;
        }
        return points[0].clone();
    }

    renderDelivery(dt,now) {
        const {van,driver}=this,order=this.order,stage=order&&this.stages[order.stage];
        const name=stage?.[0],time=stage?order.elapsed/stage[1]:0;
        van.root.visible=Boolean(stage&&name!=='dispatch');
        driver.root.visible=['step-out','to-porch','set-down','to-truck','step-in'].includes(name);
        this.parcel.visible=Boolean(order?.ready&&!order.picked);
        if(!stage)return;
        const path=name==='drive-in'?this.incoming:name==='drive-out'?this.outgoing:null;
        if(path&&!van.root.userData.adminPinned){
            const eased=time*time*(3-2*time),point=path.getPoint(eased);
            const a=path.getPoint(Math.max(0,eased-.006)),b=path.getPoint(Math.min(1,eased+.006));
            this.models.roll(van,van.root.position.distanceTo(point));
            van.root.position.copy(point);van.root.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
        } else if(!van.root.userData.adminPinned) {
            van.root.position.copy(this.home.deliveryPullout);van.root.rotation.y=-Math.PI/2;
        }
        van.door.rotation.y=name==='step-out'||name==='step-in'?-Math.sin(time*Math.PI)*1.08:0;
        if(!driver.root.visible)return;
        let t=name==='step-out'?0:name==='to-porch'?time:name==='set-down'?1:name==='to-truck'?1-time:0;
        const p=this.positionOnRoute(this.sidewalk,t);
        if(name==='step-out'||name==='step-in'){
            const offset=(name==='step-out'?1-time:time);
            p.z-=offset*.69;p.y+=offset*.42;
        }
        const next=this.positionOnRoute(this.sidewalk,Math.min(.999,Math.max(.001,t+(name==='to-truck'?-.025:.025))));
        const dx=next.x-p.x,dz=next.z-p.z;
        if(name==='set-down'){
            const parcel=this.home.parcel;
            driver.root.rotation.y=Math.atan2(parcel.x-p.x,parcel.z-p.z);
        } else if(Math.hypot(dx,dz)>.05)driver.root.rotation.y=Math.atan2(dx,dz);
        driver.root.position.copy(p);
        this.rig.animate(driver,name!=='set-down',dt,now);
        driver.body.rotation.x=name==='set-down'?Math.sin(time*Math.PI)*.34:0;
        this.carried.visible=['step-out','to-porch','set-down'].includes(name)&&!order.ready;
        if(this.carried.visible){
            this.carried.position.y=.99-(name==='set-down'?time*.59:0);
            for(const {arm,elbow} of driver.arms){
                arm.rotation.x=-.53-(name==='set-down'?time*.16:0);elbow.rotation.x=-1.23;
                arm.rotation.z*=.5;
            }
        }
    }

    update(dt,now) {
        const order=this.order;
        if(this.chase){this.updateChase(dt,now);return;}
        if(order&&order.stage<this.stages.length){
            order.elapsed+=dt;
            while(order.stage<this.stages.length&&order.elapsed>=this.stages[order.stage][1]){
                const [stage,seconds]=this.stages[order.stage++];
                order.elapsed-=seconds;
                if(stage==='set-down'){
                    order.ready=true;
                    this.city.notice('Plant delivery',this.market.catalog[order.species].name+' has arrived. Open the box on your front porch.');
                    if(this.open)this.refresh();
                }
            }
            if(order.stage>=this.stages.length&&order.picked){
                this.order=null;if(this.open)this.refresh();
            }
        }
        this.renderDelivery(dt,now);
    }

    canBorrow(){
        const stage=this.order&&this.stages[this.order.stage]?.[0];
        return !this.chase&&this.van.root.visible&&['to-porch','set-down','to-truck'].includes(stage);
    }

    returnVan(damage){this.borrowedDamage=damage;if(this.chase)this.chase.returning=true;}

    updateChase(dt,now){
        const {van,driver,rig,chase}=this;
        driver.root.visible=!chase.departure;
        this.carried.visible=false;
        const target=van.root.position.clone().add(new THREE.Vector3(
            Math.cos(van.root.rotation.y)*1.60,0,-Math.sin(van.root.rotation.y)*1.60)).setY(.15);
        driver.speed=4.2;
        if(!chase.departure&&rig.walk(driver,target,dt,now)&&chase.returning){
            chase.departure=0.001;chase.start=van.root.position.clone();
            chase.heading=van.root.rotation.y;
            if(this.order&&!this.order.ready)this.order.ready=true;
            if(this.order)this.order.stage=this.stages.length;
            this.parcel.visible=Boolean(this.order?.ready&&!this.order.picked);
        }
        if(!chase.departure)return;
        chase.departure+=dt;
        const forward=new THREE.Vector3(Math.sin(chase.heading),0,Math.cos(chase.heading));
        van.root.position.copy(chase.start).addScaledVector(forward,Math.min(37,chase.departure*6.7));
        this.models.roll(van,dt*6.7);
        if(chase.departure>=5.55){
            this.chase=null;driver.speed=1.42;van.root.visible=driver.root.visible=false;
            if(this.order?.picked)this.order=null;
        }
    }

    snapshot(){
        if(!this.order)return null;
        if(!this.chase)return {...this.order};
        return {...this.order,ready:true,stage:this.stages.length,elapsed:0};
    }
    restore(order){this.order=order||null;this.renderDelivery(0,performance.now());}
}

class CityNeighborhood {
    constructor({city,display,controls,menus,stopMovement,lake,lakeRadius,playerLayer,setPlayerLayer}) {
        Object.assign(this,{city,display,controls,menus,stopMovement,lake,lakeRadius,playerLayer,setPlayerLayer});
        this.buildings=city.surface.buildings;
        this.models=new CityVehicleModels(city.surface);
        this.traffic=new CityTraffic(city.surface,this.models);
        this.residents=new NeighborhoodResidents(this.buildings,city.residents);
        this.driving=new CityDriving(this,display);
        this.trunk=new CityTrunk(this);
        this.garage=new CityGarage(this);
        this.park=city.surface.adventure;this.park.connect(this);
        this.delivery=new PorchDelivery(this,display);
        city.neighborhood=this;this.admin=new CityAdmin(this);city.admin=this.admin;menus.admin=this.admin;menus.homeShop=this.delivery;menus.trunk=this.trunk;menus.garage=this.garage;
        this.streets=new CityStreets(this);this.buildings.access=this.streets;menus.keyring=this.streets;
        this.food=new CityFood(this);menus.food=this.food;
        this.drops=new CityDrops(this);
        this.airport=city.surface.airport;this.airport.connect(this);
        this.meadow=city.surface.meadow;this.meadow.connect(this);
        this.services=new CityServices(this);
        this.encounters=new CityEncounters(this);menus.encounters=this.encounters;
        this.pets=new CityPets(this);menus.pets=this.pets;
    }

    roadVehicles(){
        const result=this.traffic.cars.filter(driver=>driver.active!==false).map(driver=>driver.car);
        if(this.delivery.van.root.visible)result.push(this.delivery.van);
        for(const {vehicle} of this.streets.neighborCars.values())result.push(vehicle);
        if(this.driving.borrowed?.layer==='surface')result.push(this.driving.borrowed.car);
        if(this.streets.incident?.fallback)result.push(this.streets.incident.fallback);
        for(const {car} of this.streets.incident?.queue||[])if(car.root.visible)result.push(car);
        if(this.streets.police.car.root.visible)result.push(this.streets.police.car);
        if(this.meadow.whiteglass.garageTraffic.visible)
            for(const {car} of this.meadow.whiteglass.drivers)result.push(car);
        return result;
    }

    targets(add,layer) {
        if(this.driving.driving)return;
        if(this.seated){
            const camera=this.city.camera,point=camera.position.clone().addScaledVector(camera.getWorldDirection(new THREE.Vector3()),.65);
            add(point,'beanbag','E · Get up',1,this.seated.chair);
            return;
        }
        this.drops.targets(add,layer);
        this.menus.multiplayer?.items.targets(add,layer);
        if(layer==='surface'){
            this.airport.targets(add);
            const region=this.airport.region(this.city.camera.position);
            if(region==='meadow')this.meadow.targets(add);
            if(region==='cabin'&&this.driving.layer==='surface'&&this.airport.flight?.car)
                add(this.driving.position.clone().add(new THREE.Vector3(0,1.06,0)),
                    'your-car','E · Get into the car',3.45);
            if(region==='cabin')return;
            this.pets.targets(add,layer);
        }
        if(this.driving.layer===layer)add(this.driving.position.clone().add(new THREE.Vector3(0,1.06,0)),
            'your-car','E · Get in your car · Y trunk',4.05);
        if(layer!=='surface'||this.airport.region(this.city.camera.position)!=='city')return;
        const {home,garage}=this.buildings;
        this.park.targets(add);this.food.targets(add);
        const visible=(point,kind,label,range,data)=>{
            if(this.city.camera.position.distanceToSquared(point)<=range*range&&this.city.market.seedSystem.clearLine(point,false))
                add(point,kind,label,range,data);
        };
        for(const door of this.buildings.doors){
            if(!door.private||this.streets.canEnter(door))visible(door.point,'city-door','E · '+(door.open?'Close':'Open')+' door',2.87,door);
        }
        visible(home.tv,'home-tv','E · Shop for plants on TV',2.93);
        visible(garage.counter,'garage-service','E · Ask about a repair',3.08);
        if(this.delivery.order?.ready&&!this.delivery.order.picked)
            visible(home.parcel.clone().add(new THREE.Vector3(0,.28,0)),'porch-parcel','E · Open your plant delivery',2.72);
    }

    interact(target) {
        if(target.kind.startsWith('park-'))return this.park.interact(target.kind,target.data);
        switch(target.kind){
            case 'city-door':
                if(target.data.private&&!this.streets.canEnter(target.data))
                    return;
                else target.data.open=!target.data.open;
                break;
            case 'food-shop':this.food.show(target.data);break;
            case 'pet-shop':case 'pet-kit':case 'pet-mount':this.pets.interact(target);break;
            case 'airport':this.airport.interact(target.data);break;
            case 'housing':this.meadow.show(target.data);break;
            case 'whiteglass':this.meadow.whiteglass.interact(target.data);break;
            case 'whiteglass-lift':target.data.lift.use(target.data.action,target.data.level);break;
            case 'beanbag':if(this.seated)CityBeanbag.stand(this);else target.data.sit(this);break;
            case 'suite':{
                const {suite,action}=target.data;
                if(suite===this.airport.suite)suite.use(action,()=>this.airport.leave(),()=>this.airport.roomShop(true));
                else this.meadow.suiteAction(suite,action);
                break;
            }
            case 'dropped-item':this.drops.pickUp(target.data);break;
            case 'room-item':this.menus.multiplayer?.items.pickRemote(target.data);break;
            case 'home-tv':this.delivery.show();break;
            case 'garage-service':this.driving.repair();break;
            case 'your-car':this.driving.enter();break;
            case 'porch-parcel':this.delivery.pickup();break;
        }
    }

    update(layer,dt,now,locked) {
        const surface=layer==='surface',camera=this.city.camera;
        this.buildings.updateDoors(dt,now,surface?camera:null);
        const lamp=this.buildings.home.lamp;
        lamp.visible=surface&&lamp.position.distanceToSquared(camera.position)<33*33;
        lamp.intensity=.29+.39*(1-THREE.MathUtils.clamp(this.city.atmosphere.lights.sun.intensity/.66,0,1));
        this.delivery.update(dt,now);
        const pedestrian=surface&&this.encounters.roadside()?camera.position.clone().setY(.03):null;
        if(surface)this.traffic.update(dt,camera,this.driving.layer==='surface'?this.driving.car.root:null,
            this.delivery.van.root.visible?this.delivery.van.root:null,this.residents.crossingPeople(),
            this.city.atmosphere.state?.daylight<.23,this.streets.incident,
            this.driving.driving&&this.driving.keys.has('KeyS'),pedestrian);
        const night=(this.city.atmosphere.state?.daylight??1)<.23;
        this.residents.update(dt,now,camera,surface,surface?this.roadVehicles():[],this.driving.parkedBox,night,this.streets.houseReaction);
        this.driving.update(dt,locked,now,layer);
        this.trunk.update(dt);this.garage.update(dt,now);this.park.update(dt,surface);
        this.streets.update(layer,dt,now);this.food.update(layer,dt,now);
        this.airport.update(now,layer,dt);this.meadow.update(dt,now,layer);this.services.update(dt,now);
        this.encounters.updateRoad(layer,dt,now);
        this.encounters.updateBat(layer,now);
        this.encounters.updateHit(layer,dt,now);
        this.encounters.updateCivilianBumps(layer,dt,now);
        this.encounters.impacts.update(layer,dt);
        this.encounters.updatePush(now);
        this.pets.update(layer,dt,now,locked);
    }

    snapshot(save) {
        return {car:this.driving.snapshot(),delivery:this.delivery.snapshot(),doors:this.buildings.snapshot(),trunk:this.trunk.snapshot(save),
            service:this.garage.snapshot(),park:this.park.snapshot(),placements:this.admin.snapshot(),streets:this.streets.snapshot(save),
            food:this.food.snapshot(),drops:this.drops.snapshot(save),airport:this.airport.snapshot(),
            meadow:this.meadow.snapshot(),services:this.services.snapshot(),pets:this.pets.snapshot(save)};
    }

    restore(data,save,now) {
        if(!data)return;
        this.driving.restore(data.car);this.delivery.restore(data.delivery);this.buildings.restore(data.doors);
        this.trunk.restore(data.trunk,save,now);this.garage.restore(data.service);this.park.restore(data.park);
        this.streets.restore(data.streets,save);this.food.restore(data.food);this.drops.restore(data.drops,save,now);
        this.airport.restore(data.airport,now);this.services.restore(data.services);
        this.meadow.restore(data.meadow);
        this.pets.restore(data.pets,save);
        this.admin.restore(data.placements);
    }
}
