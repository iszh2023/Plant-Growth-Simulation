class ParkAttractions {
    constructor(park){
        this.park=park;
        this.g=park.root;
        this.a=(x,y,z)=>new THREE.Vector3(x,y,z);
        park.m.neonPink=new THREE.MeshBasicMaterial({color:0xee75c9});
        park.m.neonBlue=new THREE.MeshBasicMaterial({color:0x74d7ef});
        park.m.darkRide=new THREE.MeshBasicMaterial({color:0x16192b,side:THREE.DoubleSide});
        park.m.darkFloor=new THREE.MeshBasicMaterial({color:0x252942,side:THREE.DoubleSide});
        this.woodCoaster();
        this.loopCoaster();
        this.dropTower();
        this.waveSwing();
        this.twister();
        this.kidsTrain();
        this.darkRide();
        this.compactCoaster('comet','Copper Comet',25,-156,6.0,7.0,8.6,['scarlet','copper']);
        this.compactCoaster('splash','Harbor Dash',79,-140,4.9,4.3,5.7,['teal','blue']);
        this.compactCoaster('switchback','Pier Switchback',109,-155,4.9,5.3,7.2,['purple','cream']);
    }

    compactCoaster(id,name,x,z,rx,rz,height,colors){
        const p=this.park,front=z+rz;
        const route=new THREE.CatmullRomCurve3([
            [-.55,1.35,1],[.45,1.35,1],[.83,height*.55,.59],[1,height,-.02],
            [.66,height*.67,-.91],[-.06,2.3,-1],[-.84,3.4,-.70],[-1,2.9,.15]
        ].map(([dx,y,dz])=>this.a(x+dx*rx,y,z+dz*rz)),true,'centripetal');
        this.rails(route,76);
        const train=this.train(route,colors);
        train.pose(0);
        p.box(this.g,'night',x,.34,front+.05,3.2,.68,1.68);
        p.surface.garden.collider(x,.34,front+.05,3.2,.68,1.68);
        p.box(this.g,'cream',x,3.16,front+.17,4.1,.16,1.98);
        this.entrance(id,name,x,front+1.5,22,train.camera,t=>train.pose((t/22)%1),{idle:false});
    }

    entrance(id,name,x,z,duration,camera,step,extra={}){
        const p=this.park;
        if(!extra.facade)p.surface.sign(name.toUpperCase(),x,2.25,z-.4,0,Math.min(7.8,name.length*.42));
        p.rides.push({id,name,point:this.a(x,1.5,z),exit:this.a(x,2,z+2.1),
            duration,camera,clock:0,step,...extra});
    }

    train(route,colors,g=this.g,orient=null){
        const p=this.park;
        const cars=colors.map((color,i)=>{
            const car=new THREE.Group();g.add(car);
            p.box(car,color,0,.19,0,1.42,.42,1.69);
            for(const side of [-1,1]){
                p.box(car,'night',side*.36,.45,-.23,.58,.23,.75);
                p.box(car,'cream',side*.36,.81,-.52,.59,.58,.102);
                p.box(car,'metal',side*.46,.55,.17,.09,.084,.36);
                p.box(car,'brass',side*.33,.63,.50,.56,.078,.072);
            }
            if(i===0)for(const side of [-1,1])p.mesh(car,'bulb',p.ball,side*.51,.30,.85).scale.set(.105,.105,.035);
            return car;
        });
        return {camera:cars[0],pose:(progress,closed=true)=>{
            cars.forEach((car,i)=>{
                const raw=progress-i*.022,t=closed?(1+raw)%1:THREE.MathUtils.clamp(raw,0,1);
                const point=route.getPointAt(t),forward=route.getTangentAt(t).normalize();
                car.position.copy(point);
                if(orient){
                    car.up.copy(orient(point,forward));
                    car.lookAt(point.clone().add(forward));
                } else car.quaternion.setFromUnitVectors(this.a(0,0,1),forward);
            });
        }};
    }

    rails(route,count,wood=false,g=this.g){
        const p=this.park;
        for(const side of [-1,1]){
            const points=[];
            for(let i=0;i<=count;i++){
                const t=i/count,point=route.getPointAt(t),tangent=route.getTangentAt(t);
                const lateral=this.a(tangent.z,0,-tangent.x).normalize();
                if(lateral.lengthSq()<.01)lateral.set(0,0,1);
                point.addScaledVector(lateral,side*.69);points.push(point);
            }
            p.mesh(g,wood?'cream':side>0?'scarlet':'teal',
                new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),count,.102,7,false),0,0,0);
        }
        const ties=new THREE.InstancedMesh(p.meshes,p.m[wood?'wood':'night'],count),pose=new THREE.Object3D();
        for(let i=0;i<count;i++){
            const t=i/count,point=route.getPointAt(t),forward=route.getTangentAt(t);
            pose.position.copy(point).y-=.12;
            pose.quaternion.setFromUnitVectors(this.a(0,0,1),forward.normalize());
            pose.scale.set(1.6,.15,.19);pose.updateMatrix();ties.setMatrixAt(i,pose.matrix);
            if(i%7!==0||point.y<1.13||(!wood&&forward.y>.75))continue;
            for(const sign of [-1,1]){
                const foot=point.clone().add(this.a(sign*1.03,-point.y,0));
                p.beam(g,wood?'wood':'metal',foot,point.clone().add(this.a(sign*.55,-.2,0)),wood?.19:.16);
                if(wood){
                    p.beam(g,'wood',foot.clone().setY(.5),point.clone().add(this.a(-sign*.56,-.25,0)),.14);
                    p.beam(g,'wood',foot.clone().setY(point.y*.57),point.clone().add(this.a(-sign*1.03,-point.y*.43,0)),.19);
                }
            }
        }
        g.add(ties);
    }

    woodCoaster(){
        const p=this.park,route=new THREE.CatmullRomCurve3([
            [-159,1.45,-135],[-150,2,-134],[-140,7,-135],[-131,13,-142],
            [-130,7,-153],[-146,2,-157],[-160,7,-151],[-164,3,-142]
        ].map(v=>this.a(...v)),true,'centripetal');
        this.rails(route,111,true);
        const train=this.train(route,['wood','copper','cream']);
        p.box(this.g,'wood',-158,.36,-132.8,9.2,.72,4.8);
        p.box(this.g,'cream',-158,3.11,-133.05,9.5,.22,4.6);
        for(const side of [-1,1])p.box(this.g,'wood',-158+side*4.34,1.62,-132.7,.21,3.12,.24);
        this.entrance('timber','Timber Run',-158,-130.0,24,train.camera,t=>train.pose((t/24)%1),{idle:false});
        train.pose(0);
    }

    loopCoaster(){
        const p=this.park,x=-114,z=-154,r=5.2,points=[
            this.a(x-1,1.3,z+10),this.a(x-4.8,1.4,z+5),this.a(x-4,2,z+.8)
        ];
        for(let i=0;i<=24;i++){
            const a=i*Math.PI*2/24;
            points.push(this.a(x-3.8+i*.29,1.6+r-r*Math.cos(a),z-r*Math.sin(a)));
        }
        points.push(this.a(x+4.1,2.1,z-3.7),this.a(x+5.3,2.4,z-7.3),this.a(x+8,4.5,z-6.2),
            this.a(x+10,3.4,z-.9),this.a(x+8.2,1.5,z+7.4),this.a(x+3,1.3,z+11));
        const route=new THREE.CatmullRomCurve3(points,true,'centripetal');
        const rail=(sign)=>{
            const path=points.map(point=>point.clone().add(this.a(.69*sign,0,0)));
            p.mesh(this.g,sign>0?'scarlet':'blue',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path,true,'centripetal'),165,.11,8,true),0,0,0);
        };
        rail(-1);rail(1);
        for(const side of [-1,1])for(const off of [-1,1]){
            p.beam(this.g,'metal',this.a(x+side*5,0,z+off*4.6),this.a(x+side*.9,8,z+off*2.2),.27);
        }
        const train=this.train(route,['scarlet','blue'],this.g,(point,forward)=>{
            if(point.x<x-3.95||point.x>x+3.2||Math.abs(point.z-z)>r+.6)return this.a(0,1,0);
            return this.a(0,1.6+r-point.y,z-point.z).normalize();
        });
        p.box(this.g,'pavement',x,.32,z+11.0,7.3,.57,3.1);
        this.entrance('loop','The Loop',x,z+13.2,24,train.camera,t=>train.pose((t/24)%1),{idle:false});
        train.pose(0);
    }

    dropTower(){
        const p=this.park,x=160,z=-137,g=this.g;
        p.mesh(g,'pavement',new THREE.CylinderGeometry(4.3,4.55,.54,22),x,.27,z);
        for(const side of [-1,1])for(const end of [-1,1])
            p.box(g,'scarlet',x+side*.81,12.4,z+end*.84,.21,24.8,.23);
        for(let y=1.2;y<24;y+=2.75){
            for(const side of [-1,1]){
                p.box(g,'metal',x,y,z+side*.84,1.86,.18,.18);
                p.beam(g,'metal',this.a(x-.81,y,z+side*.84),this.a(x+.81,y+2.75,z+side*.84),.12);
                p.box(g,'metal',x+side*.81,y,z,.18,.17,1.86);
            }
        }
        p.mesh(g,'bulb',p.ball,x,25.04,z).scale.set(.35,.56,.35);
        const lift=new THREE.Group();g.add(lift);lift.position.set(x,1.12,z);
        const seats=[];
        for(let i=0;i<4;i++){
            const row=new THREE.Group();lift.add(row);row.rotation.y=i*Math.PI/2;
            p.box(row,'blue',0,.26,1.18,2.32,.42,.9);
            for(const s of [-1,0,1]){
                p.box(row,'night',s*.70,.61,1.02,.58,.80,.20);
                p.box(row,'brass',s*.7,.75,1.50,.48,.08,.08);
            }
            const camera=new THREE.Group();camera.position.z=1.29;row.add(camera);seats.push(camera);
        }
        this.entrance('drop','Cloud Drop',x,z+4.3,23,seats[0],t=>{
            const cycle=t%23;
            if(cycle<10.2)lift.position.y=THREE.MathUtils.lerp(1.12,22,THREE.MathUtils.smoothstep(cycle,0,10.2));
            else if(cycle<13)lift.position.y=22;
            else if(cycle<16)lift.position.y=22-19.6*((cycle-13)/3)**1.7;
            else lift.position.y=1.12+Math.max(0,1-(cycle-16)/4)*1.28*Math.abs(Math.cos((cycle-16)*3.1));
        });
    }

    waveSwing(){
        const p=this.park,x=151,z=-151,g=this.g,canopy=new THREE.Group();
        g.add(canopy);canopy.position.set(x,7.1,z);
        p.mesh(g,'pavement',new THREE.CylinderGeometry(6.1,6.45,.46,40),x,.23,z);
        p.mesh(g,'metal',new THREE.CylinderGeometry(.45,.59,7.6,20),x,3.8,z);
        p.mesh(canopy,'teal',new THREE.ConeGeometry(5.2,1.82,44),0,1.12,0);
        p.mesh(canopy,'cream',new THREE.CylinderGeometry(5.26,5.16,.24,44),0,.27,0);
        const riders=[];
        for(let i=0;i<10;i++){
            const angle=i*Math.PI*2/10,joint=new THREE.Group(),harness=new THREE.Group();
            canopy.add(joint);joint.rotation.y=angle;harness.position.set(0,0,4.02);joint.add(harness);
            for(const s of [-1,1])p.beam(harness,'brass',this.a(s*.28,0,0),this.a(s*.31,-4.83,0),.035);
            p.box(harness,i%2?'copper':'blue',0,-4.88,0,.70,.20,.66);
            p.box(harness,'cream',0,-4.56,-.23,.69,.56,.085);
            const camera=new THREE.Group();camera.position.set(0,-4.85,.12);
            harness.add(camera);riders.push(harness);harness.camera=camera;
            p.mesh(joint,'bulb',p.ball,0,.28,5.23).scale.setScalar(.13);
        }
        this.entrance('swing','Sky Swings',x,z+6.2,27,riders[0].camera,(t,dt,active)=>{
            const cycle=t%27,weight=active?Math.min(1,cycle/5,(27-cycle)/4):.74;
            canopy.rotation.y=t*.78;canopy.rotation.z=.07*Math.sin(t*.79)*weight;
            for(const [i,harness] of riders.entries())harness.rotation.x=-weight*(.51+.065*Math.sin(t*2+i*.45));
        });
    }

    twister(){
        const p=this.park,x=121,z=-143,g=this.g,main=new THREE.Group();g.add(main);main.position.set(x,.64,z);
        p.mesh(g,'scarlet',new THREE.CylinderGeometry(6.3,6.52,.41,32),x,.205,z);
        p.mesh(main,'cream',new THREE.CylinderGeometry(5.78,5.78,.23,32),0,0,0);
        const pods=[];
        for(let i=0;i<3;i++){
            const a=i*Math.PI*2/3,arm=new THREE.Group();arm.position.set(Math.cos(a)*3.1,.25,Math.sin(a)*3.1);main.add(arm);
            p.mesh(arm,'purple',new THREE.CylinderGeometry(1.88,1.82,.31,16),0,.11,0);
            const camera=new THREE.Group();camera.position.set(.32,.32,.75);arm.add(camera);pods.push({arm,camera});
            for(const s of [-1,1]){
                p.box(arm,'teal',s*.61,.38,.72,.86,.32,1.04);
                p.box(arm,'night',s*.61,.72,.28,.83,.50,.126);
                p.box(arm,'brass',s*.61,.59,1.13,.73,.079,.07);
            }
            p.mesh(arm,'bulb',p.ball,0,.79,0).scale.setScalar(.22);
        }
        this.entrance('twister','Copper Twister',x,z+6.04,22,pods[0].camera,t=>{
            main.rotation.y=t*.83;main.rotation.x=.10*Math.sin(t*1.4);
            for(const [i,{arm}] of pods.entries())arm.rotation.y=-t*(1.1+i*.15)+i*2.1+.38*Math.sin(t*2.2);
        });
    }

    kidsTrain(){
        const p=this.park,x=126,z=-159,g=this.g,route=new THREE.CatmullRomCurve3([
            [-4,0],[-2,-2.7],[2,-2.6],[4,-.2],[2,2.45],[-2,2.56]
        ].map(([dx,dz])=>this.a(x+dx,.39,z+dz)),true,'centripetal');
        this.rails(route,45);
        const train=this.train(route,['teal','cream']);
        p.mesh(g,'pavement',new THREE.CylinderGeometry(4.25,4.52,.17,30),x,.08,z);
        for(const dx of [-.83,.90])p.mesh(g,'green',p.ball,x+dx,.72,z).scale.set(.70,.92,.75);
        this.entrance('train','Tadpole Express',x,z+4.22,23,train.camera,t=>train.pose((t/15)%1));
    }

    darkRide(){
        const p=this.park,x=148,z=-164;
        const g=new THREE.Group();this.g.add(g);
        for(const s of [-1,1]){
            p.box(g,'darkRide',x+s*13.6,2.68,z,.22,5.4,8.34);
            p.box(g,'darkRide',x,2.68,z+s*4.16,27.3,5.4,.22);
            this.park.surface.garden.collider(x+s*13.60,2.68,z,.22,5.4,8.34);
            this.park.surface.garden.collider(x,2.68,z+s*4.16,27.3,5.4,.22);
        }
        p.box(g,'darkRide',x,5.43,z,27.4,.26,8.5);
        p.box(g,'darkFloor',x,.08,z,27.12,.16,8.2);
        p.box(g,'purple',x,4.98,z+4.33,27.68,.57,.39);
        p.mesh(g,'purple',new THREE.SphereGeometry(2.36,26,10,0,Math.PI*2,0,Math.PI*.50),
            x,5.54,z).scale.set(1,.61,.91);
        p.mesh(g,'neonBlue',p.ball,x,7.13,z).scale.set(.12,.27,.12);
        p.box(g,'blue',x,2.40,z+4.28,26.5,4.22,.25);
        for(let i=-5;i<=5;i++){
            p.box(g,'night',x+i*2.24,2.66,z+4.50,.16,4.91,.22);
            p.box(g,i%2?'neonBlue':'neonPink',x+i*2.24,3.93,z+4.64,.11,.67,.06);
        }
        p.box(g,'purple',x,1.23,z+4.59,4.12,2.46,.19);
        p.box(g,'metal',x,2.55,z+4.62,4.34,.22,.33);
        p.box(g,'neonBlue',x,1.20,z+4.70,.031,2.19,.02);
        p.box(g,'pavement',x,.115,z+5.01,7.28,.23,1.51);
        this.park.surface.sign('MIDNIGHT OBSERVATORY',x,3.29,z+4.65,0,7.45);
        const path=new THREE.CatmullRomCurve3([
            [-11,2],[-6,2.55],[-1,2.48],[5,2.12],[11,1.52],[11.7,-1.1],
            [7,-2.85],[1,-2.56],[-5,-2.6],[-11,-1.6],[-12.1,.15]
        ].map(([dx,dz])=>this.a(x+dx,.43,z+dz)),true,'centripetal');
        const train=this.train(path,['purple','blue'],g);
        const stars=new THREE.InstancedMesh(new THREE.SphereGeometry(.042,5,4),p.m.neonBlue,186),star=new THREE.Object3D();
        g.add(stars);
        for(let i=0;i<186;i++){
            star.position.set(x+Math.sin(i*727.9)*13.02,.42+(i%23)*.188,z+Math.cos(i*31)*3.99);
            star.scale.setScalar(i%7===0?2.0:1);star.updateMatrix();stars.setMatrixAt(i,star.matrix);
        }
        const planets=[];
        for(const [i,px] of [x-8.3,x-.5,x+8.7].entries()){
            const planet=new THREE.Group();g.add(planet);planet.position.set(px,2.50,z);
            p.mesh(planet,i===1?'neonPink':'neonBlue',p.ball,0,0,0).scale.setScalar(.62+i*.13);
            const ring=p.mesh(planet,'brass',new THREE.TorusGeometry(1.11,.038,7,32),0,0,0);
            ring.rotation.set(.67,0,.28+i*.4);planets.push(planet);
        }
        for(const px of [-9,-3,3,9])p.mesh(g,px<0?'neonBlue':'neonPink',
            new THREE.TorusGeometry(1.12,.057,8,30),x+px,1.72,z+2.21).rotation.y=Math.PI/2;
        const light=new THREE.PointLight(0x8466e7,.7,9);light.position.set(x,3.7,z);g.add(light);
        this.entrance('dark','Midnight Observatory',x,z+5.38,29,train.camera,t=>{
            train.pose((t/29)%1);
            light.intensity=.78+.48*Math.sin(t*2.1);
            planets.forEach((planet,i)=>{planet.rotation.y=t*(.9+i*.16);planet.position.y=2.57+.35*Math.sin(t*1.8+i);});
        },{idle:false,facade:true});
        train.pose(0);
    }
}

