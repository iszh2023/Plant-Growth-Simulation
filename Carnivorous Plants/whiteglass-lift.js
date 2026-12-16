class WhiteglassLift {
    constructor(hotel,scenic){
        this.hotel=hotel;
        this.scenic=scenic;
        this.x=scenic?22.45:10.8;
        this.z=scenic?-8.60:-16.28;
        this.width=3.56;
        this.depth=3.42;
        this.levels=scenic?Array.from({length:hotel.levels+1},(_,i)=>i):[-1,0];
        this.floor=0;
        this.y=this.elevation(this.floor);
        this.gates=new Map();
        this.frameMaterial=scenic?'bronze':'stainless';
        this.root=new THREE.Group();
        this.root.name=scenic?'Whiteglass panoramic elevator':'Whiteglass parking elevator';
        hotel.root.add(this.root);
        this.buildShaft();
        this.buildCar();
        this.syncDoors();
    }

    elevation(floor){return floor<0?this.hotel.garageY:floor===0?.10:floor*this.hotel.story;}
    at(x,y,z){return this.hotel.at(this.x+x,y,this.z+z);}
    label(floor){return floor===-1?'Garage':floor===0?'Lobby':'Floor '+floor;}

    buildShaft(){
        const h=this.hotel,w=this.width,d=this.depth;
        const bottom=this.elevation(this.levels[0]),top=this.elevation(this.levels.at(-1))+3.3;
        const wall=this.scenic?'clearGlass':'plaster';
        const x=this.x,z=this.z,center=(bottom+top)/2,height=top-bottom;
        if(this.scenic){
            h.box(wall,x+w/2+.09,center,z,.10,height,d+.23,true);
            for(const side of [-1,1])h.box(wall,x,center,z+side*(d/2+.09),w+.22,height,.10,true);
            h.box('softWhite',x,bottom-.13,z,w+.43,.24,d+.42,true);
            for(const side of [-1,1])for(const edge of [-1,1])
                h.box('stainless',x+side*(w/2+.1),center,z+edge*(d/2+.11),.17,height,.17);
            h.box('stainless',x+w/2+.29,1.30,z+1.15,.28,.46,.35);
            h.box('light',x+w/2+.45,1.32,z+1.15,.045,.11,.12);
            h.sign('CALL TO LOBBY',x+w/2+.44,2.12,z+1.05,2.25,Math.PI/2);
        }else{
            h.box(wall,x,center,z-d/2-.09,w+.24,height,.15,true);
            for(const side of [-1,1])h.box(wall,x+side*(w/2+.08),center,z,.15,height,d+.22,true);
        }
        h.box('softWhite',x,top,z,w+.38,.23,d+.37,true);
        for(const floor of this.levels){
            const y=this.elevation(floor);
            if(this.scenic){
                h.slab(17.80,x-w/2+.10,z-1.52,z+1.52,y,'tileFloor',.20);
                for(const side of [-1,1])h.box('clearGlass',19.24,y+.65,z+side*1.51,2.87,1.30,.11,true);
                h.box('stainless',x+w/2+.10,y+3.08,z,.11,.13,d+.21);
            }
            this.buildLanding(floor);
        }
    }

    buildLanding(floor){
        const h=this.hotel,s=h.surface,y=this.elevation(floor),w=this.width,d=this.depth;
        const horizontal=this.scenic,edge=horizontal?this.x-w/2:this.z+d/2;
        const blocker=horizontal?s.garden.collider(h.x+edge,y+1.48,h.z+this.z,.15,2.97,d):
            s.garden.collider(h.x+this.x,y+1.48,h.z+edge,w,2.97,.16);
        const panels=[];
        for(const side of [-1,1]){
            const group=new THREE.Group();this.root.add(group);panels.push({side,group});
            const pane=new THREE.Mesh(s.boxGeometry,s.materials[horizontal?'clearGlass':'stainless']);
            pane.scale.set(horizontal?.105:w/2,2.88,horizontal?d/2:.105);
            if(horizontal)pane.position.x=-.02;else pane.position.z=.02;
            group.add(pane);
            const frame=new THREE.Mesh(s.boxGeometry,s.materials[this.frameMaterial]);
            if(horizontal){frame.position.z=side*-d/4;frame.scale.set(.13,2.91,.066);}
            else{frame.position.x=side*-w/4;frame.scale.set(.066,2.91,.13);}
            group.add(frame);
        }
        if(horizontal){
            h.box('stainless',edge,y+2.95,this.z,.20,.18,d+.17,true);
            h.sign(floor===0?'PANORAMIC ELEVATOR':this.label(floor).toUpperCase(),edge-.12,y+3.06,this.z,2.79,-Math.PI/2);
        }
        else h.sign(floor===-1?'ELEVATOR TO LOBBY':'ELEVATOR TO GARAGE',this.x,y+2.88,edge+.17,2.95);
        this.gates.set(floor,{blocker,closed:blocker.clone(),panels,edge,y});
    }

    part(mat,x,y,z,w,h,d){
        const s=this.hotel.surface,mesh=new THREE.Mesh(s.boxGeometry,s.materials[mat]);
        mesh.position.set(x,y,z);mesh.scale.set(w,h,d);this.car.add(mesh);return mesh;
    }

    buildCar(){
        const w=this.width,d=this.depth;
        const material=this.scenic?'clearGlass':'plaster';
        this.car=new THREE.Group();this.car.name='Elevator cabin';this.root.add(this.car);
        this.car.position.copy(this.at(0,this.y,0));
        this.part('tileFloor',0,-.12,0,w,.24,d);
        this.part('porcelain',0,3.01,0,w,.17,d);
        this.part('light',0,2.91,0,1.72,.065,1.13);
        this.part(material,w/2,1.49,0,.10,2.91,d);
        this.part(material,0,1.49,-d/2,w,2.91,.10);
        if(this.scenic)this.part(material,0,1.49,d/2,w,2.91,.10);
        else this.part(material,-w/2,1.49,0,.10,2.91,d);
        const doorMaterial=this.scenic?'clearGlass':'stainless';
        this.carDoors=[-1,1].map(side=>this.scenic?
            this.part(doorMaterial,-w/2,1.50,side*d*.25,.09,2.86,d*.49):
            this.part(doorMaterial,side*w*.25,1.50,d/2,w*.49,2.86,.09));
        for(const side of [-1,1])for(const edge of [-1,1])
            this.part(this.frameMaterial,side*w/2,1.49,edge*d/2,.13,2.93,.13);
        this.part(this.frameMaterial,w/2-.12,1.05,0,.09,.075,d-.25);
        this.part(this.frameMaterial,0,1.05,-d/2+.13,w-.29,.075,.09);
        this.part('charcoal',.38,1.48,-d/2+.10,.48,.63,.13);
        for(let i=0;i<6;i++)this.part('light',.27+(i%2)*.20,1.31+Math.floor(i/2)*.15,-d/2+.18,.088,.068,.038);
        if(this.scenic){
            // The mirror box has a dim reflection behind its glass face.
            this.part('charcoal',-.51,1.65,d/2+.25,1.43,2.12,.08);
            this.part('clearGlass',-.51,1.65,d/2-.07,1.43,2.12,.04);
            for(const side of [-1,1])this.part('bronze',-.51+side*.73,1.65,d/2-.10,.07,2.18,.07);
            this.part('bronze',-.51,2.73,d/2-.10,1.5,.07,.07);
            this.part('bronze',-.51,.57,d/2-.10,1.5,.07,.07);
        }
    }

    connect(n){
        this.n=n;
        if(this.scenic){
            const avatar=n.city.residents.person(0xbe967d,0x382b22,0x637d70,1.61,955);
            avatar.root.name='Player reflection in the elevator mirror';
            avatar.root.position.set(-.52,.58,this.depth/2+.04);
            avatar.root.rotation.y=Math.PI;
            avatar.root.visible=false;
            this.car.add(avatar.root);
            this.reflection=avatar.root;
        }
    }

    landing(floor){
        const y=this.elevation(floor);
        return this.scenic?this.at(-3.10,y+2,0):this.at(0,y+2,2.70);
    }

    contains(point){
        const x=this.hotel.x+this.x,z=this.hotel.z+this.z;
        return Math.abs(point.x-x)<this.width/2-.065&&Math.abs(point.z-z)<this.depth/2-.065&&
            point.y>this.y+.35&&point.y<this.y+3.07;
    }

    floorAt(point,feet){
        if(this.contains(point)&&feet>=this.y-.38)return this.y;
        if(!this.scenic)return null;
        const edge=this.hotel.x+this.x-this.width/2;
        if(point.x<this.hotel.x+17.85||point.x>edge+.1||Math.abs(point.z-this.hotel.z-this.z)>1.53)return null;
        const level=Math.max(0,Math.min(this.hotel.levels,Math.floor((feet+.59)/this.hotel.story)));
        return this.elevation(level);
    }

    targets(add,point){
        if(this.ride?.passenger)return;
        if(this.scenic&&point.x>this.hotel.x+this.x+this.width/2+.20&&point.y<3.30){
            add(this.at(this.width/2+.45,1.34,1.15),'whiteglass-lift',
                this.ride?'Elevator moving':'E · Call the cab to the lobby',2.5,{lift:this,action:'outside'});
        }
        if(this.contains(point)){
            const controls=this.scenic?'E · Choose an elevator floor':'E · Ride to '+(this.floor<0?'the lobby':'the garage');
            add(this.at(.38,this.y+1.48,-this.depth/2+.25),'whiteglass-lift',controls,2.7,{lift:this,action:'panel'});
            add(this.scenic?this.at(-1.54,this.y+1.47,0):this.at(0,this.y+1.47,1.50),
                'whiteglass-lift','E · Step out of the elevator',2.50,{lift:this,action:'exit'});
            return;
        }
        const level=this.hotel.levelAt(point);
        if(!this.gates.has(level))return;
        const button=this.scenic?this.at(-2.00,this.elevation(level)+1.50,0):
            this.at(0,this.elevation(level)+1.50,1.8);
        const label=this.ride?'Elevator moving':this.floor===level?
            (this.scenic?'E · Enter the panoramic elevator':'E · Ride to '+(level<0?'the lobby':'the garage')):'E · Call elevator';
        add(button,'whiteglass-lift',label,2.75,{lift:this,action:'landing',level});
    }

    use(action,level){
        if(this.ride)return;
        if(action==='exit'){
            if(this.contains(this.n.city.camera.position))this.hotel.move(this.landing(this.floor),this.scenic?
                this.at(-6,this.y+2,0):this.at(0,this.y+2,5));
            return;
        }
        if(action==='panel'){
            if(!this.contains(this.n.city.camera.position))return;
            if(this.scenic)this.selectFloor();else this.start(this.floor===-1?0:-1,true);
            return;
        }
        if(action==='landing'){
            if(this.floor!==level){this.start(level,false);return;}
            this.board();
        }else if(action==='outside'){
            if(this.floor===0)this.n.city.notice('Panoramic elevator','The cab is at the lobby. Enter through the hotel’s glass doors.');
            else this.start(0,false);
        }
    }

    board(){
        const {n}=this;
        n.stopMovement();
        n.city.camera.position.copy(this.at(0,this.y+2,.26));
        n.city.camera.lookAt(this.scenic?this.at(10,this.y+2,.60):this.at(0,this.y+2,5));
        if(this.scenic)this.selectFloor();else this.start(this.floor===-1?0:-1,true);
    }

    selectFloor(){
        const panel=this.n.airport.panel;
        const items=panel.show('Panoramic elevator','Choose a floor, or close to step out at '+this.label(this.floor).toLowerCase()+'.',
            this.levels.filter(floor=>floor!==this.floor).map(floor=>{
                const room=this.hotel.room;
                return [this.label(floor),room?.level===floor?'Your room':floor===0?'Reception and parking lift':'Atrium gallery',()=>{
                    panel.close(true);this.start(floor,true);
                }];
            }));
        items.classList.add('whiteglass-floor-picker');
    }

    start(destination,passenger){
        if(this.ride||destination===this.floor||!this.gates.has(destination))return;
        const n=this.n,to=this.elevation(destination);
        this.ride={destination,passenger,from:this.y,to,elapsed:0,duration:.9+Math.abs(to-this.y)/7};
        if(passenger){
            n.stopMovement();
            this.ride.eye=n.city.camera.position.y-this.y;
        }
        this.syncDoors();
    }

    syncDoors(){
        for(const panel of this.carDoors)panel.visible=Boolean(this.ride);
        for(const [floor,gate] of this.gates){
            const open=!this.ride&&floor===this.floor;
            if(open)gate.blocker.makeEmpty();else gate.blocker.copy(gate.closed);
            for(const {side,group} of gate.panels){
                group.visible=!open;
                const offset=side*(this.scenic?this.depth:this.width)*.25;
                group.position.copy(this.scenic?this.hotel.at(gate.edge,gate.y+1.45,this.z+offset):
                    this.hotel.at(this.x+offset,gate.y+1.45,gate.edge));
            }
        }
    }

    update(dt,point){
        if(this.ride){
            const ride=this.ride;
            ride.elapsed+=dt;
            const t=Math.min(1,ride.elapsed/ride.duration),ease=t*t*(3-2*t);
            this.y=THREE.MathUtils.lerp(ride.from,ride.to,ease);
            this.car.position.y=this.y;
            if(ride.passenger)point.y=this.y+ride.eye;
            if(t===1){
                this.floor=ride.destination;
                this.ride=null;
                this.syncDoors();
                if(ride.passenger){
                    if(!this.scenic)this.hotel.move(this.landing(this.floor),this.at(0,this.y+2,5));
                    else this.n.city.notice('Panoramic elevator',this.label(this.floor)+'. Step out through the glass doors.');
                }
            }
        }
        if(this.reflection){
            this.reflection.visible=this.contains(point);
            if(this.reflection.visible){
                this.reflection.position.x=THREE.MathUtils.clamp(point.x-this.car.position.x-.52,-.98,-.06);
                this.reflection.rotation.y=Math.atan2(point.x-this.car.position.x-this.reflection.position.x,
                    point.z-this.car.position.z-this.depth/2);
            }
        }
    }

    savedLanding(point){
        if(this.ride?.passenger||this.contains(point))return this.landing(this.ride?.destination??this.floor);
        return null;
    }
}
