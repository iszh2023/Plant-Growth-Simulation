class AdventurePark {
    constructor(surface) {
        this.surface=surface;this.root=new THREE.Group();surface.root.add(this.root);this.root.name='Lantern Pier Adventure Park';
        this.root.glassProperty=this;
        this.minX=-168;this.maxX=168;this.front=-123;this.back=-169;
        this.arrival=new THREE.Vector3(0,2,-119.6);
        this.gatePoint=new THREE.Vector3(0,1.6,this.front+1.0);
        this.rides=[];this.riding=null;this.queue=null;this.pass=false;this.visit=false;this.wasInside=false;
        const colors={night:0x243746,metal:0x557c81,copper:0xb66546,teal:0x427e82,
            scarlet:0xbb4f48,cream:0xe9cf9a,pavement:0xaca597,green:0x6e8158,wood:0x8c623f,
            blue:0x466c91,purple:0x76638b,white:0xedf1de,glass:0x8fb9bd,water:0x8fb9bd};
        this.m=Object.fromEntries(Object.entries(colors).map(([k,color])=>[k,
            new THREE.MeshStandardMaterial({color,roughness:k==='metal'?.44:.76,metalness:k==='metal'?.41:.04})
        ]));
        this.m.glass.userData.breakableGlass=true;
        this.m.wood.userData.batProp=true;
        this.m.bulb=new THREE.MeshStandardMaterial({color:0xffdc8d,emissive:0xffad55,emissiveIntensity:.85});
        this.m.brass=new THREE.MeshStandardMaterial({color:0xd0a55d,metalness:.45,roughness:.34});
        this.meshes=new THREE.BoxGeometry(1,1,1);this.ball=new THREE.SphereGeometry(1,11,8);
        this.ground();this.makePlaza();this.coaster();this.ferrisWheel();this.spinner();this.carousel();
        new ParkAttractions(this);
        this.life=new ParkLife(this);
    }

    mesh(parent,material,geometry,x,y,z) {
        const object=new THREE.Mesh(geometry,this.m[material]);object.position.set(x,y,z);parent.add(object);return object;
    }

    box(parent,material,x,y,z,w,h,d) {
        const o=this.mesh(parent,material,this.meshes,x,y,z);o.scale.set(w,h,d);return o;
    }

    beam(parent,material,a,b,thickness=.15) {
        const dir=b.clone().sub(a),p=a.clone().lerp(b,.5);
        const m=this.box(parent,material,p.x,p.y,p.z,thickness,dir.length(),thickness);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());return m;
    }

    at(x,y,z){return new THREE.Vector3(x,y,z);}

    ground() {
        const {surface,front,back,minX,maxX}=this,z=(front+back)/2;
        surface.box('grass',(minX+maxX)/2,.028,z,maxX-minX,.065,front-back);
        surface.box('walk',0,.073,z,330,.103,7.7);
        surface.box('walk',0,.064,front+1.5,10.2,.103,19.4);
        for(const x of [-155,-112,-72,-34,32,65,93,114,158])surface.box('walk',x,.067,z,5.2,.111,40.5);
        const fence=(x,y,pz,w,h,d)=>this.box(this.root,'night',x,y,pz,w,h,d);
        const colliders=(x,y,pz,w,h,d)=>surface.garden.collider(x,y,pz,w,h,d);
        for(const edge of [front,back]){
            const gap=edge===front?4.9:0;
            for(const sign of [-1,1]){
                const far=sign>0?maxX:-minX,width=far-gap,x=sign*(far+gap)/2;
                colliders(x,1.21,edge,width,2.42,.14);
                for(const y of [.54,1.86])fence(x,y,edge,width,.10,.12);
                for(let i=gap;i<far;i+=2.15)fence(sign*i,1.10,edge,.112,2.20,.14);
            }
        }
        for(const x of [minX,maxX]){
            colliders(x,1.21,z,.14,2.42,front-back);
            for(const y of [.54,1.86])fence(x,y,z,.10,.10,front-back);
            for(let p=back;p<=front;p+=2.15)fence(x,1.10,p,.14,2.20,.112);
        }
        this.gate=colliders(0,1.1,front,9.8,2.2,.16);this.gateClosed=this.gate.clone();
        this.gateMesh=this.box(this.root,'metal',0,1.10,front,9.7,.125,.14);
        for(const x of [-4.75,4.75]){
            this.box(this.root,'copper',x,2.4,front,.84,4.8,.82);
            this.box(this.root,'cream',x,3.94,front,1.08,.22,1.05);
            this.mesh(this.root,'bulb',this.ball,x,4.81,front).scale.set(.23,.27,.23);
        }
        this.box(this.root,'night',0,4.31,front,9.8,.92,.46);
        surface.sign('LANTERN PIER • ADVENTURE PARK',0,4.33,front+.29,0,9.3);
        this.box(this.root,'cream',7.1,1.47,front+2.1,3.9,2.94,2.3);
        this.box(this.root,'teal',7.1,3.05,front+2.1,4.26,.25,2.73);
        this.box(this.root,'night',7.1,1.68,front+3.28,2.63,.98,.045);
        this.box(this.root,'wood',7.1,1.14,front+3.28,2.94,.10,.33);
        surface.sign('TICKETS · E',7.1,2.57,front+3.32,0,3.2);
        colliders(7.1,1.5,front+2.1,3.9,3,2.3);
        this.ticketPoint=this.at(7.1,1.42,front+3.48);
        for(const x of [-96,-74,-52,-32,-16,16,34,55,73,95]){
            for(const edge of [front-7,back+3]){
                surface.lamp(x,edge);
                const sx=x+(edge<z?1.8:-1.8);
                surface.box('grass',sx,.18,edge,2.3,.36,1.9);
                for(let i=0;i<4;i++)surface.crowns.push({x:sx+Math.sin(i*3)*.68,y:1+i*.36,z:edge+Math.cos(i*3)*.64,
                    sx:1.06,sy:.8,sz:.91,color:i%2?'tree':'treeLight',angle:i});
            }
        }
        for(const x of [-158,-141,-123,-108,109,129,145,162]){
            surface.lamp(x,front-3.3);
            surface.lamp(x,back+2.6);
        }
        this.food=this.at(16.0,1.3,z+6.8);
        this.box(this.root,'cream',16,1.37,z+5.55,7.3,2.74,2.5);
        this.box(this.root,'night',16,1.75,z+6.816,6.45,1.09,.045);
        for(let i=0;i<12;i++)this.box(this.root,i%2?'scarlet':'cream',12.25+i*.68,2.71,z+6.12,.69,.32,2.6);
        this.box(this.root,'wood',16,1.22,z+6.93,6.65,.12,.42);
        surface.sign('PIER SNACKS',16,3.25,z+6.88,0,5.5);colliders(16,1.38,z+5.55,7.3,2.76,2.5);
        for(const [px,pz] of [[13,z+9.5],[21,z+10],[-6,z+8]]){
            this.box(this.root,'metal',px,.36,pz,.18,.71,.22);
            this.mesh(this.root,'wood',new THREE.CylinderGeometry(1.08,1.08,.09,18),px,.75,pz);
            for(const side of [-1,1]){
                this.box(this.root,'wood',px+side*1.13,.47,pz,.52,.11,1.12);
                this.box(this.root,'night',px+side*1.13,.22,pz,.09,.44,.92);
            }
        }
    }

    makePlaza() {
        const x=0,z=-139.8,g=this.root;
        this.surface.box('walk',x,.073,z,13,.115,17.3);
        const fountain=new THREE.Group();g.add(fountain);
        const basin=new THREE.CylinderGeometry(3.02,3.17,.53,36),pool=new THREE.CylinderGeometry(2.76,2.76,.035,36);
        this.mesh(fountain,'pavement',basin,x,.27,z);
        this.mesh(fountain,'water',pool,x,.54,z);
        const coping=this.mesh(fountain,'cream',new THREE.TorusGeometry(2.88,.15,8,40),x,.59,z);
        coping.rotation.x=-Math.PI/2;
        this.mesh(fountain,'copper',new THREE.CylinderGeometry(.22,.48,.82,18),x,.85,z);
        this.mesh(fountain,'copper',new THREE.CylinderGeometry(.88,.29,.22,20),x,1.33,z);
        const collider=this.surface.garden.collider(x,.41,z,5.45,.8,5.45);
        this.surface.registerImpactObject(fountain,'Fountain',[collider]);
        const count=48,geometry=new THREE.SphereGeometry(.075,6,5);
        this.spray=new THREE.InstancedMesh(geometry,this.m.white,count);fountain.add(this.spray);
        this.spray.frustumCulled=false;this.waterTime=0;this.fountainPose=new THREE.Object3D();
        this.updateFountain(0);

        for(const [px,pz] of [[-15,-132],[16,-132],[-25,-156],[11,-159],[63,-134],[92,-164]]){
            this.surface.box('walk',px,.075,pz,7.65,.145,6.2);
            const canopy=this.mesh(g,'teal',new THREE.ConeGeometry(3.7,.85,8),px,3.08,pz);
            canopy.rotation.y=Math.PI/8;canopy.scale.z=.8;
            for(const side of [-1,1]){
                for(const end of [-1,1])this.box(g,'copper',px+side*2.45,1.44,pz+end*1.67,.12,2.86,.12);
                this.box(g,'wood',px+side*1.21,.54,pz,.54,.13,2.26);
                for(const offset of [-.81,.81])this.box(g,'night',px+side*1.21,.26,pz+offset,.39,.51,.11);
            }
        }
        for(const [px,pz] of [[-89,-128],[-65,-130],[-49,-161],[-31,-125],[25,-129],[35,-164],
            [53,-138],[56,-163],[72,-160],[79,-127],[99,-131],[102,-161]]){
            this.surface.box('grass',px,.20,pz,3.75,.4,2.95);
            this.surface.box('bark',px,1.22,pz,.29,1.94,.29,true);
            for(let i=0;i<5;i++)this.surface.crowns.push({
                x:px+Math.sin(i*2.4)*.67,y:2.52+(i%3)*.38,z:pz+Math.cos(i*2.4)*.59,
                sx:.94+i*.06,sy:1.19-i*.10,sz:.94+i*.04,color:i%2?'treeLight':'tree',angle:i*.77
            });
            for(let i=0;i<7;i++){
                const pos=px+Math.cos(i*.96)*1.33,depth=pz+Math.sin(i*.96)*.98;
                this.mesh(g,i%2?'scarlet':'cream',this.ball,pos,.48,depth).scale.set(.12,.095,.12);
            }
        }
    }

    updateFountain(dt) {
        this.waterTime=(this.waterTime+dt)%60;
        const pose=this.fountainPose;
        for(let i=0;i<this.spray.count;i++){
            const angle=(i%12)*Math.PI/6,t=(i/this.spray.count+this.waterTime*.85)%1,radius=.44+t*1.96;
            pose.position.set(Math.cos(angle)*radius,1.38+(1.68-1.68*t)*t-.80*t*t,Math.sin(angle)*radius-139.8);
            pose.scale.set(.77,.78+t*.7,.77);pose.updateMatrix();this.spray.setMatrixAt(i,pose.matrix);
        }
        this.spray.instanceMatrix.needsUpdate=true;
    }

    coaster() {
        const x=-57,z=-148,station=this.at(-96,1.7,-139),g=this.root;
        const controls=[
            [-91,1.2,-140],[-78,1.5,-140],[-63,5,-141],[-51,13,-145],[-36,19,-152],
            [-13,13,-158],[0,4,-150],[-12,2.6,-136],[-31,7,-136],[-45,13,-144],
            [-55,9,-158],[-71,4,-162],[-88,2.7,-157],[-99,2,-149],[-99,1.3,-143]
        ].map(v=>this.at(...v));
        const route=new THREE.CatmullRomCurve3(controls,true,'centripetal');
        const segments=220;
        for(const side of [-1,1]){
            const points=[];
            for(let i=0;i<=segments;i++){
                const t=i/segments,p=route.getPointAt(t),dir=route.getTangentAt(t);
                p.addScaledVector(new THREE.Vector3(-dir.z,0,dir.x).normalize(),side*.64);points.push(p);
            }
            this.mesh(g,side>0?'scarlet':'cream',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),segments,.11,7,false),0,0,0);
        }
        const ties=new THREE.InstancedMesh(this.meshes,this.m.night,178),pose=new THREE.Object3D();
        for(let i=0;i<178;i++){
            const t=i/178,p=route.getPointAt(t),dir=route.getTangentAt(t);
            pose.position.copy(p).add(new THREE.Vector3(0,-.15,0));pose.rotation.y=Math.atan2(dir.x,dir.z);
            pose.scale.set(1.55,.135,.19);pose.updateMatrix();ties.setMatrixAt(i,pose.matrix);
            if(i%6===1){
                for(const s of [-1,1]){
                    const foot=p.clone().add(new THREE.Vector3(s*1.45,-p.y,0));
                    this.beam(g,'metal',foot,p.clone().add(new THREE.Vector3(s*.53,-.2,0)),.16);
                    this.box(g,'pavement',foot.x,.13,foot.z,.58,.25,.56);
                }
            }
        }
        g.add(ties);
        this.box(g,'pavement',station.x,.41,station.z,7.0,.80,4.2);
        this.box(g,'copper',station.x,3.42,station.z,7.8,.22,4.8);
        for(const x of [-3.3,3.3])for(const z of [-1.9,1.9])this.box(g,'night',station.x+x,1.93,station.z+z,.16,2.99,.16);
        this.surface.sign('SKYLINE COASTER',station.x,3.57,station.z+2.39,0,6.0);
        const train=[];
        for(let i=0;i<3;i++){
            const car=new THREE.Group();g.add(car);
            this.box(car,i===0?'scarlet':'teal',0,.21,0,1.23,.47,1.39);
            for(const side of [-1,1]){
                this.box(car,'night',side*.32,.52,-.14,.37,.26,.59);
                this.box(car,'night',side*.32,.78,-.37,.35,.62,.16);
                this.box(car,'brass',side*.31,.71,.28,.575,.073,.082);
            }
            train.push(car);
        }
        this.rides.push({id:'coaster',name:'Skyline Coaster',point:station,exit:this.at(-95,2,-135.7),clock:0,
            duration:29,camera:train[0],step:(elapsed,dt,active)=>{
                const lap=(elapsed/29)%1;
                // The crest slows the train. Descents accelerate into the banked turns.
                const path=(lap+.076*Math.sin(lap*2*Math.PI*-1))%1;
                for(const [i,car] of train.entries()){
                    const t=(1+path-i*.009)%1,p=route.getPointAt(t),heading=route.getTangentAt(t);
                    const next=route.getTangentAt((t+.009)%1);
                    car.position.copy(p);
                    car.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),heading.normalize());
                    car.rotateZ(THREE.MathUtils.clamp((heading.x*next.z-heading.z*next.x)*8,-.49,.49));
                }
            }});
    }

    ferrisWheel() {
        const center=this.at(40,12.6,-154),radius=11.75,g=this.root,hub=new THREE.Group();g.add(hub);hub.position.copy(center);
        for(const s of [-1,1]){
            for(const x of [-5.0,5.0])this.beam(g,'metal',center.clone().add(new THREE.Vector3(x,-12.5,s*2.2)),
                center.clone().add(new THREE.Vector3(0,0,s*1.45)),.35);
            const rim=this.mesh(hub,'copper',new THREE.TorusGeometry(radius,.14,8,96),0,0,s*.68);
            const inner=this.mesh(hub,'cream',new THREE.TorusGeometry(radius-.55,.09,6,84),0,0,s*.68);
        }
        const cabins=[];
        for(let i=0;i<12;i++){
            const phase=i*Math.PI/6,x=Math.sin(phase)*radius,y=-Math.cos(phase)*radius;
            this.beam(hub,'metal',this.at(0,0,0),this.at(x,y,0),.11);
            const joint=new THREE.Group();joint.position.set(x,y,0);hub.add(joint);
            const color=['teal','scarlet','purple','blue'][i%4];
            this.box(joint,color,0,-.62,0,1.55,.57,1.34);
            this.box(joint,'cream',0,.45,0,1.64,.14,1.50);
            for(const s of [-1,1]){
                this.box(joint,'metal',s*.65,-.02,0,.06,.98,.064);
                this.box(joint,'metal',s*.65,-.02,.60,.06,.98,.064);
            }
            this.box(joint,'night',0,-.31,-.45,1.38,.15,.48);
            this.mesh(hub,'bulb',this.ball,x,y,.74).scale.setScalar(.14);
            cabins.push(joint);
        }
        this.box(g,'pavement',40,.28,-150.9,9.6,.55,4.5);
        this.surface.sign('LANTERN WHEEL',40,2.29,-148.47,0,6.2);
        this.rides.push({id:'wheel',name:'Lantern Wheel',point:this.at(40,1.65,-150),exit:this.at(40,2,-148),
            clock:0,duration:41,camera:cabins[0],step:t=>{
                hub.rotation.z=t/41*2*Math.PI;
                for(const car of cabins)car.rotation.z=-hub.rotation.z;
            }});
    }

    spinner() {
        const x=66,z=-152,g=this.root,group=new THREE.Group();group.position.set(x,1.45,z);g.add(group);
        this.mesh(g,'pavement',new THREE.CylinderGeometry(6.15,6.45,.53,48),x,.26,z);
        this.mesh(g,'scarlet',new THREE.CylinderGeometry(.54,.98,2.46,22),x,1.68,z);
        this.mesh(group,'cream',new THREE.CylinderGeometry(1.18,1.57,.38,24),0,.68,0);
        const seats=[];
        for(let i=0;i<7;i++){
            const a=i*Math.PI*2/7,p=this.at(Math.sin(a)*4.77,.31,Math.cos(a)*4.77);
            this.beam(group,'metal',this.at(0,.61,0),p,.17);
            const seat=new THREE.Group();seat.position.copy(p);seat.rotation.y=a+Math.PI/2;group.add(seat);
            this.box(seat,['teal','purple','scarlet'][i%3],0,-.18,0,1.16,.43,1.34);
            this.box(seat,'cream',0,.17,-.54,1.04,.73,.17);this.box(seat,'brass',0,.22,.49,1.03,.069,.083);
            this.mesh(seat,'bulb',this.ball,.49,.24,.51).scale.setScalar(.11);seats.push(seat);
        }
        this.surface.sign('WHIRLIGIG',x,1.66,z+6.48,0,4.7);
        this.rides.push({id:'spin',name:'Whirligig',point:this.at(x,1.5,z+6.3),exit:this.at(x,2,z+7.7),
            clock:0,duration:21,camera:seats[0],step:t=>{
                group.rotation.y=t*.93;group.rotation.z=Math.sin(t*.74)*.119;
                for(const [i,seat] of seats.entries())seat.rotation.y=i*Math.PI*2/7+Math.PI/2-t*.47;
            }});
    }

    carousel() {
        const x=91,z=-151,g=this.root,group=new THREE.Group();group.position.set(x,.62,z);g.add(group);
        this.mesh(g,'copper',new THREE.CylinderGeometry(6.7,7.0,.54,50),x,.27,z);
        this.mesh(group,'cream',new THREE.CylinderGeometry(6.48,6.48,.23,48),0,.02,0);
        this.mesh(g,'scarlet',new THREE.ConeGeometry(6.9,2.15,50),x,4.69,z);
        this.mesh(g,'cream',new THREE.CylinderGeometry(6.88,6.83,.23,50),x,3.70,z);
        this.mesh(g,'brass',this.ball,x,5.84,z).scale.set(.27,.46,.27);
        const seats=[];
        for(let i=0;i<9;i++){
            const a=i*Math.PI*2/9,x1=Math.sin(a)*4.45,z1=Math.cos(a)*4.45;
            this.beam(group,'brass',this.at(x1,.18,z1),this.at(x1,3.12,z1),.08);
            const horse=new THREE.Group();horse.position.set(x1,.89,z1);horse.rotation.y=a+Math.PI/2;group.add(horse);
            const color=['cream','wood','white'][i%3];
            this.mesh(horse,color,this.ball,0,0,0).scale.set(.26,.32,.56);
            this.mesh(horse,color,this.ball,0,.26,.42).scale.set(.18,.33,.24);
            this.mesh(horse,color,this.ball,0,.46,.54).scale.set(.22,.17,.28);
            for(const s of [-1,1])for(const end of [-1,1]){
                const leg=this.mesh(horse,color,this.ball,s*.17,-.37,end*.31);
                leg.scale.set(.077,.29,.085);leg.rotation.x=s*end*.29;
            }
            this.box(horse,'scarlet',0,.27,-.04,.39,.095,.44);
            const seat=new THREE.Group();seat.position.y=.30;horse.add(seat);seats.push({horse,seat});
        }
        for(let i=0;i<36;i++){
            const a=i*Math.PI*2/36;
            this.mesh(g,'bulb',this.ball,x+Math.sin(a)*6.7,3.70,z+Math.cos(a)*6.7).scale.setScalar(.116);
        }
        this.surface.sign('HARBOR CAROUSEL',x,1.68,z+7.04,0,5.6);
        this.rides.push({id:'carousel',name:'Harbor Carousel',point:this.at(x,1.5,z+7.15),exit:this.at(x,2,z+8.38),
            clock:0,duration:23,camera:seats[0].seat,step:t=>{
                group.rotation.y=t*.48;
                for(const [i,{horse}] of seats.entries())horse.position.y=.89+.26*Math.sin(t*2.6+i*.7);
            }});
    }

    connect(neighborhood) {
        this.n=neighborhood;this.city=neighborhood.city;this.market=this.city.market;
        const rigs=this.city.residents;
        const colors=[0x508e98,0xa06a54,0x916d97,0xe0b080,0x7d9466,0x667fbd];
        const routes=[
            [[-96,-143],[-83,-143],[-83,-147],[-96,-147]],
            [[-75,-144],[-38,-144],[-38,-147],[-75,-147]],
            [[-10,-146],[-4,-146],[-4,-133],[-10,-133]],
            [[5,-146],[10,-146],[10,-132],[5,-132]],
            [[24,-144],[48,-144],[48,-146],[24,-146]],
            [[66,-144],[97,-144],[97,-147],[66,-147]],
            [[105,-148],[122,-148],[122,-134],[105,-134]],
            [[133,-144],[156,-144],[156,-141],[133,-141]],
            [[-161,-129],[-127,-129],[-127,-133],[-161,-133]],
            [[-137,-148],[-104,-148],[-104,-144],[-137,-144]]
        ];
        this.guests=routes.flatMap((steps,i)=>[0,1].map(j=>{
            const index=i*2+j,person=rigs.person([0xc69066,0x926347,0xdbab8c][index%3],0x43342f,colors[index%6],j?1.61:1.78,index+71);
            const route=steps.map(([x,z])=>this.at(x,.14,z+j*.6));
            person.root.position.copy(route[j*2]).lerp(route[j*2+1],.26+.1*(i%3));
            this.root.add(person.root);return {person,route,next:j*2+1,pause:0};
        }));
        for(const [i,ride] of this.rides.entries()){
            const x=ride.point.x+.86,z=ride.point.z+.29;
            ride.line=Array.from({length:3+i%3},(_,j)=>{
                const person=neighborhood.residents.makePerson(150+i*5+j,j===2&&i%3===0);
                this.root.add(person.root);
                person.root.position.set(x+.62*(j%2),.15,z+.70*j);
                person.root.rotation.y=Math.PI;
                return {person,spot:person.root.position.clone()};
            });
            for(const side of [-1,1]){
                for(let j=0;j<=3;j++){
                    const px=x+.31+side*.72,pz=z-.2+j*1.0;
                    this.box(this.root,'brass',px,.47,pz,.055,.82,.055);
                    this.box(this.root,'night',px,.075,pz,.21,.055,.21);
                }
                this.box(this.root,'copper',x+.31+side*.72,.78,z+1.3,.038,.045,3);
            }
        }
        this.life.connect(neighborhood);
        this.modal=document.createElement('div');this.modal.className='home-shop-modal park-modal';this.modal.hidden=true;
        this.modal.innerHTML='<section class="home-shop-panel" role="dialog" aria-modal="true" aria-labelledby="park-title">'+
            '<button type="button" class="exploration-close" aria-label="Close ticket booth">×</button>'+
            '<h2 id="park-title">Lantern Pier tickets</h2><p>Admission includes all '+this.rides.length+' rides.</p>'+
            '<div class="home-shop-products"><button type="button" data-ticket="visit"><strong>Single visit</strong><span></span></button>'+
            '<button type="button" data-ticket="pass"><strong>Lifetime pass</strong><span></span></button></div>'+
            '<p class="home-shop-status" role="status"></p></section>';
        this.n.display.append(this.modal);this.feedback=this.modal.querySelector('[role=status]');
        this.modal.querySelector('.exploration-close').onclick=()=>this.close(true);
        for(const button of this.modal.querySelectorAll('[data-ticket]'))button.onclick=()=>this.buy(button.dataset.ticket);
        this.n.menus.park=this;
        document.addEventListener('keydown',event=>{
            if(this.open&&event.code==='Escape'){
                event.preventDefault();event.stopImmediatePropagation();this.close(false);
            }
        },true);
    }

    get open(){return Boolean(this.modal&&!this.modal.hidden);}
    get admitted(){return this.pass||this.visit||Boolean(this.city?.admin?.enabled);}

    show() {
        if(this.pass){this.city.notice('Lantern Pier','Your lifetime pass is active.');return;}
        this.n.menus.closeOtherPanels();this.n.stopMovement();this.n.controls.unlock();this.modal.hidden=false;
        for(const [type,cents] of [['visit',500],['pass',5000]]){
            const button=this.modal.querySelector('[data-ticket="'+type+'"]');
            button.querySelector('span').textContent=this.market.money(this.market.price(cents));
            button.disabled=type==='visit'&&this.visit;
        }
        this.feedback.textContent=this.visit?'Your single visit is active.':'';
        this.modal.querySelector('button').focus();
    }

    close(relock=false) {
        if(!this.open)return;
        this.modal.hidden=true;document.activeElement?.blur();
        if(relock)this.n.controls.lock();
    }

    buy(type) {
        const pass=type==='pass',price=pass?5000:500;
        if(this.pass||!pass&&this.visit)return false;
        if(!this.market.spend(price)){this.feedback.textContent='You need '+this.market.money(price)+' for this ticket.';return false;}
        if(pass)this.pass=true;
        else this.visit=true;
        this.close(true);this.syncGate();
        this.city.notice('Lantern Pier','Your '+(pass?'lifetime pass':'single visit')+' is ready. Enjoy the rides.');
        window.activeNurseryGame?.persistence?.save();return true;
    }

    inside(p){return p.x>this.minX&&p.x<this.maxX&&p.z<this.front&&p.z>this.back;}

    limitEntry(previous,position) {
        if(!this.admitted&&this.inside(position)&&!this.inside(previous))position.copy(previous);
    }

    syncGate() {
        if(this.admitted)this.gate.makeEmpty();else this.gate.copy(this.gateClosed);
        this.gateMesh.visible=!this.admitted;
    }

    targets(add) {
        add(this.ticketPoint,'park-ticket','E · Lantern Pier tickets',3.15);
        add(this.gatePoint,'park-ticket',this.admitted?'Lantern Pier entrance':'E · Tickets for Lantern Pier',3.2);
        for(const ride of this.rides)add(ride.point,'park-ride',this.queue?.ride===ride?'E · Leave the line':'E · Join the line for '+ride.name,3.65,ride);
    }

    interact(kind,ride) {
        if(kind==='park-ticket')return this.show();
        if(!this.admitted){this.city.notice('Lantern Pier','Pick up a ticket at the entrance.');return;}
        if(this.queue?.ride===ride){this.leave();return;}
        this.n.stopMovement();this.queue={ride,ready:performance.now()+1700+ride.line.length*380};
        this.city.notice(ride.name,'The line is moving. Stay near the entrance.',3500);
    }

    board(ride){
        this.queue=null;
        this.n.stopMovement();ride.clock=0;this.riding=ride;
        this.city.notice(ride.name,'Ride starting. Press E to get off.');
    }

    leave() {
        this.queue=null;
        if(!this.riding)return;
        const ride=this.riding;this.riding=null;
        this.city.camera.position.copy(ride.exit);
        this.city.camera.up.set(0,1,0);
        this.city.camera.lookAt(ride.point.clone().setY(2.0));
        this.n.stopMovement();
    }

    update(dt,active) {
        this.syncGate();
        const camera=this.city.camera,driving=this.n.driving;
        const inside=active&&this.inside(driving.driving?driving.position:camera.position);
        if(this.wasInside&&!inside&&!this.pass)this.visit=false;
        this.wasInside=inside;
        if(!active)return;
        const now=performance.now(),rigs=this.city.residents;
        const night=(this.city.atmosphere.state?.daylight??1)<.23;
        this.life.update(dt,now,camera,night);
        if(this.queue){
            const {ride,ready}=this.queue;
            if(!this.admitted||driving.driving||camera.position.distanceToSquared(ride.point)>31)this.queue=null;
            else if(now>=ready)this.board(ride);
        }
        if(camera.position.z<-100){
            this.updateFountain(dt);
            for(const [i,guest] of this.guests.entries()){
                const {person,route}=guest;
                person.root.visible=!night||i<2;
                if(!person.root.visible)continue;
                if(now<guest.pause){rigs.animate(person,false,dt,now);continue;}
                if(rigs.walk(person,route[guest.next],dt,now,driving.parkedBox)){
                    guest.next=(guest.next+1)%route.length;guest.pause=now+550+Math.random()*2500;
                }
            }
        }
        for(const ride of this.rides){
            const owner=this.riding===ride;
            const near=camera.position.distanceToSquared(ride.point)<72*72;
            for(const [i,{person,spot}] of ride.line.entries()){
                person.root.visible=near&&!night;
                if(!person.root.visible)continue;
                const step=.36*Math.max(0,Math.sin(now*.0013+i*.83));
                const offset=this.queue?.ride===ride?step+.18:step;
                const difference=spot.z-offset-person.root.position.z;
                if(!person.root.userData.adminPinned)person.root.position.z+=THREE.MathUtils.clamp(difference,-dt*.55,dt*.55);
                rigs.animate(person,!person.root.userData.adminPinned&&Math.abs(difference)>.025,dt,now);
            }
            if(!owner&&!near)continue;
            if(owner||(ride.id!=='coaster'&&ride.idle!==false))ride.clock=(ride.clock+dt)%(owner?1e9:12000);
            ride.step(ride.clock,dt,owner);
            if(!owner)continue;
            if(ride.clock>=ride.duration){this.leave();continue;}
            ride.camera.updateWorldMatrix(true,false);
            const here=ride.camera.localToWorld(new THREE.Vector3(0,.98,-.06));
            const look=ride.camera.localToWorld(new THREE.Vector3(0,.52,ride.id==='wheel'?12:7));
            camera.position.copy(here);camera.up.set(0,1,0).applyQuaternion(ride.camera.getWorldQuaternion(new THREE.Quaternion()));camera.lookAt(look);
        }
    }

    snapshot(){return {pass:this.pass,visit:this.visit,inside:this.wasInside};}
    restore(state){Object.assign(this,{pass:Boolean(state?.pass),visit:Boolean(state?.visit),wasInside:Boolean(state?.inside)});this.syncGate();}
}
