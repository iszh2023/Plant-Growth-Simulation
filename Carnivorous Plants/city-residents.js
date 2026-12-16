// Residents walk on authored footpaths. The same nursery visitors also attend auctions.
class CityResidents {
    constructor(market) {
        this.market=market;
        this.root=new THREE.Group();this.root.name='Nursery customers';market.root.add(this.root);
        this.sphere=new THREE.SphereGeometry(1,12,9);
        this.palette=new Map();this.allPeople=new Set();
        const offers=[
            ['Maya','gaya',5000,0xc99872,0x3c4141,0x998040,1.64],
            ['Adrian','hamata',15000,0xa16a4e,0x261c1b,0x55748a,1.83],
            ['Sofia','miranda',7000,0xe4b298,0x533b29,0x9a584c,1.71],
            ['Darius','darlingtonia',8000,0x744c38,0x201a1b,0x56746a,1.87],
            ['Lena','drosera',3500,0xe8bd9a,0x8b5435,0x7f6289,1.59],
            ['Sam','dionaea',2000,0xb7886f,0x32272a,0x997756,1.76],
            ['June','sarracenia',6000,0xd3a788,0x442821,0x506655,1.68],
            ['Ren','special',500000,0xd4a780,0x272a30,0x445760,1.78]
        ];
        const routes=[
            [[8,-3],[28,-3],[45,-3],[48,2],[26,2],[8,2]],
            [[35,1],[47,1],[49,-3],[29,-3],[29,-9],[26,-9],[26,1]],
            [[14,3],[33,3],[43,3],[43,-4],[21,-4],[14,-1]],
            [[45,-5],[31,-5],[22,-5],[16,1],[29,1],[47,1]],
            [[27,-8],[27,-3],[48,-3],[53,1],[35,1],[23,1],[23,-6]],
            [[42,2],[29,2],[13,2],[13,-3],[34,-3],[47,-3]],
            [[18,-4],[32,-4],[48,-4],[51,2],[33,2],[18,2]],
            [[39,3],[57,3],[58,-3],[46,-5],[31,-5],[25,-2],[26,3]]
        ];
        this.visitors=offers.map(([name,request,price,skin,hair,coat,height],i)=>{
            const person=this.person(skin,hair,coat,height,i);
            person.root.name=name;this.root.add(person.root);
            const route=routes[i].map(([x,z])=>new THREE.Vector3(x,0,z));
            person.root.position.copy(route[0]);
            person.root.rotation.y=Math.atan2(route[1].x-route[0].x,route[1].z-route[0].z);
            return Object.assign(person,{name,request,price,route,next:1,pause:0,fulfilledDay:0,speed:1.12+(i%4)*.13});
        });
    }

    material(color) {
        if(!this.palette.has(color))this.palette.set(color,new THREE.MeshStandardMaterial({color,roughness:.77}));
        return this.palette.get(color);
    }