class ParkLife {
    constructor(park){
        this.park=park;this.root=park.root;
        this.benches=[];this.tables=[];this.guests=[];
        const spots=[[-148,-125.1],[-127,-163],[-81,-125.4],[-59,-126.6],[-43,-162.6],
            [-21,-126],[-1,-157],[31,-126],[70,-132.4],[139,-134.3]];
        const box=(...args)=>park.box(this.root,...args);
        for(const [i,[x,z]] of spots.entries()){
            const bench=new THREE.Group(),point=park.at(x,.25,z+.07);this.root.add(bench);
            park.box(bench,'wood',x,.48,z,2.45,.13,.62);
            park.box(bench,'wood',x,.78,z-.29,2.45,.41,.09);
            for(const side of [-1,1])park.box(bench,'metal',x+side*.94,.24,z,.14,.49,.52);
            const collider=park.surface.garden.collider(x,.35,z,2.45,.72,.64);
            park.surface.registerImpactObject(bench,'Bench',[collider],offset=>point.add(offset));
            this.benches.push({point,occupied:i===1||i===4||i===8});
        }
        park.surface.box('walk',45,.059,-130.3,18,.102,11.5);
        park.surface.sign('LANTERN PIER LUNCH GARDEN',44.9,2.98,-124.6,0,8.2);
        const disc=new THREE.CylinderGeometry(1.02,1.02,.12,21);
        const canopy=new THREE.ConeGeometry(1.78,.55,12);
        for(const [i,z] of [-133.5,-127.6].entries())for(const [j,x] of [39.7,45,50.3].entries()){
            const table=new THREE.Group();this.root.add(table);
            park.box(table,'metal',x,.91,z,.10,1.84,.10);
            park.mesh(table,'wood',disc,x,.83,z);
            park.mesh(table,(i+j)%2?'scarlet':'teal',canopy,x,2.63,z);
            park.box(table,'metal',x,1.97,z,.07,1.14,.07);
            const collider=park.surface.garden.collider(x,.43,z,1.53,.86,1.53);
            const point={x,z};
            park.surface.registerImpactObject(table,'Lunch table',[collider],offset=>{point.x+=offset.x;point.z+=offset.z;});
            for(const side of [-1,1]){
                const stool=new THREE.Group();this.root.add(stool);
                park.box(stool,'wood',x+side*1.42,.49,z,.55,.12,.55);
                park.box(stool,'metal',x+side*1.42,.21,z,.29,.42,.29);
                park.surface.registerImpactObject(stool,'Stool');
            }
            this.tables.push(point);
        }
        this.trash=[park.at(37.4,.12,-128),park.at(43.1,.12,-130.6),park.at(49.0,.12,-136),park.at(54.1,.12,-132)].map((point,i)=>{
            const mesh=box(i%2?'cream':'white',point.x,point.y+.025,point.z,.20,.061,.155);
            mesh.rotation.y=i*1.3;return {point,mesh,pickedAt:null};
        });
        box('night',53.8,.45,-126.1,.66,.90,.63);
    }

