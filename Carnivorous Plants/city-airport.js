class CityAirport {
    constructor(surface){
        this.surface=surface;
        this.root=new THREE.Group();this.root.name='Airports and aircraft';surface.root.add(this.root);
        this.hubs=[this.buildTerminal('Lantern City Airport',-113,141),this.buildTerminal('Meadow Airport',3600,0)];
        this.arrival=this.hubs[0].arrival;
        this.cabinX=7000;
        this.cabinCenters={economy:this.cabinX,business:7100,first:7200};
        this.windows={economy:[],business:[]};
        this.buildCabin(this.cabinX,'economy');
        this.buildCabin(this.cabinCenters.business,'business');
        this.buildSky();
        this.suite=new CitySuite(surface,{name:'First-class suite',x:this.cabinCenters.first,z:-.7,garage:true});
        this.buildGarage();
        this.paid=[false,false];this.cabins=['economy','economy'];this.flight=null;this.health=100;this.suitcase='unclaimed';
        this.overhead=this.plane();
        this.overhead.visible=false;
    }

    buildTerminal(name,x,z){
        const s=this.surface,point=(dx,y,dz)=>new THREE.Vector3(x+dx,y,z+dz);
        const box=(mat,dx,y,dz,w,h,d,solid=false)=>s.box(mat,x+dx,y,z+dz,w,h,d,solid);
        const sign=(label,dx,y,dz,w,rotation=Math.PI)=>s.sign(label,x+dx,y,z+dz,rotation,w);
        box('concrete',0,.03,1,31,.06,57);
        box('cream',0,4.25,-4.15,24,.27,30.25,true);
        box('cream',0,4.4,11,31,.30,11.3,true);
        box('walk',0,.016,-4,23,.032,30);
        for(const side of [-1,1]){
            box('stone',side*11.8,2.1,-4,.30,4.2,30,true);
            box('stone',side*15.2,2.17,10.9,.30,4.34,11.3,true);
            box('stone',side*13.5,2.17,5.48,3.6,4.34,.30,true);
            box('glass',side*7.15,2.08,-19.12,9.46,4.16,.22,true);
            box('stone',side*7.19,2.09,-1,9.53,4.18,.25,true);
            const gx=side*7;
            for(const edge of [-1,1]){
                const pane=box('glass',gx+edge*1.37,1.82,21,.14,3.62,12,true);
                pane.securityBoundary=true;
            }
            box('glass',gx,1.82,27,2.9,3.62,.16,true).securityBoundary=true;
            box('trim',gx,3.68,21,2.95,.23,12.1,true);
            box('stone',gx,4.02,16.45,2.92,.59,.26,true);
            box('walk',gx,.032,21,2.75,.064,12.1);
            sign('TERMINAL '+(side<0?'A':'B'),gx,2.9,14.7,3.1);
            sign('BOARD AIRCRAFT · E',gx,2.6,26.87,2.7);
            const aircraft=this.plane();
            aircraft.position.copy(point(side*19,1.75,27.3));aircraft.rotation.y=side*Math.PI/2;
        }
        for(const [dx,w] of [[0,11.28],[-11.89,7.16],[11.89,7.16]])box('stone',dx,2.16,16.45,w,4.33,.26,true);
        box('trim',0,3.6,-19.2,24,.66,.24);
        sign(name.toUpperCase(),0,3.64,-19.37,12);
        sign('DEPARTURES · SECURITY',0,2.98,-1.2,4.8);
        const entry=point(0,2,-21),checkpoint=point(0,1.55,-1.24);
        const gate=s.garden.collider(x,2.1,z-1,4.91,4.2,.24);
        const barrier=new THREE.Group();
        barrier.position.copy(point(0,0,-1));this.root.add(barrier);
        for(const [mat,height,y] of [['glass',4.16,2.08],['blue',.15,1.05]]){
            const panel=new THREE.Mesh(s.boxGeometry,s.materials[mat]);
            panel.position.y=y;panel.scale.set(4.88,height,.23);barrier.add(panel);
        }
        if(x>1000){
            box('concrete',0,-.018,32,68,.033,19);
        }
        const vip=this.buildVipLane(x,z);
        return {name,x,z,arrival:entry,checkpoint,gate,closed:gate.clone(),barrier,vip,
            boarding:[point(-7,1.54,26.54),point(7,1.54,26.54)]};
    }

    buildVipLane(x,z){
        const s=this.surface,center=x-21,width=9.1,front=-19.12,back=19;
        const tunnelLength=back-front,middle=(front+back)/2;
        s.box('road',center,.047,z-2,width+.45,.089,45);
        for(const side of [-1,1]){
            s.box('stone',center+side*width/2,1.94,z+middle,.43,3.88,tunnelLength,true);
            s.box('stripe',center+side*(width/2-.6),.11,z+middle,.12,.025,tunnelLength-.3);
        }
        s.box('trim',center,3.99,z+middle,width+.46,.46,tunnelLength,true);
        s.sign('FIRST CLASS · VIP DRIVE',center,3.23,z+front-.04,Math.PI,7.3);
        const gate=s.garden.collider(center,1.95,z-7,width,3.9,.25);
        const barrier=new THREE.Group();barrier.position.set(center,0,z-7);this.root.add(barrier);
        for(const [mat,height,y] of [['glass',3.8,1.9],['light',.18,.91]]){
            const panel=new THREE.Mesh(s.boxGeometry,s.materials[mat]);
            panel.position.y=y;panel.scale.set(width-.36,height,.20);barrier.add(panel);
        }
        return {center,width,gate,closed:gate.clone(),barrier,booth:new THREE.Vector3(center,1.5,z-8.2),
            boarding:new THREE.Vector3(center,.09,z+14.1),arrival:new THREE.Vector3(center,.09,z+front-1.9)};
    }

    wing(parent,side,x,y,z){
        const wing=new THREE.Shape();
        wing.moveTo(0,1.7);wing.lineTo(4.1,.37);wing.lineTo(8.6,-1.86);wing.lineTo(8.95,-2.43);
        wing.lineTo(5.1,-2.61);wing.lineTo(0,-2.05);wing.closePath();
        const surface=new THREE.Mesh(new THREE.ExtrudeGeometry(wing,{depth:.105,bevelSize:.095,bevelThickness:.045,bevelSegments:2,steps:1,curveSegments:8}),this.surface.materials.cream);
        surface.rotation.x=-Math.PI/2;surface.scale.x=side;surface.position.set(x,y,z);parent.add(surface);
        const tip=new THREE.Mesh(this.surface.boxGeometry,this.surface.materials.blue);
        tip.position.set(x+side*8.75,y+.31,z+2.32);
        tip.scale.set(.19,.82,1.17);tip.rotation.z=-side*.43;tip.rotation.y=side*.19;parent.add(tip);
    }

    plane(){
        const s=this.surface,g=new THREE.Group();this.root.add(g);
        const part=(geo,mat,x,y,z)=>{
            const mesh=new THREE.Mesh(geo,s.materials[mat]);mesh.position.set(x,y,z);g.add(mesh);return mesh;
        };
        const fuselage=part(new THREE.SphereGeometry(1,24,14),'cream',0,0,0);
        fuselage.scale.set(1.7,1.7,12);
        const stripe=part(new THREE.SphereGeometry(1,24,12),'blue',0,-.31,0);
        stripe.scale.set(1.71,.55,11.75);
        for(const side of [-1,1]){
            this.wing(g,side,side*.92,-.54,-.25);
            part(new THREE.CylinderGeometry(.66,.73,2.65,12),'trim',side*3.6,-1.12,-.15).rotation.x=Math.PI/2;
            const tail=part(s.boxGeometry,'blue',side*2,-.12,-8.35);tail.scale.set(3.7,.15,1.45);tail.rotation.y=side*.19;
            for(let i=0;i<11;i++){
                const window=part(new THREE.SphereGeometry(1,12,8),'glass',side*(1.60-Math.abs(i-5)*.029),.42,6.25-i*1.23);
                window.scale.set(.082,.228,.27);
            }
        }
        const rudder=part(s.boxGeometry,'blue',0,1.94,-8.16);
        rudder.scale.set(.19,2.9,1.8);rudder.rotation.x=-.23;
        return g;
    }

    buildCabin(x,tier){
        const s=this.surface,business=tier==='business';
        const box=(mat,dx,y,z,w,h,d,solid=false)=>s.box(mat,x+dx,y,z,w,h,d,solid);
        box('walk',0,-.055,0,5.1,.11,25.4);
        box('cream',0,3.14,0,5.1,.25,25.4,true);
        for(const end of [-1,1])box('cream',0,1.55,end*12.55,5.15,3.1,.17,true);
        const rounded=new THREE.SphereGeometry(1,14,9),windowTrim=new THREE.RingGeometry(.34,.47,28);
        const piece=(geometry,mat,dx,y,z,w,h,d)=>{
            const mesh=new THREE.Mesh(geometry,s.materials[mat]);
            mesh.position.set(x+dx,y,z);mesh.scale.set(w,h,d);this.root.add(mesh);return mesh;
        };
        for(const side of [-1,1]){
            box('cream',side*2.5,.54,0,.19,1.08,25.4,true);
            box('cream',side*2.5,2.59,0,.19,1.06,25.4,true);
            s.garden.collider(x+side*2.5,1.58,0,.19,1.04,25.4);
            for(let z=-11;z<=11;z+=2.2){
                box('cream',side*2.5,1.57,z+.85,.19,.99,1.32);
                const trim=piece(windowTrim,'cream',side*2.38,1.57,z-.249,1.08,1.0,1);
                trim.rotation.y=-side*Math.PI/2;
                piece(rounded,'clearGlass',side*2.43,1.57,z-.249,.039,.34,.37);
                const blind=piece(new THREE.SphereGeometry(1,12,9),'stone',side*2.35,1.57,z-.25,.035,.50,.55);
                blind.visible=false;this.windows[tier].push({blind,point:new THREE.Vector3(x+side*2.32,1.56,z-.25)});
                if(z<8&&z>-9){
                    const cols=business?[1.51]:[1.01,1.86];
                    for(const col of cols){
                        const width=business?.62:.43;
                        const color=business?'trim':'blue';
                        const seat=new THREE.Group();this.root.add(seat);
                        seat.add(piece(rounded,color,side*col,.54,z,width,.20,.44));
                        const back=piece(rounded,color,side*col,1.04,z+.33,width,.67,.18);
                        back.rotation.x=.12;seat.add(back);
                        seat.add(piece(rounded,'cream',side*col,1.56,z+.34,width*.49,.24,.16));
                        for(const edge of [-1,1])seat.add(piece(rounded,'trim',side*col+edge*width*.82,.80,z,.077,.077,.36));
                        const collider=s.garden.collider(x+side*col,.51,z,width*1.55,1.04,.60);
                        s.registerImpactObject(seat,'Airplane seat',[collider]);
                    }
                }
            }
            this.wing(this.root,side,x+side*2.35,-.48,-1.95);
        }
        box('trim',-.96,.61,-10.75,1.5,1.22,.72,true);
        s.sign('IN-FLIGHT SNACKS',x-.96,2.61,-11.08,0,2.8);
        s.sign('EXIT AFTER LANDING',x,2.72,12.43,Math.PI,3.3);
    }

    buildGarage(){
        const x=this.cabinCenters.first,s=this.surface;
        s.box('concrete',x,-.052,12.5,9,.102,15.6);
        s.box('cream',x,3.62,12.5,9,.22,15.6,true);
        for(const side of [-1,1]){
            s.box('stone',x+side*4.52,1.75,12.5,.19,3.5,15.6,true);
            s.box('stripe',x+side*1.79,.015,12.5,.11,.034,6.4);
        }
        s.box('trim',x,1.74,20.21,9,3.48,.21,true);
        s.sign('PRIVATE VEHICLE BAY',x,2.90,19.98,Math.PI,6.0);
        this.garageParking=new THREE.Vector3(x,.08,13);
    }

    buildSky(){
        const s=this.surface,x=this.cabinX;
        this.wing(this.root,-1,this.cabinCenters.first-4.65,-.5,-4);
        this.wing(this.root,1,this.cabinCenters.first+4.65,-.5,-4);
        const cloudGeometry=new THREE.SphereGeometry(1,10,8),cloudMaterial=new THREE.MeshBasicMaterial({color:0xe6eef5,fog:false});
        this.clouds=Array.from({length:22},(_,i)=>{
            const mesh=new THREE.Mesh(cloudGeometry,cloudMaterial);
            mesh.position.set(x+(i%2?1:-1)*(11+(i%7)*5),-1-(i%5)*1.8,0);
            mesh.scale.set(4+i%4,1.1+i%3*.35,3.2+i%6);this.root.add(mesh);return mesh;
        });
        this.landingView=new THREE.Group();
        this.landingView.visible=false;
        this.root.add(this.landingView);
        const view=(material,x,y,z,w,h,d)=>{
            const mesh=new THREE.Mesh(s.boxGeometry,s.materials[material]);
            mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
            this.landingView.add(mesh);
            return mesh;
        };
        view('grass',0,-.19,0,145,.31,218);
        view('road',0,0,0,31,.08,210);
        view('concrete',32,0,0,39,.08,55);
        for(let z=-100;z<=100;z+=12)view('stripe',0,.055,z,.45,.04,5.7);
        view('cream',42,2.1,-16,14,4.2,17);
        view('blue',42,4.37,-16,14.4,.34,17.4);
        this.cityView=new THREE.Group();
        this.landingView.add(this.cityView);
        for(let i=0;i<8;i++){
            const height=3+(i%4)*1.9;
            this.cityView.add(view('stone',54+(i%2)*7,height/2,-50+i*14,5,height,7));
        }
    }

    connect(neighborhood){
        this.n=neighborhood;
        this.suite.connect(neighborhood);
        this.panel=new CityTravelPanel(neighborhood);
        neighborhood.menus.airport=this;
        this.healthHud=document.createElement('div');this.healthHud.className='player-wellness';this.healthHud.setAttribute('aria-label','Health');
        this.dark=document.createElement('div');this.dark.className='suite-dim';this.dark.hidden=true;
        neighborhood.display.append(this.dark,this.healthHud);
        this.adjustHealth(0);
        this.terminalGuests=this.hubs.flatMap((hub,side)=>Array.from({length:14},(_,i)=>{
            const lateral=i%2?1:-1,airside=i>8;
            const points=(airside?[[5,3],[9,3],[10,12],[5,12]]:[[3,-16],[9,-15],[9,-4],[4,-5]])
                .map(([x,z])=>new THREE.Vector3(hub.x+lateral*x,.08,hub.z+z-(i%3)*.82));
            const person=neighborhood.residents.makePerson(640+side*20+i,i%8===7);
            this.root.add(person.root);person.root.position.copy(points[i%4]);
            return {person,points,next:(i+1)%4};
        }));
        this.passengers=Object.entries(this.cabinCenters).filter(([tier])=>tier!=='first').flatMap(([tier,x])=>
            Array.from({length:tier==='business'?8:12},(_,i)=>{
                const person=neighborhood.residents.makePerson(700+(tier==='business'?20:0)+i);
                this.root.add(person.root);
                const row=Math.floor(i/2),z=-6.6+row*2.2,side=i%2===0?-1:1;
                person.root.position.set(x+side*(tier==='business'?1.51:1.83),.33,z+.02);
                person.root.rotation.y=i===2?0:Math.PI;
                const activity=i===2||i===4?'chess':i%3?'eat':'rest';
                if(activity==='eat'){
                    const arm=person.arms[1].elbow;
                    neighborhood.models.box(arm,neighborhood.models.materials.cream,0,-.23,.08,.13,.07,.13);
                }
                if(i===2){
                    const bx=x+side*1.51,bz=z+1.10;
                    const model=neighborhood.models,m=model.materials;
                    model.box(this.root,m.brass,bx,.78,bz,.57,.048,.55);
                    for(let j=0;j<16;j++)model.box(this.root,j%2?m.iron:m.cream,
                        bx+(j%4-1.5)*.123,.816,bz+(Math.floor(j/4)-1.5)*.123,.119,.023,.119);
                    for(let j=0;j<5;j++)model.box(this.root,j%2?m.iron:m.cream,bx+(j-2)*.065,.855,bz-.07,.035,.075,.039);
                }
                return {person,tier,activity};
            }));
        this.butler=neighborhood.residents.makePerson(755);
        this.butler.root.position.copy(this.suite.points.butler).setY(.06);this.butler.root.rotation.y=-Math.PI/2;
        this.root.add(this.butler.root);
        this.suitcaseModel=new THREE.Group();
        neighborhood.models.box(this.suitcaseModel,neighborhood.models.materials.iron,0,0,0,.40,.47,.25);
        neighborhood.models.box(this.suitcaseModel,neighborhood.models.materials.brass,0,.25,0,.14,.07,.06);
        this.suitcaseModel.position.copy(this.suite.points.suitcase).y=.33;this.root.add(this.suitcaseModel);
    }
    get open(){return this.panel?.open;}
    close(relock){this.panel?.close(relock);}
    people(){return [...(this.terminalGuests||[]),...(this.passengers||[])].map(entry=>entry.person).concat(this.butler||[]);}
    region(point){return point.x>5500?'cabin':point.x>1000?'meadow':'city';}
    currentTier(){return this.flight?.tier||'economy';}
    currentCenter(){return this.cabinCenters[this.currentTier()];}
    sleeping(){return this.suite.sleeping||this.n.meadow?.activeSuite()?.sleeping;}
    adjustHealth(amount,limit=this.currentTier()==='first'?150:100){
        this.health=THREE.MathUtils.clamp(this.health+amount,0,limit);
        if(amount<0&&this.health===0){
            this.health=100;
            const market=this.n.city.market,penalty=Math.min(15000,market.balanceCents);
            market.balanceCents-=penalty;market.updateWallet();
            this.n.city.notice('Health refilled',penalty?'Lost '+market.money(penalty)+' · Health restored to 100%.':'Health restored to 100%.',4800);
            window.activeNurseryGame?.persistence?.save();
        }
        if(this.healthHud)this.healthHud.textContent='Health '+Math.round(this.health)+'%';
    }

    constrain(point){
        const region=this.region(point);
        if(region==='city')return false;
        const vip=this.currentTier()==='first',cabin=region==='cabin',center=cabin?this.currentCenter():this.hubs[1].x;
        const reach=cabin?(vip?4.40:2.31):300;
        point.x=THREE.MathUtils.clamp(point.x,center-reach,center+reach);
        point.z=THREE.MathUtils.clamp(point.z,cabin?(vip?-6.17:-12.3):-365,cabin?(vip?19.92:12.3):220);
        return true;
    }

    location(point){
        const region=this.region(point);
        if(region==='cabin')return this.flight?.landed?'Landed · Exit the aircraft':
            this.currentTier()==='first'?'First-class cabin':this.currentTier()==='business'?'Business-class cabin':'Economy cabin';
        const hub=this.hubs[region==='meadow'?1:0];
        if(Math.abs(point.x-hub.x)<27&&Math.abs(point.z-hub.z)<28)return hub.name;
        return region==='meadow'?(this.n.meadow?.location(point)||'Meadow City'):null;
    }

    targets(add){
        const region=this.region(this.n.city.camera.position);
        if(this.suitcase==='dropped'&&this.suitcaseAt)
            add(this.suitcaseAt.clone().add(new THREE.Vector3(0,.32,0)),'airport','E · Pick up suitcase',2.8,{action:'suitcase'});
        if(region==='cabin'){
            const tier=this.currentTier(),x=this.currentCenter(),exit=this.flight?.landed?'E · Leave the aircraft':
                this.flight?.awaiting?'E · See the butler for flight time':'Landing in '+Math.ceil(this.flight?.remaining??0)+' s';
            if(tier==='first'){
                this.suite.targets(add,exit);
                add(this.suite.points.butler,'airport','E · Speak to the butler',2.9,{action:'butler'});
                add(new THREE.Vector3(x,1.47,17.9),'airport',exit,3,{action:'exit'});
                if(this.suitcase==='unclaimed')add(this.suite.points.suitcase.clone().setY(.52),'airport','E · Take complimentary suitcase',3,{action:'suitcase'});
            } else {
                add(new THREE.Vector3(x-.96,1.55,-10.04),'airport','E · Order in-flight refreshments',2.9,{action:'snack'});
                add(new THREE.Vector3(x,1.46,12.05),'airport',exit,3,{action:'exit'});
                if(tier==='business')for(const item of this.windows.business)add(item.point,'airport',
                    item.blind.visible?'E · Raise window shade':'E · Lower window shade',1.95,{action:'shade',item});
            }
            return;
        }
        const side=region==='meadow'?1:0,hub=this.hubs[side];
        if(!this.paid[side]&&this.n.city.camera.position.z<hub.z-1)
            add(hub.checkpoint,'airport','E · Choose fare and pass security',3,{action:'pay',side});
        if(this.n.city.camera.position.z>hub.z-.95)add(hub.checkpoint.clone().setZ(hub.z-.71),'airport',
            'E · Exit security',2.7,{action:'egress',side});
        for(const point of hub.boarding)add(point,'airport','E · Board flight to '+this.hubs[1-side].name,2.85,{action:'board',side,point});
    }

    syncGates(){
        this.hubs.forEach((hub,i)=>{
            if(this.paid[i])hub.gate.makeEmpty();else hub.gate.copy(hub.closed);
            hub.barrier.visible=!this.paid[i];
            if(this.paid[i]&&this.cabins[i]==='first')hub.vip.gate.makeEmpty();else hub.vip.gate.copy(hub.vip.closed);
            hub.vip.barrier.visible=!hub.vip.gate.isEmpty();
        });
    }

    fare(tier){return {economy:1000,business:2500,first:15000}[tier];}

    pay(side,tier){
        if(this.paid[side])return false;
        const market=this.n.city.market,fee=this.fare(tier);
        if(!market.spend(fee)){this.panel.status.textContent='You need '+market.money(fee)+'.';return false;}
        this.paid[side]=true;this.cabins[side]=tier;this.syncGates();
        this.panel.close(true);
        this.n.city.notice('Airport security','Pass accepted. Continue to the boarding point.');
        window.activeNurseryGame?.persistence?.save();
        return true;
    }

    fareMenu(side,vip=false){
        const tiers=[
            ['economy','Economy','3 minutes · Snacks 5 coins'],
            ['business','Business','1 minute · Meals restore 10 health · Snacks 1 coin · Window shades'],
            ['first','First class','Choose a flight time · Private suite and garage · Meals included']
        ];
        this.panel.show('Boarding passes','One-way fares to '+this.hubs[1-side].name+'.',
            tiers.filter(([tier])=>!vip||tier==='first').map(([tier,label,detail])=>[
                label+' · '+this.n.city.market.money(this.n.city.market.price(this.fare(tier))),detail,()=>this.pay(side,tier)
            ]));
    }

    driverAction(){
        const d=this.n.driving,p=d.position,region=this.region(p);
        if(region==='cabin'){
            if(this.flight?.landed&&p.z>16.5){this.leave(true);return true;}
            return false;
        }
        if(d.layer!=='surface')return false;
        const side=region==='meadow'?1:0,hub=this.hubs[side],lane=hub.vip;
        if(Math.abs(p.x-lane.center)>lane.width/2-.65||Math.abs(p.z-lane.booth.z)>4.1)return false;
        if(d.borrowed){this.n.city.notice('VIP drive','Bring your own car for vehicle boarding.');return true;}
        if(!this.paid[side])this.fareMenu(side,true);
        else if(this.cabins[side]==='first')this.n.city.notice('VIP drive','Follow the tunnel into the aircraft.');
        else this.n.city.notice('VIP drive','Vehicle boarding requires a first-class pass.');
        return true;
    }

    board(side,point,car=false){
        const {city,driving}=this.n,market=city.market;
        if(!this.paid[side]){city.notice('Airport security','Pick up a boarding pass at the checkpoint.');return;}
        if(market.hasUnpaidPlant()||market.seedSystem.isComplimentaryHeld())return;
        const tier=this.cabins[side],remaining=tier==='economy'?180:tier==='business'?60:180;
        this.flight={tier,destination:1-side,terminal:this.hubs[side].boarding.indexOf(point),remaining,landed:false,car,awaiting:tier==='first'};
        this.lastFlightAt=performance.now();
        this.n.setPlayerLayer('surface',this.lastFlightAt);this.n.stopMovement();
        const x=this.currentCenter();
        if(car){
            driving.car.root.rotation.y=Math.PI;
            driving.switchLayer('surface',this.garageParking.clone(),this.lastFlightAt);
        } else if(tier==='first')this.suite.arrive();
        else{
            city.camera.position.set(x,2,10.3);
            city.camera.lookAt(x,2,-4);
        }
        if(tier==='first')this.butlerMenu();
        else city.notice('Airliner','Flight time is '+(remaining/60)+' minute'+(remaining===60?'':'s')+'.');
    }

    butlerMenu(){
        if(!this.flight?.awaiting){
            this.n.city.notice('Butler','Your flight is underway. Meals and the window controls are in your suite.');
            return;
        }
        this.panel.show('Welcome aboard','Choose your flight time with your butler.',[10,30,60,180].map(seconds=>[
            seconds<60?seconds+' seconds':seconds/60+' minute'+(seconds===60?'':'s'),
            seconds===10?'Express flight':'Time to enjoy your suite',()=>{
                this.flight.remaining=seconds;this.flight.awaiting=false;this.lastFlightAt=performance.now();
                this.panel.close(true);window.activeNurseryGame?.persistence?.save();
            }
        ]));
    }

    refreshments(tier=this.currentTier()){
        if(tier==='first'){
            this.roomShop(true);return;
        }
        const economy=tier==='economy',market=this.n.city.market,price=economy?500:100;
        const snacks=['Pretzels','Cookie','Iced water'].map(name=>[name,market.money(price)+' · +10 health',()=>this.orderFood(name,price,10,name==='Iced water'?'drink':'food')]);
        if(!economy)snacks.unshift(['Business-class meal','Roasted chicken, garden vegetables and warm bread · Restores 10 health',()=>{
            if(this.flight.mealServed){this.panel.status.textContent='Your included meal has already been served.';return;}
            this.orderFood('Business-class meal',0,20,'food',()=>{this.flight.mealServed=true;});
        }]);
        this.panel.show('In-flight snacks',economy?'Snacks are 5 coins each.':'Snacks are 1 coin each. The meal is included.',snacks);
    }

    orderFood(label,price,hunger,type='food',onOrder){
        if(!this.n.food.buyToHand({label,type,restoration:hunger/100},price,this.panel.status))return false;
        onOrder?.();
        this.panel.close(true);
        window.activeNurseryGame?.persistence?.save();
        return true;
    }

    roomShop(first=false,services=[]){
        const menu=[
            ['🥘 Saffron seafood paella','Golden saffron rice with seared prawns, roasted peppers and a squeeze of lemon.'],
            ['🍱 Teriyaki salmon bento','Glazed salmon, crisp cucumber, steamed rice and sesame vegetables.'],
            ['🍲 Truffle mushroom risotto','Creamy arborio rice with roasted mushrooms, parmesan and fragrant black truffle.'],
            ['Butter-poached lobster','Tender lobster with browned butter, crushed potatoes and lemon greens.'],
            ['Warm chocolate fondant','A soft chocolate cake with a molten center and cold vanilla ice cream.']
        ];
        const meals=menu.map(([name,detail])=>[name,detail+' · Included · +10 health',()=>this.orderFood(name,0,first?50:20)]);
        const plants=['drosera','dionaea','gaya'].map(species=>[
            this.n.city.market.catalog[species].name+' · 5 coins','Delivered to your hands',()=>this.buyRoomPlant(species)
        ]);
        const note=services.length?'Call your butler, choose a meal, or order a plant for 5 coins.':'Choose food, or order a plant for 5 coins.';
        this.panel.show('Suite TV · Room service',note,[...services,...meals,...plants]);
    }

    buyRoomPlant(species){
        const market=this.n.city.market;
        if(!market.storage.handsFree()){this.panel.status.textContent='Free your hands to receive a plant.';return;}
        if(!market.spend(500)){this.panel.status.textContent='You need 5 coins.';return;}
        const model=market.makePlant(species,{seedling:true}),plant=model.userData.pottedPlant;
        plant.userData.owned=true;market.camera.add(model);model.position.set(.52,-.65,-1.35);model.scale.setScalar(.48);
        market.held={item:{species,plant,model,state:'sold'},paid:true,grown:true};
        this.panel.status.textContent='Your plant has arrived.';
        window.activeNurseryGame?.persistence?.save();
    }

    claimSuitcase(approved=false){
        if(!['unclaimed','dropped'].includes(this.suitcase)||this.suitcaseModel.userData.batFlying||!this.n.city.market.storage.handsFree())return false;
        if(!approved&&this.n.menus.multiplayer?.items.pickLocal(this.suitcaseModel,()=>this.claimSuitcase(true)))return true;
        this.restoreGiftSuitcase();
        this.n.city.notice('Complimentary suitcase','Press Z to stow it and add 10 backpack slots.');
        return true;
    }

    restoreGiftSuitcase(){
        this.suitcase='held';
        this.n.city.camera.add(this.suitcaseModel);
        this.suitcaseModel.position.set(.53,-.55,-1.03);
        this.suitcaseModel.visible=true;
    }

    dropSuitcase(point){
        if(this.suitcase!=='held')return false;
        this.suitcase='dropped';this.suitcaseAt=point.clone();
        this.root.add(this.suitcaseModel);this.suitcaseModel.position.copy(point).y+=.23;
        return true;
    }

    stowSuitcase(){
        if(this.suitcase!=='held')return false;
        this.suitcase='stowed';this.suitcaseModel.visible=false;
        this.n.city.market.storage.capacity=35;
        this.n.city.notice('Backpack','Suitcase stowed · 35 item slots.');
        window.activeNurseryGame?.persistence?.save();return true;
    }

    leave(inCar=false){
        if(!this.flight?.landed){
            this.n.city.notice('Airliner',this.flight?.awaiting?'Choose a flight time with the butler.':'Landing in '+Math.ceil(this.flight?.remaining??0)+' seconds.');return;
        }
        const {destination,terminal,car}=this.flight,hub=this.hubs[destination],{city,driving}=this.n;
        this.n.stopMovement();
        this.suite.sleeping=false;
        this.flight=null;this.paid=[false,false];this.syncGates();this.adjustHealth(0);
        if(car){
            driving.car.root.rotation.y=Math.PI;
            if(inCar)driving.switchLayer('surface',hub.vip.arrival.clone(),performance.now());
            else {
                driving.driving=false;driving.cockpit=false;driving.car.shell.visible=true;
                driving.position.copy(hub.vip.arrival);driving.updateParkedBox();
                city.camera.position.copy(hub.vip.arrival).setY(2);city.camera.position.x-=2.1;
            }
        } else {
            city.camera.position.copy(destination===1?hub.arrival:hub.boarding[terminal]||hub.boarding[0]).setY(2);
            city.camera.position.z-=destination===1?4:1.45;
        }
        if(!inCar)city.camera.lookAt(hub.x,2,hub.z-38);
        city.notice(hub.name,destination?'Welcome to Meadow City. Explore the homes, towers and hotels.':'Welcome back to Lantern City.');
    }

    interact({action,side,point,item}){
        if(action==='pay')this.fareMenu(side);
        else if(action==='egress'){
            this.n.stopMovement();this.n.city.camera.position.copy(this.hubs[side].checkpoint).setY(2).z-=1.22;
        } else if(action==='board')this.board(side,point);
        else if(action==='snack')this.refreshments();
        else if(action==='exit')this.leave();
        else if(action==='shade'&&this.currentTier()==='business')item.blind.visible=!item.blind.visible;
        else if(action==='butler')this.butlerMenu();
        else if(action==='suitcase')this.claimSuitcase();
        window.activeNurseryGame?.persistence?.save();
    }

    update(now,layer,dt){
        dt=dt||0;
        const phase=(now/1000)%140,camera=this.n.city.camera,region=this.region(camera.position);
        this.overhead.visible=layer==='surface'&&phase<25;
        if(this.overhead.visible){
            this.overhead.position.set(-260+phase*21,75+Math.sin(phase*.08)*15,68-phase*4.6);
            this.overhead.rotation.y=1.79;
        }
        for(const entry of this.terminalGuests){
            const {person,points}=entry;
            person.root.visible=layer==='surface'&&person.root.position.distanceToSquared(camera.position)<60*60;
            if(person.root.visible&&this.n.city.residents.walk(person,points[entry.next],dt,now))entry.next=(entry.next+1)%points.length;
        }
        for(const {person,tier,activity} of this.passengers){
            person.root.visible=Boolean(this.flight&&region==='cabin'&&this.currentTier()===tier);
            if(!person.root.visible||person.root.userData.staggered)continue;
            this.n.city.residents.animate(person,false,dt,now);
            for(const {hip,knee} of person.legs){hip.rotation.x=-1.43;knee.rotation.x=1.30;}
            if(activity!=='rest'){
                person.arms[1].arm.rotation.x=activity==='eat'?-.52:-.84;
                person.arms[1].elbow.rotation.x=-.74+Math.sin(now*.003+person.phase)*.49;
                person.head.rotation.x=activity==='chess'?.24:.05;
            }
        }
        this.butler.root.visible=this.currentTier()==='first'&&region==='cabin';
        this.suitcaseModel.visible=this.suitcase==='held'||this.suitcase==='dropped'||(this.suitcase==='unclaimed'&&this.butler.root.visible);
        const d=this.n.driving;
        if(!this.flight&&d.driving&&d.layer==='surface'&&!d.borrowed){
            const side=this.region(d.position)==='meadow'?1:0,lane=this.hubs[side].vip;
            if(this.paid[side]&&this.cabins[side]==='first'&&Math.abs(d.position.x-lane.center)<lane.width/2-.65&&
                Math.abs(d.position.z-lane.boarding.z)<1.55&&d.position.z>lane.booth.z){
                this.board(side,null,true);
                window.activeNurseryGame?.persistence?.save();
            }
        }
        const suite=this.suite.inside(camera.position)?this.suite:this.n.meadow?.activeSuite();
        this.suite.render(suite===this.suite);
        const inside=suite&&!suite.onBalcony?.(camera.position);
        this.dark.hidden=!inside;
        if(inside)this.dark.style.opacity=String((1-suite.brightness)*.57+(suite.closed?.28:0));
        if(!this.flight){
            this.landingView.visible=false;
            return;
        }
        if(!this.flight.landed&&!this.flight.awaiting){
            this.flight.remaining=Math.max(0,this.flight.remaining-(now-this.lastFlightAt)/1000);
            if(this.flight.remaining===0){
                this.flight.landed=true;this.n.city.notice('Airliner','Landed at '+this.hubs[this.flight.destination].name+'.');
                window.activeNurseryGame?.persistence?.save();
            }
        }
        this.lastFlightAt=now;
        const x=this.currentCenter();
        for(const [i,cloud] of this.clouds.entries()){
            cloud.visible=this.flight.remaining>9;
            cloud.position.x=x+(i%2?1:-1)*(11+i%7*5);
            cloud.position.z=((now*.014+i*15)%110)-55;
        }
        const approach=Math.min(1,this.flight.remaining/19);
        this.landingView.visible=approach<1;
        this.landingView.position.set(x,-1.6-approach*28,approach*65);
        this.cityView.visible=this.flight.destination===0;
    }

    snapshot(){
        return {paid:this.paid.slice(),cabins:this.cabins.slice(),flight:this.flight&&{...this.flight},
            health:this.health,suitcase:this.suitcase,suitcaseAt:this.suitcaseAt?.toArray(),suite:this.suite.settings(),
            suitcaseRoom:this.suitcase==='dropped'&&this.suitcaseModel.userData.roomItemId ? {
                roomItemId:this.suitcaseModel.userData.roomItemId,roomItemCode:this.suitcaseModel.userData.roomItemCode,
                roomItemLayer:'surface'
            } : undefined,
            blinds:this.windows.business.map(({blind})=>blind.visible)};
    }
    restore(state,now){
        if(!state)return;
        this.paid=state.paid||[false,false];this.cabins=state.cabins||['economy','economy'];
        this.flight=state.flight;this.lastFlightAt=now;
        this.health=state.health??100;this.adjustHealth(0,this.currentTier()==='first'?150:100);
        this.suite.restore(state.suite);
        this.windows.business.forEach(({blind},i)=>{blind.visible=Boolean(state.blinds?.[i]);});
        if(state.suitcase==='held')this.claimSuitcase();
        if(state.suitcase==='gifted')this.suitcase='gifted';
        if(state.suitcase==='dropped'&&state.suitcaseAt){
            this.suitcase='held';this.dropSuitcase(new THREE.Vector3().fromArray(state.suitcaseAt));
            if(state.suitcaseRoom)Object.assign(this.suitcaseModel.userData,state.suitcaseRoom);
        }
        if(state.suitcase==='stowed'){this.suitcase='held';this.stowSuitcase();}
        this.syncGates();
    }
}