    person(skin,hair,coat,height,i,trousers=[0x324052,0x353434,0x5a554a,0x424954][i%4]) {
        const root=new THREE.Group(),body=new THREE.Group();root.add(body);root.scale.setScalar(height/1.76);
        const egg=(parent,color,x,y,z,sx,sy,sz)=>{
            const mesh=new THREE.Mesh(this.sphere,this.material(color));mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);parent.add(mesh);
            return mesh;
        };
        egg(body,coat,0,1.19,0,.208,.308,.116);
        egg(body,coat,0,1.33,0,.226,.165,.117);
        egg(body,trousers,0,.91,0,.164,.128,.106);
        egg(body,skin,0,1.45,.01,.072,.101,.064);
        const head=new THREE.Group();head.position.set(0,1.62,.015);body.add(head);
        egg(head,skin,0,0,0,.095,.131,.092);
        egg(head,hair,0,.065,-.021,.100,.089,.096);
        egg(head,hair,(i%2?.037:-.038),.087,.037,.073,.043,.055).rotation.z=i%2?.23:-.23;
        if(i%3===0)egg(head,hair,0,-.028,-.064,.102,.138,.057);
        for(const side of [-1,1]) {
            egg(head,skin,.093*side,-.012,-.004,.017,.035,.020);
            egg(head,0xf2e9dd,.038*side,.012,.082,.020,.008,.010);
            egg(head,0x29252b,.038*side,.012,.091,.008,.007,.004);
            egg(head,hair,.038*side,.033,.082,.020,.004,.007).rotation.z=side*-.12;
        }
        egg(head,skin,0,-.026,.090,.023,.028,.022);
        egg(head,0x773f38,0,-.067,.076,.027,.005,.010);
        const legs=[],arms=[];
        for(const side of [-1,1]){
            const hip=new THREE.Group(),knee=new THREE.Group();
            hip.position.set(side*.086,.90,0);knee.position.y=-.40;hip.add(knee);body.add(hip);
            egg(hip,trousers,0,-.17,0,.083,.249,.083);
            egg(knee,trousers,0,-.155,0,.061,.230,.063);
            egg(knee,0x302d2c,0,-.385,.048,.070,.056,.122);
            egg(knee,0x8a8172,0,-.418,.050,.071,.019,.124);
            legs.push({hip,knee,side});
            const arm=new THREE.Group(),elbow=new THREE.Group();
            arm.position.set(.204*side,1.37,0);elbow.position.y=-.252;arm.add(elbow);body.add(arm);
            egg(arm,coat,0,-.113,0,.058,.166,.063);
            egg(elbow,coat,0,-.089,0,.047,.138,.050);
            egg(elbow,skin,0,-.225,.008,.043,.084,.037);
            arms.push({arm,elbow,side});
        }
        if(i%3===0){
            const strap=egg(body,trousers,-.018,1.18,.108,.022,.254,.014);strap.rotation.z=-.47;
            egg(body,trousers,.139,.99,.098,.091,.118,.055);
        }
        const person={root,body,head,legs,arms,phase:i*.8,walkBlend:0,speed:1.35};
        this.allPeople.add(person);
        root.userData.batActor=true;
        return person;
    }

    walkAroundCar(start,destination,box) {
        if(!box||box.isEmpty())return {point:destination,final:true};
        const clearance=.54,loX=box.min.x-clearance,hiX=box.max.x+clearance;
        const loZ=box.min.z-clearance,hiZ=box.max.z+clearance;
        if(Math.max(start.x,destination.x)<loX||Math.min(start.x,destination.x)>hiX||
            Math.max(start.z,destination.z)<loZ||Math.min(start.z,destination.z)>hiZ)return {point:destination,final:true};
        const middle=(box.min.y+box.max.y)/2;
        const bounds=new THREE.Box3(new THREE.Vector3(loX,middle-.1,loZ),new THREE.Vector3(hiX,middle+.1,hiZ));
        const flat=v=>new THREE.Vector3(v.x,middle,v.z);
        const a=flat(start),goal=flat(destination),ray=new THREE.Ray(),contact=new THREE.Vector3();
        const blocked=(p,q)=>{
            const direction=q.clone().sub(p),length=direction.length();
            if(length<.002)return false;
            ray.set(p,direction.divideScalar(length));
            return Boolean(ray.intersectBox(bounds,contact))&&contact.distanceToSquared(p)<(length-.002)**2;
        };
        const edge=.09;
        const stepOut=p=>{
            const options=[
                new THREE.Vector3(loX-edge,middle,p.z),new THREE.Vector3(hiX+edge,middle,p.z),
                new THREE.Vector3(p.x,middle,loZ-edge),new THREE.Vector3(p.x,middle,hiZ+edge)
            ];
            return options.reduce((best,option)=>option.distanceToSquared(p)<best.distanceToSquared(p)?option:best);
        };
        if(bounds.containsPoint(a))return {point:stepOut(a),final:false};
        const end=bounds.containsPoint(goal)?stepOut(goal):goal;
        if(!blocked(a,end))return {point:end,final:true};
        const corners=[[loX-edge,loZ-edge],[loX-edge,hiZ+edge],[hiX+edge,loZ-edge],[hiX+edge,hiZ+edge]]
            .map(([x,z])=>new THREE.Vector3(x,middle,z));
        let best=null,cost=Infinity;
        for(const first of corners){
            if(a.distanceToSquared(first)<.0008||blocked(a,first))continue;
            for(const last of corners){
                if(blocked(first,last)||blocked(last,end))continue;
                const length=a.distanceTo(first)+first.distanceTo(last)+last.distanceTo(end);
                if(length<cost){best=first;cost=length;}
            }
        }
        return best?{point:best,final:false}:{point:start,final:false};
    }

    walk(person,point,dt,now,parkedCar=null) {
        if(person.root.userData.staggered&&!person.root.userData.retaliating)return false;
        if(person.root.userData.adminPinned){this.animate(person,false,dt,now);return false;}
        const p=person.root.position,route=this.walkAroundCar(p,point,parkedCar);
        const dx=route.point.x-p.x,dz=route.point.z-p.z,distance=Math.hypot(dx,dz);
        const speed=person.speed,step=Math.min(distance,speed*dt);
        if(distance>.015){
            const angle=Math.atan2(dx,dz),turn=angle-person.root.rotation.y;
            person.root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*9);
            p.x+=dx/distance*step;p.z+=dz/distance*step;
        }
        this.animate(person,step>0&&distance>.015,dt,now);
        return route.final&&distance<=step+.015;
    }

    animate(person,moving,dt,now) {
        if(person.root.userData.staggered&&!person.root.userData.retaliating)return;
        person.walkBlend=THREE.MathUtils.lerp(person.walkBlend,moving?1:0,Math.min(1,dt*8));
        const blend=person.walkBlend,phase=person.phase+=dt*(7.3+person.speed);
        person.body.position.y=-.055+.030*Math.cos(phase*2)*blend;
        person.body.rotation.z=Math.sin(phase)*.041*blend;
        person.head.rotation.y=Math.sin(now*.001+person.phase*.06)*.17;
        for(const {hip,knee,side} of person.legs){
            hip.rotation.x=Math.sin(phase)*side*.53*blend;
            knee.rotation.x=Math.max(0,Math.cos(phase-.55)*side)*.57*blend;
        }
        for(const {arm,elbow,side} of person.arms){
            arm.rotation.x=-Math.sin(phase)*side*.44*blend;
            arm.rotation.z=side*.08;
            elbow.rotation.x=-.11-Math.max(0,Math.sin(phase)*side*.19)*blend;
            if(side===1&&now<person.biddingUntil){
                const wave=Math.sin(Math.PI*Math.min(1,(person.biddingUntil-now)/1500));
                arm.rotation.x-=wave*1.92;elbow.rotation.x-=wave*.65;
            }
        }
    }

    update(dt,now,auction,bid,parkedCar=null) {
        for(const [i,person] of this.visitors.entries()) {
            const appointment=auction?.appointments.find(visit=>visit.visitor===i&&!visit.done);
            if(appointment&&now>=appointment.at-19000){
                // Approach from the promenade to keep the shop door and working aisles clear.
                const point=new THREE.Vector3(35.5+i*.94,0,-7.45+(i%2)*.58);
                if(this.walk(person,point,dt,now,parkedCar)&&now>=appointment.at)bid(appointment,person);
                continue;
            }
            if(now<person.pause)this.animate(person,false,dt,now);
            else if(this.walk(person,person.route[person.next],dt,now,parkedCar)){
                person.next=(person.next+1)%person.route.length;
                person.pause=now+400+(i%3)*450;
            }
        }
    }
}