    connect(n){
        this.n=n;this.rig=n.city.residents;
        const person=(i,point)=>{
            const guest=n.residents.makePerson(i);
            this.root.add(guest.root);guest.root.position.copy(point);
            return guest;
        };
        const seat=(guest,food)=>{
            const elbow=guest.arms[1].elbow;
            const snack=this.park.box(elbow,food?'cream':'scarlet',0,-.24,.075,.115,.11,.11);
            snack.rotation.z=.25;
            this.guests.push({person:guest,eating:food,seated:true});
        };
        for(const [i,bench] of this.benches.entries())if(bench.occupied)seat(person(301+i,bench.point),i!==4);
        for(const [i,table] of this.tables.entries()){
            if(i===1||i===4)continue;
            const diner=person(321+i,this.park.at(table.x+1.42,.23,table.z));
            diner.root.rotation.y=-Math.PI/2;
            seat(diner,true);
        }
        const paths=[
            [[-87,-124.7],[-71,-124.7],[-70,-127],[-85,-127]],
            [[-38,-131],[-31,-131],[-30,-127],[-35,-127]],
            [[3.8,-125],[11,-125],[12,-127],[3.8,-127]],
            [[58.2,-132],[68,-132],[70,-128],[61,-128]],
            [[82,-126.4],[96,-126.4],[96,-128.1],[84,-128.1]],
            [[111,-128.4],[124,-128.4],[124,-130.7],[112,-130.7]],
            [[147,-125.4],[155,-125.4],[154,-127.2],[147,-127.2]]
        ];
        for(const [i,path] of paths.entries())for(const [j,offset] of [0,.78].entries()){
            const route=path.map(([x,z])=>this.park.at(x,.14,z-offset));
            const walker=person(341+i*2+j,route[j*2]);
            if((i+j)%3===0){
                const hand=walker.arms[1].elbow;
                this.park.box(hand,'cream',.08,.19,.1,.014,.91,.014);
                this.park.mesh(hand,i%2?'scarlet':'purple',this.park.ball,.08,.73,.1).scale.set(.19,.24,.19);
                this.guests.push({person:walker,route,next:j*2+1,balloon:true});
            } else this.guests.push({person:walker,route,next:j*2+1});
        }

        this.cleaner=person(365,this.park.at(37,.14,-128));
        this.grabber=new THREE.Group();this.cleaner.arms[1].elbow.add(this.grabber);
        this.grabber.position.set(.06,-.24,.03);
        this.park.box(this.grabber,'metal',0,-.49,0,.042,1.02,.046);
        this.park.box(this.grabber,'night',0,.04,0,.087,.18,.09);
        this.jaws=[-1,1].map(side=>{
            const joint=new THREE.Group();joint.position.set(side*.033,-1.00,0);this.grabber.add(joint);
            this.park.box(joint,'metal',side*.03,-.067,0,.035,.146,.055);
            return joint;
        });
        this.route=[
            [36.8,-127],[37.4,-128],[37.5,-130.6],[43.1,-130.6],[47.7,-130.7],
            [47.5,-136],[49,-136],[53.1,-135.8],[54.1,-132],[54,-125.7],[36.8,-125.1]
        ].map(([x,z])=>this.park.at(x,.14,z));
        this.cleaning=null;this.cleanerStep=0;
    }

    update(dt,now,camera,night){
        for(const [i,guest] of this.guests.entries()){
            const p=guest.person;
            p.root.visible=(!night||i%19===0)&&p.root.position.distanceToSquared(camera.position)<58*58;
            if(!p.root.visible||p.root.userData.adminPinned)continue;
            if(guest.seated){
                this.rig.animate(p,false,dt,now);
                for(const {hip,knee} of p.legs){hip.rotation.x=-1.42;knee.rotation.x=1.37;}
                p.arms[1].arm.rotation.x=-.52;
                p.arms[1].elbow.rotation.x=guest.eating?-1.27+Math.sin(now*.002+i)*.45:-.85;
                p.head.rotation.y=Math.sin(now*.002+i)*.28;
            } else {
                if(this.rig.walk(p,guest.route[guest.next],dt,now,this.n.driving.parkedBox))guest.next=(guest.next+1)%guest.route.length;
                if(guest.balloon){p.arms[1].arm.rotation.x=-.51;p.arms[1].elbow.rotation.x=-.51;}
            }
        }
        const cleaner=this.cleaner;
        cleaner.root.visible=!night&&cleaner.root.position.distanceToSquared(camera.position)<58*58;
        if(!cleaner.root.visible)return;
        for(const litter of this.trash)if(litter.pickedAt!==null&&now-litter.pickedAt>28000){
            litter.mesh.visible=true;litter.pickedAt=null;
        }
        const target=this.route[this.cleanerStep];
        if(this.cleaning){
            const progress=Math.min(1,(now-this.cleaning.started)/1450);
            this.rig.animate(cleaner,false,dt,now);
            cleaner.body.rotation.x=Math.sin(progress*Math.PI)*.32;
            cleaner.arms[1].arm.rotation.x=-.20-Math.sin(progress*Math.PI)*.29;
            cleaner.arms[1].elbow.rotation.x=-.11;
            this.jaws.forEach((jaw,i)=>jaw.rotation.z=(i?-1:1)*Math.sin(progress*Math.PI)*.43);
            if(progress>.53){this.cleaning.litter.mesh.visible=false;this.cleaning.litter.pickedAt=now;}
            if(progress>=1){this.cleaning=null;this.cleanerStep=(this.cleanerStep+1)%this.route.length;}
        } else {
            cleaner.body.rotation.x=0;
            if(this.rig.walk(cleaner,target,dt,now,this.n.driving.parkedBox)){
                const litter=this.trash.find(item=>item.mesh.visible&&item.point.distanceToSquared(target)<.12);
                if(litter)this.cleaning={litter,started:now};
                else this.cleanerStep=(this.cleanerStep+1)%this.route.length;
            }
        }
    }
}
