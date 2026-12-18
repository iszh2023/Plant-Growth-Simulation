// Profile dimensions are in metres. The road silhouettes share wheel and material assets.
const CITY_CAR_STYLES={
    supra:{name:'Toyota Supra',long:2.31,wide:.98,hood:1.02,roof:1.49,tail:1.07,screen:.48,back:-.64},
    mustang:{name:'Mustang',long:2.48,wide:1.02,hood:1.06,roof:1.58,tail:1.04,screen:.41,back:-.63},
    honda:{name:'Honda Civic',long:2.28,wide:.94,hood:.98,roof:1.57,tail:1.10,screen:.49,back:-.78},
    ferrari:{name:'Ferrari',long:2.31,wide:1.05,hood:.76,roof:1.27,tail:.94,screen:.57,back:-.66},
    bugatti:{name:'Bugatti',long:2.42,wide:1.06,hood:.84,roof:1.33,tail:.97,screen:.53,back:-.71},
    classic:{name:'Classic coupe',long:2.68,wide:1.02,hood:1.12,roof:1.64,tail:1.12,screen:.43,back:-.72},
    jeep:{name:'Jeep',long:2.41,wide:1.04,hood:1.19,roof:2.0,tail:1.39,screen:.50,back:-.89}
};
const CITY_CONTROL_SENSITIVITY={min:40,max:160,defaultValue:100};
const CITY_LICENSE_PLATE=/^[A-Z0-9]{6}$/;

class CityVehicleModels {
    constructor(surface) {
        this.surface=surface;
        this.unit=surface.boxGeometry;
        this.wheel=new THREE.CylinderGeometry(.36,.36,.26,17);
        this.hub=new THREE.CylinderGeometry(.212,.212,.28,14);
        this.plateFace=new THREE.PlaneGeometry(.66,.206);
        this.materials={
            rubber:new THREE.MeshStandardMaterial({color:0x232628,roughness:.97}),
            alloy:new THREE.MeshStandardMaterial({color:0xaeb9bd,roughness:.31,metalness:.73}),
            glass:new THREE.MeshStandardMaterial({color:0x3c5664,roughness:.21,metalness:.22}),
            cream:new THREE.MeshStandardMaterial({color:0xeee4c5,emissive:0x5d4422,emissiveIntensity:.40}),
            tail:new THREE.MeshStandardMaterial({color:0x8d2726,emissive:0x580909,emissiveIntensity:.29}),
            iron:new THREE.MeshStandardMaterial({color:0x33373b,roughness:.81}),
            parcel:new THREE.MeshStandardMaterial({color:0xb39162,roughness:.86}),
            stripe:new THREE.MeshStandardMaterial({color:0xdcbf74,roughness:.64})
        };
        this.materials.glass.userData.breakableGlass=true;
        const lens=(color,emissive=0,intensity=0)=>new THREE.MeshStandardMaterial({
            color,emissive,emissiveIntensity:intensity,roughness:.29
        });
        this.lampMaterials={
            front:[lens(0xcac5aa),lens(0xfff7e0,0xffecc3,.85)],
            rear:[lens(0x762426),lens(0xcb272b,0xfd1018,1.25)],
            brake:[lens(0x542025),lens(0xf62630,0xff141e,2.35)]
        };
        this.profiles=new Map();this.paints=new Map();
        const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const c=canvas.getContext('2d');
        const falloff=c.createRadialGradient(32,32,12,32,32,32);
        falloff.addColorStop(0,'#0009');falloff.addColorStop(1,'#0000');c.fillStyle=falloff;c.fillRect(0,0,64,64);
        this.shadowMaterial=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false});
    }

    paint(color) {
        if(!this.paints.has(color))this.paints.set(color,new THREE.MeshStandardMaterial({color,metalness:.27,roughness:.36}));
        return this.paints.get(color);
    }

    box(parent,material,x,y,z,w,h,d) {
        const mesh=new THREE.Mesh(this.unit,material);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
        parent.add(mesh);return mesh;
    }

    setLights(car,on,braking=false) {
        const lamps=car.lamps;
        if(lamps.on!==on){
            for(const bank of ['front','rear'])for(const lens of lamps[bank])lens.material=this.lampMaterials[bank][Number(on)];
            lamps.on=on;
        }
        if(lamps.braking!==braking){
            lamps.brake.material=this.lampMaterials.brake[Number(braking)];
            lamps.braking=braking;
        }
    }

    profile(points,width) {
        const shape=new THREE.Shape();shape.moveTo(...points[0]);
        for(const point of points.slice(1))shape.lineTo(...point);
        shape.closePath();
        const geo=new THREE.ExtrudeGeometry(shape,{depth:width,bevelEnabled:true,bevelSize:.075,bevelThickness:.07,bevelSegments:2,steps:1});
        geo.translate(0,0,-width/2);return geo.rotateY(-Math.PI/2);
    }

    car(kind,color) {
        const fire=kind==='fire',truck=kind==='truck'||fire,wagon=kind==='wagon',style=CITY_CAR_STYLES[kind];
        const long=style?.long??(truck?3.13:wagon?2.54:2.39),wide=style?.wide??(truck?1.14:1.02);
        const root=new THREE.Group();root.name=fire?'Fire engine':truck?'Plant delivery truck':style?.name||'City '+kind;
        root.userData.batVehicle=true;
        root.userData.vehicleStyle=kind;
        root.userData.vehiclePaint=color;
        const shell=new THREE.Group();root.add(shell);
        const lamps={front:[],rear:[],brake:null,on:false,braking:false,override:null};
        const paint=this.paint(color),m=this.materials,box=(...args)=>this.box(shell,...args);
        const shadow=new THREE.Mesh(new THREE.PlaneGeometry(wide*2.9,long*2.5),this.shadowMaterial);
        shadow.rotation.x=-Math.PI/2;shadow.position.y=.013;root.add(shadow);
        if(!this.profiles.has(kind)){
            this.profiles.set(kind,{
                body:this.profile([[-long+.08,.41],[-long,.74],[-long+.14,1.00],[-long+.56,1.10],
                    [long*.60,1.07],[long-.14,.91],[long-.02,.74],[long-.12,.43]],wide*1.81),
                cab:this.profile(truck?[[-.13,1.10],[-.06,2.45],[1.46,2.45],[2.06,1.94],[2.48,1.11]]:
                    [[-long*.64,1.07],[-long*.42,wagon?1.83:1.76],[-long*.27,1.89],
                        [long*.18,1.83],[long*.54,1.08]],wide*1.61)
            });
        }
        const {body,cab}=this.profiles.get(kind);
        if(!style)shell.add(new THREE.Mesh(body,paint),new THREE.Mesh(cab,m.glass));
        if(style) {
            const detail=this.makeStyledBody(shell,kind,style,paint,lamps);
            const frunk=this.makeFrunk(shell,paint,long,wide,style.hood);
            return {root,shell,wheels:this.makeStyledWheels(root,kind,style),wide,long,door:null,bumper:detail.bumper,frunk,lamps};
        }
        if(truck){
            box(paint,0,2.50,.75,1.95,.11,1.74);
            box(fire?paint:this.paint(0xe1dbc1),0,1.73,-1.45,2.20,2.00,3.18);
            box(m.iron,0,.695,-1.47,2.25,.12,3.22);
            for(const s of [-1,1]){
                box(fire?m.alloy:paint,s*1.113,1.66,-1.45,.032,.24,3.07);
                if(fire)for(const z of [-2.48,-1.5,-.52])box(m.iron,s*1.117,1.20,z,.045,.53,.82);
            }
            const cargoLabel=new THREE.Mesh(new THREE.PlaneGeometry(2.38,.52),this.deliveryLabel(fire));
            cargoLabel.position.set(1.124,1.98,-1.43);cargoLabel.rotation.y=Math.PI/2;shell.add(cargoLabel);
            const second=cargoLabel.clone();second.position.x=-1.124;second.rotation.y=-Math.PI/2;shell.add(second);
            box(m.alloy,0,1.82,-3.053,.05,1.57,.03);
        } else {
            const roof=box(paint,0,1.845,-.26,(wagon?1.62:1.54),.086,wagon?1.78:1.11);
            roof.rotation.x=-.024;
            for(const s of [-1,1]){
                box(paint,s*.84,1.248,-.18,.099,.39,.065);
                box(m.alloy,s*.962,.995,.34,.043,.041,.29);
                box(m.iron,s*.96,.68,-.02,.035,.023,long*1.45);
            }
        }
        const materials=this.lampMaterials;
        for(const s of [-1,1]){
            lamps.front.push(box(materials.front[0],s*wide*.67,.815,long-.055,.37,.192,.098));
            lamps.rear.push(box(materials.rear[0],s*wide*.71,.802,-long-.009,.36,.153,.103));
            box(m.glass,s*1.022,1.11,truck?1.08:.96,.20,.125,.24);
        }
        lamps.brake=box(materials.brake[0],0,truck?2.64:1.73,truck?-long-.061:-long*.42-.125,.58,.066,.045);
        lamps.brake.name='High-mounted brake light';
        const bumper=box(m.iron,0,.491,long+.016,wide*1.91,.164,.133);
        box(m.iron,0,.493,-long-.032,wide*1.90,.186,.141);
        box(m.alloy,0,.660,long+.077,.47,.127,.042);
        box(m.cream,0,.686,-long-.114,.40,.121,.024);
        box(m.iron,0,.733,long+.035,.68,.14,.049);
        const wheels=[];
        for(const side of [-1,1])for(const front of [false,true]){
            const pivot=new THREE.Group(),axle=new THREE.Group();
            pivot.position.set(side*wide*.92,.357,front?long*.62:-long*.62);root.add(pivot);pivot.add(axle);
            const tire=new THREE.Mesh(this.wheel,m.rubber),rim=new THREE.Mesh(this.hub,m.alloy);
            tire.rotation.z=rim.rotation.z=Math.PI/2;axle.add(tire,rim);
            for(let i=0;i<4;i++){
                const spoke=this.box(axle,m.iron,side*.145,0,0,.016,.035,.37);spoke.rotation.x=i*Math.PI/4;
            }
            wheels.push({pivot,axle,front});
        }
        const door=truck?new THREE.Group():null;
        if(door){
            door.position.set(wide*.86,1.02,1.83);shell.add(door);
            this.box(door,paint,.025,.31,-.56,.088,.65,1.12);
            this.box(door,m.glass,.025,.95,-.49,.071,.57,.91);
            this.box(door,m.alloy,.086,.49,-.88,.029,.044,.23);
        }
        return {root,shell,wheels,wide,long,door,bumper,lamps};
    }

    makeStyledBody(shell,kind,style,paint,lamps) {
        const {long:l,wide:w,hood,roof,tail,screen,back}=style,m=this.materials;
        const b=(...args)=>this.box(shell,...args);
        const wide=w*1.82;
        if(!this.styled)this.styled=new Map();
        if(!this.styled.has(kind)){
            const body=this.profile([[-l+.08,.36],[-l,.60],[-l+.09,tail-.12],[-l+.37,tail],
                [-l*.66,tail+.02],[-l*.31,.98],[l*.24,.97],[l*.66,hood],[l*.91,hood-.065],[l,hood-.26],[l-.07,.37]],wide);
            const cabin=this.profile([[l*back,tail-.07],[l*(back+.10),roof-.19],[l*(back+.23),roof],
                [-l*.13,roof+.017],[l*.07,roof-.045],[l*screen,hood-.055]],wide*.88);
            this.styled.set(kind,{body,cabin});
        }
        const {body,cabin}=this.styled.get(kind);
        shell.add(new THREE.Mesh(body,paint),new THREE.Mesh(cabin,m.glass));
        const roofLength=l*(.13-back-.27);
        b(paint,0,roof+.012,l*(back+.27)+roofLength/2,wide*.82,.071,roofLength);
        b(paint,0,hood-.018,l*.73,wide*.89,.092,l*.46);
        const low=kind==='ferrari'||kind==='bugatti';
        const classic=kind==='classic',jeep=kind==='jeep',supra=kind==='supra';
        const {front:[head],rear:[tailLens],brake:[brakeLens]}=this.lampMaterials;
        const grilleY=low?.48:hood-.40;
        b(m.iron,0,grilleY,l+.035,kind==='bugatti'?.48:wide*.68,.29,.045);
        if(kind==='bugatti'){
            const arch=new THREE.Mesh(new THREE.TorusGeometry(.235,.022,8,28),m.alloy);
            arch.scale.set(1,1.12,1);arch.position.set(0,.56,l+.071);shell.add(arch);
        }
        if(jeep)for(let i=-3;i<=3;i++)b(m.alloy,i*.11,grilleY+.06,l+.067,.036,.285,.047);
        if(kind==='mustang'){
            for(const side of [-1,1])b(m.stripe,side*.111,hood+.046,l*.72,.075,.010,l*.37);
        }
        const round=(mat,x,y,z,radius)=>{
            const lens=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,.036,20),mat);
            lens.rotation.x=Math.PI/2;lens.position.set(x,y,z);shell.add(lens);
            return lens;
        };
        for(const side of [-1,1]){
            const x=side*w*.64;
            if(classic||jeep){
                round(m.alloy,x,hood-.16,l+.049,.172);
                lamps.front.push(round(head,x,hood-.16,l+.075,.142));
            }else if(kind==='bugatti'){
                for(let i=0;i<4;i++)lamps.front.push(b(head,x+(i-1.5)*.091,hood-.168+i*side*.007,l+.055,.069,.077,.055));
            }else{
                const led=b(head,x,hood-.165,l+.048,low?.39:.42,low?.086:.132,.068);
                led.rotation.z=side*(low?.18:.09);
                lamps.front.push(led);
                if(supra)lamps.front.push(b(head,x,hood-.26,l+.05,.29,.035,.051));
            }
            if(supra||kind==='ferrari'){
                for(const offset of [-.084,.084])lamps.rear.push(round(tailLens,x+offset,tail-.21,-l-.057,.103));
            }else if(kind==='mustang'){
                for(let i=-1;i<=1;i++)lamps.rear.push(b(tailLens,x+i*.078,tail-.23,-l-.066,.05,.125,.061));
            }else if(kind==='honda'){
                lamps.rear.push(b(tailLens,x,tail-.23,-l-.066,.37,.063,.061),
                    b(tailLens,x+side*.15,tail-.17,-l-.066,.064,.14,.061));
            }else if(kind==='jeep'){
                lamps.rear.push(b(tailLens,side*w*.76,tail-.21,-l-.066,.168,.205,.061));
            }else if(classic){
                lamps.rear.push(b(tailLens,x,tail-.23,-l-.066,.36,.104,.061));
            }
            b(paint,side*wide*.455,(roof+hood)/2-.078,-.14,.060,(roof-hood)*.70,.082);
            b(m.alloy,side*wide*.538,.94,l*.064,.075,.050,.235);
            b(m.iron,side*wide*.537,.45,l*.055,.081,.111,l*1.20);
            b(m.iron,side*wide*.543,hood+.08,l*.495,.23,.115,.243);
            b(paint,side*wide*.545,hood+.115,l*.495,.223,.058,.21);
            if(low)b(m.iron,side*wide*.535,.738,-l*.52,.051,.21,.54);
        }
        if(kind==='bugatti')lamps.rear.push(b(tailLens,0,tail-.22,-l-.071,wide*.88,.057,.058));
        const slope=Math.atan2(l*.13,.19);
        const glassRear=l*(back+.23)-.069*Math.tan(slope)-.075/Math.cos(slope);
        lamps.brake=b(brakeLens,0,roof-.069,glassRear,wide*.36,.065,.043);
        lamps.brake.rotation.x=slope;
        lamps.brake.name='High-mounted brake light';
        if(supra||kind==='ferrari'){
            for(const side of [-1,1])b(paint,side*w*.63,tail+.09,-l*.86,.08,.27,.105);
            b(paint,0,tail+.245,-l*.86,wide+.11,.077,.27);
        }
        if(jeep){
            round(m.rubber,0,1.04,-l-.15,.39);round(m.alloy,0,1.04,-l-.19,.19);
            for(const x of [-w*.6,w*.6])b(m.iron,x,roof+.126,-l*.29,.08,.07,l*.94);
        }
        const bumper=b(m.iron,0,.40,l+.048,wide*1.07,.128,.126);
        b(classic?m.alloy:m.iron,0,.44,-l-.06,wide*1.06,.14,.14);
        b(m.cream,0,.62,-l-.116,.39,.119,.026);
        b(m.iron,0,.62,-l-.135,.16,.018,.011);
        return {bumper};
    }

    makeFrunk(shell,paint,long,wide,height) {
        const pivot=new THREE.Group();pivot.position.set(0,height+.033,long*.51);shell.add(pivot);
        this.box(shell,this.materials.iron,0,height+.028,long*.697,wide*1.59,.044,long*.35);
        for(const side of [-1,1])this.box(shell,this.materials.alloy,side*wide*.34,height+.072,long*.72,.22,.055,.39);
        this.box(pivot,paint,0,.048,long*.205,wide*1.69,.069,long*.407);
        this.box(pivot,this.materials.iron,0,.011,long*.21,wide*1.58,.025,long*.371);
        return pivot;
    }

    makeStyledWheels(root,kind,style) {
        const wheels=[],{long,wide}=style,m=this.materials;
        for(const side of [-1,1])for(const front of [false,true]){
            const pivot=new THREE.Group(),axle=new THREE.Group();
            pivot.position.set(side*wide*.92,.356,(front?.63:-.65)*long);root.add(pivot);pivot.add(axle);
            const tire=new THREE.Mesh(this.wheel,m.rubber);
            tire.rotation.z=Math.PI/2;
            if(kind==='jeep')pivot.scale.setScalar(1.13);
            axle.add(tire);
            const rim=new THREE.Mesh(this.hub,m.iron);rim.rotation.z=Math.PI/2;axle.add(rim);
            const count=kind==='mustang'||kind==='classic'?5:7;
            for(let i=0;i<count;i++){
                const angle=i*Math.PI*2/count,spoke=this.box(axle,m.alloy,side*.153,Math.cos(angle)*.084,Math.sin(angle)*.084,.036,.167,.038);
                spoke.rotation.x=angle;
            }
            const disc=new THREE.Mesh(this.hub,m.alloy);
            disc.rotation.z=Math.PI/2;disc.position.x=side*.166;disc.scale.set(.34,.054,.34);axle.add(disc);
            wheels.push({pivot,axle,front});
        }
        return wheels;
    }

    deliveryLabel(fire=false) {
        const key=fire?'fireLabel':'label';
        if(this[key])return this[key];
        const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;
        const ctx=canvas.getContext('2d');ctx.fillStyle=fire?'#9c292c':'#30584c';ctx.fillRect(0,0,256,64);
        ctx.fillStyle='#f4dfaa';ctx.font='bold 31px Georgia';ctx.textAlign='center';ctx.fillText(fire?'LANTERN FIRE':'Root & Trap',128,43);
        this[key]=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas)});
        return this[key];
    }

    setGlass(car, broken) {
        if(car.root.userData.multiplayerGlass===broken)return;
        car.root.userData.multiplayerGlass=broken;
        car.root.traverse(mesh=>{
            if(mesh.isMesh&&mesh.material?.userData?.breakableGlass)mesh.visible=!broken;
        });
    }

    setPlate(car,number) {
        if(!CITY_LICENSE_PLATE.test(number||'')){this.clearPlate(car);return;}
        if(car.root.userData.licensePlate===number)return;
        if(!car.plate){
            const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;
            const map=new THREE.CanvasTexture(canvas);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
            const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
            const front=new THREE.Mesh(this.plateFace,material),rear=new THREE.Mesh(this.plateFace,material);
            front.name='Front license plate';rear.name='Rear license plate';
            front.position.set(0,.57,car.long+.174);
            rear.position.set(0,car.root.userData.vehicleStyle==='jeep'?.54:.62,-car.long-.175);
            rear.rotation.y=Math.PI;
            car.shell.add(front,rear);
            car.plate={canvas,material,front,rear};
        }
        const {canvas,material}=car.plate,ctx=canvas.getContext('2d');
        ctx.fillStyle='#202a23';ctx.fillRect(0,0,512,160);
        ctx.fillStyle='#fff3cc';ctx.fillRect(8,8,496,144);
        ctx.fillStyle='#1b2720';ctx.font='bold 106px monospace';
        ctx.textBaseline='middle';ctx.textAlign='center';
        ctx.fillText(number,256,83,458);
        material.map.needsUpdate=true;
        car.root.userData.licensePlate=number;
    }

    clearPlate(car) {
        if(!car.plate)return;
        const {front,rear,material}=car.plate;
        car.shell.remove(front,rear);material.map.dispose();material.dispose();
        delete car.plate;delete car.root.userData.licensePlate;
    }

    roll(car,distance,steering=0) {
        for(const {pivot,axle,front} of car.wheels){
            axle.rotation.x-=distance/.36;
            if(front)pivot.rotation.y=steering;
        }
    }
}


class CityTraffic {
    constructor(surface,models) {
        this.surface=surface;this.models=models;this.cars=[];
        const roads=[
            [50,98,-50,50,4],[74,98,0,25,2],[74,98,-25,0,2],[74,98,25,74,2],
            [-98,-50,-50,50,4],[-74,74,-98,-50,4],[-74,74,50,98,4],
            [74,98,-74,-25,2],[-98,98,-98,98,4],[98,119,-50,74,2],
            ...surface.meadow.trafficRoutes
        ];
        const colors=[0x95504a,0x506e85,0xb6b8ac,0x44685c,0x8c7a63,0x4a6171,0x96855a,0x749196,0x544861];
        for(const [i,[x1,x2,z1,z2,count]] of roads.entries()){
            for(let lane=0;lane<2;lane++){
                const path=this.lane(x1,x2,z1,z2,lane),length=path.getLength();
                for(let j=lane;j<count;j+=2){
                    const serial=this.cars.length,types=Object.keys(CITY_CAR_STYLES),car=models.car(types[serial%types.length],colors[serial%colors.length]);
                    surface.root.add(car.root);
                    const driver={car,path,length,at:((j/count+.103+i*.174)%1)*length,
                        cruise:6.65+(serial%5)*.62,speed:4.3,meadowNight:x1>1000&&j===0};
                    this.cars.push(driver);this.place(driver);
                }
            }
        }
    }

    lane(x1,x2,z1,z2,lane) {
        const offset=lane?1.38:-1.38;
        // The greenhouse fence runs along the inside of both of these streets.
        const left=x1+(x1===50?1.43:offset),right=x2+(x2===-50?-1.43:-offset);
        const top=z1+(z1===50?1.43:offset),bottom=z2+(z2===-50?-1.43:-offset);
        const points=[[left,top],[right,top],[right,bottom],[left,bottom]]
            .map(([x,z])=>new THREE.Vector3(x,.035,z));
        if(lane)points.reverse();
        const path=new THREE.CurvePath();
        for(let i=0;i<4;i++){
            const a=points[i],b=points[(i+1)%4],c=points[(i+2)%4];
            const start=a.clone().lerp(b,Math.min(.2,2.35/a.distanceTo(b)));
            const near=b.clone().lerp(a,Math.min(.2,2.35/a.distanceTo(b)));
            const exit=b.clone().lerp(c,Math.min(.2,2.35/b.distanceTo(c)));
            path.add(new THREE.LineCurve3(start,near));path.add(new THREE.QuadraticBezierCurve3(near,b,exit));
        }
        return path;
    }

    place(driver) {
        const {car,path,length,at}=driver;
        const point=path.getPoint(at/length),ahead=path.getPoint(((at+.65)%length)/length);
        car.root.position.copy(point);
        car.root.rotation.y=Math.atan2(ahead.x-point.x,ahead.z-point.z);
    }

    update(dt,camera,player,truck,crossing=[],night=false,incident=null,recovering=false,pedestrian=null) {
        const obstacles=[player,truck,...crossing].filter(Boolean);
        for(const [i,driver] of this.cars.entries()){
            driver.active=driver.borrowed||driver.outOfCar||driver.car.root.userData.adminPinned||!night||i===0||i===8||i===19||
                driver.meadowNight||driver===incident?.driver;
            if(!driver.active)driver.car.root.visible=false;
        }
        const positions=this.cars.flatMap(driver=>driver.active?[driver.car.root]:[]);
        for(const [i,driver] of this.cars.entries()){
            const {car,path,length,at,cruise}=driver,p=car.root.position;
            driver.waitingForPedestrian=false;
            if(!driver.active||driver.borrowed)continue;
            const visible=p.distanceToSquared(camera.position)<140*140;
            car.root.visible=visible;
            if(car.root.userData.adminPinned)continue;
            if(incident?.driver===driver||driver.outOfCar){driver.speed=0;continue;}
            const heading=car.root.rotation.y,fx=Math.sin(heading),fz=Math.cos(heading);
            const ahead=path.getPoint(((at+3.75)%length)/length);
            if(pedestrian){
                const dx=pedestrian.x-p.x,dz=pedestrian.z-p.z,front=dx*fx+dz*fz;
                driver.waitingForPedestrian=front>-.45&&front<8.2&&Math.abs(dx*fz-dz*fx)<1.85||ahead.distanceToSquared(pedestrian)<4;
            }
            if(recovering&&player&&p.distanceToSquared(player.position)<7.1*7.1){
                const away=p.clone().sub(player.position);
                const back=path.getPoint(((at-.15+length)%length)/length);
                const forward=path.getPoint(((at+.15)%length)/length);
                const direction=back.distanceToSquared(player.position)>forward.distanceToSquared(player.position)?-1:1;
                const next=(at+dt*2.35*direction+length)%length,space=path.getPoint(next/length);
                const free=[...positions,...obstacles].every(root=>root===car.root||root===player||
                    space.distanceToSquared(root.position)>=Math.min(15.5,p.distanceToSquared(root.position)-.02));
                if(free&&space.distanceToSquared(player.position)>away.lengthSq()){
                    driver.at=next;driver.speed=0;this.place(driver);this.models.roll(car,dt*2.35*direction);
                }
                continue;
            }
            const wait=[...positions,...obstacles].some((root,k)=>{
                if(root===car.root)return false;
                const dx=root.position.x-p.x,dz=root.position.z-p.z;
                const front=dx*fx+dz*fz,side=dx*fz-dz*fx;
                return front>.27&&front<6.5&&Math.abs(side)<1.58||
                    front>-.26&&front<5.4&&root.position.distanceToSquared(ahead)<5.1&&(k<i||obstacles.includes(root));
            })||driver.waitingForPedestrian||Boolean(incident?.blocks(driver));
            driver.speed=THREE.MathUtils.lerp(driver.speed,wait?0:cruise,Math.min(1,dt*(wait?5:1.8)));
            const distance=driver.speed*dt;
            const next=(at+distance)%length,point=path.getPoint(next/length);
            if(pedestrian&&point.distanceToSquared(pedestrian)<(car.long+1.2)**2&&
                point.distanceToSquared(pedestrian)<p.distanceToSquared(pedestrian)){
                driver.speed=0;continue;
            }
            const encroaches=[player,truck].some(root=>root&&
                point.distanceToSquared(root.position)<(car.long+1.65)**2&&
                point.distanceToSquared(root.position)<p.distanceToSquared(root.position)-.0001);
            if(encroaches){driver.speed=0;continue;}
            driver.at=next;this.place(driver);
            if(visible)this.models.roll(car,distance);
        }
    }
}

class CityDriving {
    static plateAt(date=new Date()) {
        return [date.getHours(),date.getMinutes(),date.getSeconds()].map(value=>String(value).padStart(2,'0')).join('');
    }

    constructor(neighborhood,display) {
        this.neighborhood=neighborhood;
        const {city,buildings,models}=neighborhood;
        this.city=city;this.market=city.market;this.camera=city.camera;this.surface=city.surface;this.models=models;
        this.tuning={shape:'classic',color:'#367a73',size:'standard',speed:'stock',acceleration:'stock',deceleration:'stock',grip:'stock',strength:'stock',
            warranty:false,plate:CityDriving.plateAt(),plateCustomized:false};
        this.controlSensitivity=CITY_CONTROL_SENSITIVITY.defaultValue;
        this.car=models.car(this.tuning.shape,0x367a73);this.car.root.name='Your car';
        models.setPlate(this.car,this.tuning.plate);
        this.car.root.position.copy(buildings.home.parking);this.car.root.rotation.y=Math.PI;this.surface.root.add(this.car.root);
        this.headlightBeams=new THREE.Group();
        this.headlightBeams.name='Headlight beams';this.headlightBeams.visible=false;
        this.beams=[-1,1].map(side=>{
            const light=new THREE.SpotLight(0xfff0d8,2.4,32,Math.PI/8,.47,1);
            this.headlightBeams.add(light,light.target);
            return {light,side};
        });
        this.layer='surface';this.layerChangedAt=-Infinity;
        this.lowerRoot=new THREE.Group();this.lowerRoot.name='Driveable vehicles below the lake';
        this.market.scene.add(this.lowerRoot);this.lowerRoot.visible=false;
        this.parkedBox=new THREE.Box3();this.parkedLowerBox=new THREE.Box3();
        this.surface.garden.colliders.push(this.parkedBox);this.market.colliders.push(this.parkedLowerBox);
        this.speed=0;this.damage=0;this.driving=false;this.rearView=false;this.keys=new Set();
        this.waterVelocity=new THREE.Vector3();this.diving=null;
        this.impactAt=-Infinity;this.steering=0;this.updateParkedBox();
        this.hud=document.createElement('aside');this.hud.className='driving-hud';this.hud.hidden=true;
        this.hud.innerHTML='<div><strong>0</strong><span> km/h</span></div><meter min="0" max="100" value="0" aria-label="Vehicle damage"></meter><p></p><small>WASD drive · E exit · Y trunk</small>';
        this.cockpitView=new THREE.Group();this.cockpitView.name='Dashboard';this.cockpitView.visible=false;
        this.camera.add(this.cockpitView);
        models.box(this.cockpitView,models.materials.iron,0,-.69,-1.36,2.64,.34,.67);
        models.box(this.cockpitView,models.materials.glass,-.27,-.53,-1.29,.46,.11,.22);
        this.steeringWheel=new THREE.Mesh(new THREE.TorusGeometry(.19,.036,10,28),models.materials.rubber);
        this.steeringWheel.position.set(-.27,-.54,-1.04);
        this.steeringWheel.rotation.x=-.22;this.cockpitView.add(this.steeringWheel);
        models.box(this.steeringWheel,models.materials.iron,0,0,0,.31,.031,.041);
        display.append(this.hud);this.speedDisplay=this.hud.querySelector('strong');
        this.damageMeter=this.hud.querySelector('meter');this.damageDisplay=this.hud.querySelector('p');
        const smokeMaterial=new THREE.MeshBasicMaterial({color:0x69716b,transparent:true,opacity:.43,depthWrite:false});
        this.smoke=new THREE.Mesh(new THREE.IcosahedronGeometry(1,1),smokeMaterial);
        this.smoke.visible=false;this.car.root.add(this.smoke);
        this.scuffs=[];
        for(let i=0;i<3;i++){
            const mark=models.box(this.car.shell,models.materials.iron,.37+i*.13,.827-i*.08,this.car.long-.012,.31,.024,.027);
            mark.rotation.z=-.33;mark.visible=false;this.scuffs.push(mark);
        }
    }

    get position(){return this.car.root.position;}
    get heading(){return this.car.root.rotation.y;}

    lightPeriod() {
        const elapsed=this.city.atmosphere.state?.seconds??0;
        const minute=WorldClock.minutesAt(elapsed),day=Math.floor(elapsed/WorldClock.cycleSeconds);
        const night=minute>=20*60||minute<WorldClock.startMinutes;
        return day*2+Number(night);
    }

    lightsOn(car=this.car,period=this.lightPeriod()) {
        const override=car.lamps.override;
        return override?.period===period?override.on:period%2===1;
    }

    toggleLights() {
        const period=this.lightPeriod();
        const on=!this.lightsOn(this.car,period);
        this.car.lamps.override={on,period};
        this.updateLights(this.neighborhood.playerLayer());
        window.activeNurseryGame?.persistence?.queueSave();
        return on;
    }

    updateLights(layer) {
        const period=this.lightPeriod(),car=this.car;
        for(const vehicle of [car,this.borrowed?.car]){
            if(!vehicle)continue;
            if(vehicle.lamps.override?.period!==period)vehicle.lamps.override=null;
            this.models.setLights(vehicle,this.lightsOn(vehicle,period),vehicle===car&&this.driving&&this.keys.has('KeyS'));
        }
        if(this.headlightBeams.parent!==car.root){
            car.root.add(this.headlightBeams);
            const y=car.lamps.front[0].position.y;
            for(const {light,side} of this.beams){
                light.position.set(side*car.wide*.64,y,car.long+.14);
                light.target.position.set(side*car.wide*.86,.06,car.long+17);
            }
        }
        this.headlightBeams.visible=car.lamps.on&&this.layer===layer;
    }

    updateParkedBox() {
        this.parkedBox.makeEmpty();this.parkedLowerBox.makeEmpty();
        this.car.root.impactBlocker=this.layer==='surface'?this.parkedBox:this.parkedLowerBox;
        if(this.driving)return;
        if(this.layer==='surface')this.bounds(this.parkedBox,this.car,this.position,this.heading);
        if(this.layer==='lower'){
            this.bounds(this.parkedLowerBox,this.car,this.position,this.heading);
            this.parkedLowerBox.translate(this.market.root.position.clone().negate());
        }
    }

    moveVehicleTo(layer) {
        this.layer=layer;
        const parent=layer==='ocean'?this.city.ocean.root:layer==='lower'?this.lowerRoot:this.surface.root;
        parent.add(this.car.root);
    }

    bounds(box,car,point,heading) {
        const s=Math.abs(Math.sin(heading)),c=Math.abs(Math.cos(heading));
        const scale=car.root.scale.x,dx=(car.wide*c+car.long*s)*scale,dz=(car.wide*s+car.long*c)*scale;
        box.min.set(point.x-dx,point.y+.10,point.z-dz);box.max.set(point.x+dx,point.y+1.87*scale,point.z+dz);
        return box;
    }

    enter() {
        if(this.layer!==this.neighborhood.playerLayer())return;
        if(this.neighborhood.garage?.job){this.city.notice('Mechanic','Wait for the service to finish.');return;}
        if(this.market.hasUnpaidPlant()||this.market.seedSystem.isComplimentaryHeld()){
            this.city.notice('Your car','Finish checkout or return the nursery seed tray before getting in.');return;
        }
        this.neighborhood.stopMovement();this.cockpit=false;this.rearView=false;this.driving=true;this.stop();this.steering=0;this.updateParkedBox();
        this.moveCamera(1);
        this.city.notice('Your car',this.layer==='surface'?'WASD to drive · E to get out · Y for the trunk.':
            'Look in any direction and use WASD to drive underwater.');
    }

    summon(layer,now){
        const {camera,market}=this,airport=this.neighborhood.airport;
        if(!layer||this.driving||this.neighborhood.garage.job||airport.flight?.car||
            airport.region(camera.position)==='cabin'||market.hasUnpaidPlant()||market.seedSystem.isComplimentaryHeld())return false;
        const hotel=this.neighborhood.meadow.whiteglass;
        const hotelLevel=hotel.levelAt(camera.position);
        if(layer==='surface'&&hotelLevel!==null&&hotelLevel>=0){
            this.city.notice('Your car','Summon your car in the hotel garage or outside.');
            return false;
        }
        const direction=camera.getWorldDirection(new THREE.Vector3());
        const heading=Math.atan2(direction.x,direction.z);
        const origin=camera.position.clone();
        if(layer==='surface')origin.y=this.neighborhood.buildings.floorAt(origin,2)+.08;
        else if(layer==='lower')origin.y=market.backup.inside(origin)?market.root.position.y+.14:camera.position.y-1.55;
        else origin.y=Math.max(this.city.ocean.bottomY+.35,origin.y-1.55);
        const forward=new THREE.Vector3(Math.sin(heading),0,Math.cos(heading)),side=new THREE.Vector3(forward.z,0,-forward.x);
        const bounds=new THREE.Box3();
        const point=[[0,3.55],[2.55,2.75],[-2.55,2.75],[3.45,0],[-3.45,0],[0,-3.55]].map(([across,along])=>
            origin.clone().addScaledVector(side,across).addScaledVector(forward,along)).find(spot=>{
            this.bounds(bounds,this.car,spot,heading);
            if(WorldCollision.inside(camera.position,WorldCollision.boxBounds(bounds,.38,2)))return false;
            if(layer==='surface'){
                const level=hotel.levelAt(spot,0);
                return (level===null||level<0)&&!this.overLake(spot,.5)&&!this.blocked(spot,heading);
            }
            if(layer==='lower')bounds.translate(market.root.position.clone().negate());
            return layer!=='lower'||!market.colliders.some(box=>box!==this.parkedLowerBox&&box.intersectsBox(bounds));
        });
        if(!point){this.city.notice('Your car','Stand in a wider clear space to summon your car.');return false;}
        this.stop();this.steering=0;this.cockpit=false;this.car.shell.visible=true;
        this.car.root.rotation.y=heading;
        this.moveVehicleTo(layer);this.position.copy(point);
        this.layerChangedAt=now;this.updateParkedBox();
        this.city.notice('Your car','Parked nearby · E to get in.');
        window.activeNurseryGame?.persistence?.save();
        return true;
    }

    borrow(car,damage,release){
        if(car.root.userData.remotePlayerId||this.driving||this.market.hasUnpaidPlant()||this.market.seedSystem.isComplimentaryHeld())return false;
        this.borrowed={car:this.car,layer:this.layer,damage:this.damage,tuning:this.tuning,scuffs:this.scuffs,
            release,saved:this.snapshot()};
        this.car=car;this.layer='surface';this.damage=damage;this.scuffs=[];
        this.tuning={speed:'stock',acceleration:'stock',deceleration:'stock',strength:'stock',grip:'stock'};
        this.neighborhood.stopMovement();this.rearView=false;this.driving=true;this.stop();this.steering=0;
        this.updateParkedBox();this.moveCamera(1);return true;
    }

    stop() {
        this.speed=0;this.waterVelocity.set(0,0,0);this.keys.clear();
        this.models.setLights(this.car,this.car.lamps.on);
    }

    exitPoint() {
        const mark=this.position,angle=this.heading,side=new THREE.Vector3(Math.cos(angle),0,-Math.sin(angle));
        const front=new THREE.Vector3(Math.sin(angle),0,Math.cos(angle));
        const ocean=this.city.ocean,below=this.layer==='lower',submerged=this.layer==='ocean';
        const {garden}=this.surface;
        const boxes=below?this.market.colliders.concat(this.market.buildings.map(building=>building.doorBox)).
            filter(box=>box!==this.parkedLowerBox):garden.colliders.filter(box=>box!==this.parkedBox);
        for(const offset of [[1.73,0],[-1.73,0],[1.86,-1.08],[-1.86,-1.08],[0,-3.18],[0,3.18],[3.4,0],[-3.4,0]]) {
            const point=mark.clone().addScaledVector(side,offset[0]).addScaledVector(front,offset[1]);
            if(submerged){
                point.y=THREE.MathUtils.clamp(mark.y+1.4,ocean.bottomY+1.5,ocean.topY-1.7);
                if(Math.hypot(point.x-ocean.center.x,point.z-ocean.center.z)<ocean.radius-2)return point;
                continue;
            }
            if(below){
                point.y=this.market.root.position.y+2;
                const local=point.clone().sub(this.market.root.position);
                if(Math.hypot(local.x,local.z)<this.market.radius-2&&!WorldCollision.firstBlocker(local,boxes,[],.38,2))return point;
                continue;
            }
            point.y=2+this.neighborhood.buildings.floorAt(point.clone().setY(mark.y+2),2);
            const edge=this.surface.boundary-1.15;
            if(this.neighborhood.airport.region(mark)==='city'&&(Math.abs(point.x)>edge||Math.abs(point.z)>edge)||this.overLake(point,.50))continue;
            if(!WorldCollision.firstBlocker(point,boxes,garden.greenhouses,.38,2))return point;
        }
        return null;
    }

    exit() {
        this.stop();
        if(this.diving||this.ramp){this.city.notice('Your car','Wait until the car reaches the landing.');return;}
        const point=this.exitPoint();
        if(!point){this.city.notice('Your car','Move to an open spot to get out.');return;}
        if(this.layer==='lower')this.position.y=this.market.root.position.y+.15;
        this.car.root.rotation.x=0;
        this.driving=false;this.cockpit=false;this.rearView=false;this.car.shell.visible=true;this.hud.hidden=true;
        const parked=this.position.clone();
        if(this.borrowed){
            const old=this.borrowed,damage=this.damage;
            this.borrowed=null;this.car=old.car;this.layer=old.layer;this.tuning=old.tuning;
            this.scuffs=old.scuffs;this.damage=old.damage;
            old.release(damage);
        }
        const item=this.market.storage.current();
        if(item)item.model.visible=true;
        this.updateParkedBox();this.camera.position.copy(point);
        this.camera.lookAt(parked.setY(point.y));
        this.neighborhood.stopMovement();
    }

    keyDown(event,controls) {
        if(event.code==='Escape'){controls.unlock();this.keys.clear();return;}
        if(event.code==='KeyE'&&!event.repeat){if(!this.neighborhood.airport.driverAction())this.exit();return;}
        if(event.code==='KeyF'&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
            event.preventDefault();
            if(!event.repeat)this.toggleLights();
            return;
        }
        if(event.code==='KeyR'&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
            event.preventDefault();
            if(!event.repeat){
                this.rearView=!this.rearView;
                if(!this.ramp&&(this.layer==='ocean'||this.layer==='lower'&&!this.market.backup.inside(this.position)))
                    this.flipLookDirection();
                this.moveCamera(1);
                window.activeNurseryGame?.persistence?.queueSave();
            }
            return;
        }
        if(event.code==='KeyG'&&!event.repeat&&!this.borrowed&&this.neighborhood.garage?.tryOpen())return;
        if(event.code==='KeyG'&&!event.repeat&&this.nearGate()){
            this.surface.gateOpen=true;
            this.city.notice('Garden gate','Gate open. Drive through with WASD.');
            return;
        }
        if(['KeyW','KeyA','KeyS','KeyD'].includes(event.code)){
            event.preventDefault();this.keys.add(event.code);
        }
    }

    insideGardens(point) {
        return Math.abs(point.x)<this.surface.inner&&Math.abs(point.z)<this.surface.inner;
    }

    nearGate() {
        return this.layer==='surface'&&Math.abs(this.position.x-this.surface.inner)<10&&Math.abs(this.position.z)<4.8;
    }

    overLake(point,offset=0) {
        const {lake,lakeRadius}=this.neighborhood;
        return Math.hypot(point.x-lake.x,point.z-lake.z)<lakeRadius+offset;
    }

    repairCost() {
        const base=1000+100*Math.max(0,Math.floor((this.damage-1)*.49));
        return this.tuning.warranty?Math.round(base/2):base;
    }

    atMechanic() {
        const s=this.neighborhood.buildings.garage.service;
        return this.layer==='surface'&&Math.hypot(this.position.x-s.x,this.position.z-s.z)<3.55;
    }

    repair() {return this.neighborhood.garage.requestRepair();}

    configure(tuning) {
        const {shape,color,size}=tuning,old=this.car,root=old.root,previous=this.tuning;
        if(shape!==previous.shape||color!==previous.color){
            const next=this.models.car(shape,Number('0x'+color.slice(1)));
            this.models.clearPlate(old);
            next.lamps.override=old.lamps.override;
            const parent=root.parent;
            next.root.name='Your car';next.root.position.copy(root.position);next.root.rotation.copy(root.rotation);
            if(parent){parent.remove(root);parent.add(next.root);}
            next.root.add(this.smoke);
            this.car=next;this.scuffs=[];
            for(let i=0;i<3;i++){
                const mark=this.models.box(next.shell,this.models.materials.iron,.37+i*.13,.72-i*.07,next.long+.044,.29,.024,.029);
                mark.rotation.z=-.33;this.scuffs.push(mark);
            }
        }
        const plate=typeof tuning.plate==='string'&&CITY_LICENSE_PLATE.test(tuning.plate)?tuning.plate:previous.plate;
        this.tuning={...tuning,plate};
        this.models.setPlate(this.car,this.tuning.plate);
        this.car.root.scale.setScalar({compact:.86,standard:1,large:1.17}[size]||1);
        if(this.car!==old)this.neighborhood.trunk?.attachToCar();
        this.updateParkedBox();
    }

    setRoomJoinPlate() {
        const tuning=this.borrowed?.tuning??this.tuning;
        if(tuning.plateCustomized)return;
        tuning.plate=CityDriving.plateAt();
        this.models.setPlate(this.borrowed?.car??this.car,tuning.plate);
        if(this.borrowed)this.borrowed.saved.tuning.plate=tuning.plate;
        window.activeNurseryGame?.persistence?.queueSave();
    }

    distanceFromBody(feet,position=this.position,heading=this.heading) {
        const dx=feet.x-position.x,dz=feet.z-position.z,c=Math.cos(heading),s=Math.sin(heading),scale=this.car.root.scale.x;
        return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-this.car.wide*scale),
            Math.max(0,Math.abs(dx*s+dz*c)-this.car.long*scale));
    }

    penetration(box,point,fx,fz) {
        if(box.max.y<point.y+.28||box.min.y>point.y+1.63||box.isEmpty())return 0;
        const scale=this.car.root.scale.x,wide=this.car.wide*scale,long=this.car.long*scale,hx=(box.max.x-box.min.x)/2,hz=(box.max.z-box.min.z)/2;
        const dx=(box.max.x+box.min.x)/2-point.x,dz=(box.max.z+box.min.z)/2-point.z;
        const ax=Math.abs(fx),az=Math.abs(fz);
        return Math.max(0,Math.min(hx+wide*az+long*ax-Math.abs(dx),hz+wide*ax+long*az-Math.abs(dz),
            long+hx*ax+hz*az-Math.abs(dx*fx+dz*fz),wide+hx*az+hz*ax-Math.abs(dx*fz-dz*fx)));
    }

    blocked(point,heading,escape=false) {
        const limit=this.surface.boundary-1.9,fx=Math.sin(heading),fz=Math.cos(heading);
        const oldFx=Math.sin(this.heading),oldFz=Math.cos(this.heading);
        const blocks=(box,moving=false)=>{
            const depth=this.penetration(box,point,fx,fz);
            if(!depth)return false;
            const previous=this.penetration(box,this.position,oldFx,oldFz);
            if(!escape||!previous)return true;
            if(moving)return false;
            return depth>previous+.00001;
        };
        if(this.surface.fenceColliders.some(box=>blocks(box)))return 'fence';
        if(this.insideGardens(point))return null;
        const region=this.neighborhood.airport.region(point);
        if(region==='city'&&Math.max(Math.abs(point.x),Math.abs(point.z))>Math.max(limit,escape?Math.abs(this.position.x):0,escape?Math.abs(this.position.z):0))return 'city';
        if(region!=='city'){
            const safe=point.clone();
            this.neighborhood.airport.constrain(safe);
            if(safe.distanceToSquared(point)>.01)return 'city';
        }
        if(this.neighborhood.airport.hubs.some(hub=>blocks(hub.vip.gate)))return 'vip-barrier';
        if(this.surface.garden.colliders.some(box=>box!==this.parkedBox&&blocks(box)))return 'city';
        const box=new THREE.Box3();
        for(const car of this.neighborhood.roadVehicles()){
            if(car===this.car)continue;
            if(car.root.position.distanceToSquared(point)>100)continue;
            this.bounds(box,car,car.root.position,car.root.rotation.y);
            if(blocks(box,true))return 'city';
        }
        return null;
    }

    multiplayerCollision(point,heading,now) {
        const multiplayer=this.neighborhood.menus.multiplayer;
        if(!multiplayer?.room)return false;
        const fx=Math.sin(heading),fz=Math.cos(heading);
        const box=new THREE.Box3(),center=new THREE.Vector3();
        for(const peer of multiplayer.peers.values()){
            const car=peer.car?.model;
            if(!car?.root.visible||peer.state?.car?.layer!==this.layer)continue;
            car.root.getWorldPosition(center);
            if(center.distanceToSquared(point)>65)continue;
            this.bounds(box,car,center,car.root.rotation.y);
            if(this.penetration(box,point,fx,fz)<=this.penetration(box,this.position,Math.sin(this.heading),Math.cos(this.heading))+.0001)continue;
            const speed=Math.abs(this.speed);
            this.speed=0;
            if(speed>=2.3&&now-this.impactAt>=480){
                this.impactAt=now;
                multiplayer.play.sendCombat({kind:'crash',target:peer.id,speed});
            }
            return true;
        }
        return false;
    }

    multiplayerDamage(amount,glass) {
        this.damage=Math.min(100,this.damage+amount);
        if(glass)this.models.setGlass(this.car,true);
        this.city.notice('Car damage',this.damage+'% damage.',3000);
        window.activeNurseryGame?.persistence?.queueSave();
    }

    steeringInput(locked) {
        if(!locked)return 0;
        return (Number(this.keys.has('KeyA'))-Number(this.keys.has('KeyD')))*this.controlSensitivity/100;
    }

    surfaceStep(dt,locked,now) {
        const pressed=key=>locked&&this.keys.has(key);
        const accelerator=pressed('KeyS')?-1:Number(pressed('KeyW'));
        const steer=this.steeringInput(locked);
        const max=({stock:19,sport:23,track:27}[this.tuning.speed]||19)*(1-this.damage*.0068),target=accelerator>0?max:accelerator<0?-5.3:0;
        const acceleration={stock:5.4,sport:8,track:11.5}[this.tuning.acceleration]||5.4;
        const braking={stock:6.2,sport:9.1,track:13.4}[this.tuning.deceleration]||6.2;
        const thrust=accelerator&&this.speed*accelerator>=0?acceleration:braking*(accelerator?12/6.2:1);
        this.speed=THREE.MathUtils.clamp(target,this.speed-dt*thrust,this.speed+dt*thrust);
        this.steering=THREE.MathUtils.lerp(this.steering,steer*({stock:.54,road:.62,rally:.70}[this.tuning.grip]||.54),Math.min(1,dt*9));
        const distance=this.speed*dt,steps=Math.max(1,Math.ceil(Math.abs(distance)/.27));
        const delta=distance/steps,turn=this.steering*delta/(2.38+.082*Math.abs(this.speed));
        let moved=0;
        const hotel=this.neighborhood.meadow.whiteglass;
        const encounters=this.neighborhood.encounters;
        const civilians=Math.abs(distance)>.0001?encounters.civiliansNearCar(distance):[];
        for(let i=0;i<steps;i++){
            let heading=this.heading+turn;
            const point=this.position.clone();
            point.x+=Math.sin(heading)*delta;point.z+=Math.cos(heading)*delta;
            const hotelFloor=hotel.floorAt(point,0);
            if(hotelFloor!=null&&hotelFloor<=0)point.y=hotelFloor+.035;
            if(!this.borrowed&&accelerator>0&&this.beginRamp(point,heading,now))return;
            if(Math.abs(delta)>.0001){
                let obstacle=this.blocked(point,heading,delta<0);
                if(obstacle&&delta<0&&Math.abs(turn)>.00001){
                    heading=this.heading;point.copy(this.position);
                    point.x+=Math.sin(heading)*delta;point.z+=Math.cos(heading)*delta;
                    const reverseFloor=hotel.floorAt(point,0);
                    if(reverseFloor!=null&&reverseFloor<=0)point.y=reverseFloor+.035;
                    obstacle=this.blocked(point,heading,true);
                }
                if(obstacle){
                    if(obstacle==='vip-barrier')this.stop();
                    else this.crash(now);
                    break;
                }
            }
            if(this.multiplayerCollision(point,heading,now))break;
            if(civilians.length)encounters.bumpCivilians(civilians,point,heading,now);
            this.car.root.rotation.y=heading;
            if(this.borrowed&&this.overLake(point,-.60)){this.speed=0;break;}
            const home=this.neighborhood.buildings.home;
            const driveway=Math.abs(point.x-home.parking.x)<1.87&&Math.abs(point.z-home.parking.z)<3.14;
            if(hotelFloor==null||hotelFloor>0)point.y=THREE.MathUtils.lerp(point.y,driveway?.18:.035,Math.min(1,dt*15/steps));
            this.position.copy(point);moved+=delta;
            if(!this.borrowed&&now>=this.layerChangedAt+1500&&this.overLake(point,-.64)){
                this.switchLayer('lower',point,now);
                this.diving={start:point.y,elapsed:0};break;
            }
        }
        this.models.roll(this.car,moved,this.steering);
    }

    switchLayer(layer,point,now) {
        const rotation=this.camera.quaternion.clone();
        this.neighborhood.setPlayerLayer(layer,now);
        this.moveVehicleTo(layer);this.position.copy(point);
        this.camera.quaternion.copy(rotation);
        this.layerChangedAt=now;
        this.speed=0;this.waterVelocity.set(0,0,0);
        this.car.root.rotation.x=0;
        this.moveCamera(1);
    }

    lowerBoundary(point) {
        const local=point.clone().sub(this.market.root.position),home=this.market.workplace;
        return Math.abs(local.x-home.x)<home.width/2+1.4&&Math.abs(local.z-home.z)<home.depth/2+1.55;
    }

    beginRamp(point,heading,now){
        const {topZ,bottomZ,bottomX,topX}=BackupGreenhouse;
        const descending=this.layer==='surface',z=descending?topZ+.52:bottomZ-3.35;
        const x=descending?topX:bottomX;
        if(Math.abs(point.x-x)>1.35||Math.abs(point.z-z)>1.06||
            Math.cos(heading)*(descending?-1:1)<.62||now<(this.rampCooldown||0))return false;
        this.ramp={descending,z};
        this.speed=0;this.waterVelocity.set(0,0,0);
        this.city.notice('Backup greenhouse','Hold W to drive along the ramp.');
        return true;
    }

    rampStep(dt,locked,now){
        const ramp=this.ramp,backup=this.market.backup,dir=ramp.descending?-1:1;
        const speed=locked?(this.keys.has('KeyW')?5.8:this.keys.has('KeyS')?-3:0):0;
        if(!speed)return;
        const {topZ,bottomZ,topX,bottomX}=BackupGreenhouse;
        ramp.z=THREE.MathUtils.clamp(ramp.z+speed*dt*dir,bottomZ-4.2,topZ+3.0);
        const end=ramp.descending?(ramp.z<=bottomZ-4||ramp.z>=topZ+2):(ramp.z>=topZ+2||ramp.z<=bottomZ-4);
        const y=backup.elevationAt(ramp.z)+.12;
        const x=ramp.z>=topZ?topX:ramp.z<=bottomZ?bottomX:BackupGreenhouse.centerAt(ramp.z);
        const layer=y<-7.8?'lower':'surface';
        if(layer!==this.layer){
            this.neighborhood.setPlayerLayer(layer,now);
            this.moveVehicleTo(layer);
        }
        this.position.set(x,y,ramp.z);
        const yaw=Math.atan2(bottomX-topX,bottomZ-topZ);
        this.car.root.rotation.y=yaw+(ramp.descending?0:Math.PI);
        const slope=Math.atan2(-backup.floor,topZ-bottomZ);
        this.car.root.rotation.x=ramp.z<topZ-.9&&ramp.z>bottomZ?(ramp.descending?slope:-slope):0;
        this.speed=speed;this.models.roll(this.car,speed*dt);
        if(end){
            this.ramp=null;this.rampCooldown=now+1100;
            this.car.root.rotation.x=0;this.stop();
        }
    }

    backupStep(dt,locked,now){
        const direction=locked?(Number(this.keys.has('KeyW'))-Number(this.keys.has('KeyS'))):0;
        const steer=this.steeringInput(locked);
        const setting=direction&&this.speed*direction>=0?this.tuning.acceleration:this.tuning.deceleration;
        const response={stock:5,sport:7.2,track:10}[setting]||5;
        this.speed=THREE.MathUtils.lerp(this.speed,direction*5.5,Math.min(1,dt*response));
        if(Math.abs(this.speed)<.04)return;
        const heading=this.heading+steer*dt*1.12*Math.sign(this.speed);
        const next=this.position.clone().addScaledVector(new THREE.Vector3(Math.sin(heading),0,Math.cos(heading)),this.speed*dt);
        if(direction>0&&this.beginRamp(next,heading,now))return;
        if(this.multiplayerCollision(next,heading,now))return;
        const box=new THREE.Box3();
        this.bounds(box,this.car,next,heading);
        box.translate(this.market.root.position.clone().negate());
        if(this.market.colliders.some(solid=>solid!==this.parkedLowerBox&&solid.intersectsBox(box))){
            this.crash(now);return;
        }
        if(Math.abs(next.x-this.market.backup.x)>this.market.backup.width/2-1.25||next.z>this.market.backup.front+.7){this.stop();return;}
        this.car.root.rotation.y=heading;this.position.copy(next);
        this.models.roll(this.car,this.speed*dt,steer*.48);
    }

    waterStep(dt,locked,now) {
        const ocean=this.city.ocean,lower=this.layer==='lower';
        if(this.diving){
            const d=this.diving;d.elapsed+=dt;
            this.position.y=THREE.MathUtils.lerp(d.start,this.market.root.position.y+1.1,Math.min(1,(d.elapsed/1.05)**1.6));
            if(d.elapsed>=1.05)this.diving=null;
            return;
        }
        const ship=this.position,forward=this.camera.getWorldDirection(new THREE.Vector3());
        const right=new THREE.Vector3(1,0,0).applyQuaternion(this.camera.quaternion);
        // Underwater steering follows the mouse, even when the camera is looking back.
        if(this.rearView){
            forward.set(-forward.x,forward.y,-forward.z);
            right.set(-right.x,right.y,-right.z);
        }
        const pressed=key=>locked&&this.keys.has(key);
        const steer=this.steeringInput(locked);
        const desired=forward.multiplyScalar(Number(pressed('KeyW'))-Number(pressed('KeyS')))
            .addScaledVector(right,-steer);
        if(desired.lengthSq()>1)desired.normalize();
        desired.multiplyScalar(13.5);
        const setting=desired.lengthSq()&&desired.dot(this.waterVelocity)>=0?this.tuning.acceleration:this.tuning.deceleration;
        const response={stock:6.6,sport:9.4,track:12.2}[setting]||6.6;
        this.waterVelocity.lerp(desired,Math.min(1,dt*response));
        const next=ship.clone().addScaledVector(this.waterVelocity,dt);
        const center=lower?this.market.root.position:ocean.center,radius=(lower?this.market.radius:ocean.radius)-2.15;
        const x=next.x-center.x,z=next.z-center.z,length=Math.hypot(x,z);
        if(length>radius){next.x=center.x+x/length*radius;next.z=center.z+z/length*radius;}
        const floor=lower?center.y+.25:ocean.bottomY+.25;
        const ceiling=lower?(this.overLake(next,-.60)?.10:-1.75):ocean.topY-2.6;
        next.y=THREE.MathUtils.clamp(next.y,floor,ceiling);
        if(lower&&this.lowerBoundary(next)){
            next.x=ship.x;next.z=ship.z;this.waterVelocity.x=0;this.waterVelocity.z=0;
            if(now-this.nurseryNoticeAt>1500||!this.nurseryNoticeAt){
                this.nurseryNoticeAt=now;this.city.notice('Your car','Park outside the nursery and go in on foot.',2400);
            }
        }
        const delta=next.clone().sub(ship);
        this.speed=delta.length()/Math.max(.001,dt);
        if(this.multiplayerCollision(next,this.heading,now)){this.waterVelocity.set(0,0,0);return;}
        if(delta.lengthSq()>.0002){
            const angle=Math.atan2(delta.x,delta.z),turn=angle-this.heading;
            const turnResponse=steer?6*this.controlSensitivity/100:6;
            if(Math.hypot(delta.x,delta.z)>.015)this.car.root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*turnResponse);
            const pitch=-Math.atan2(delta.y,Math.max(.03,Math.hypot(delta.x,delta.z)));
            this.car.root.rotation.x=THREE.MathUtils.lerp(this.car.root.rotation.x,pitch*.77,Math.min(1,dt*7));
        }
        ship.copy(next);
        if(now<this.layerChangedAt+1400)return;
        if(lower&&ship.y>-.82&&this.overLake(ship,-.62)){
            const {lake,lakeRadius}=this.neighborhood;
            const direction=new THREE.Vector3(ship.x-lake.x,0,ship.z-lake.z);
            if(direction.lengthSq()<.45)direction.set(Math.sin(this.heading),0,Math.cos(this.heading));
            const shore=lake.clone().addScaledVector(direction.normalize(),lakeRadius+2.35).setY(.10);
            this.switchLayer('surface',shore,now);
            return;
        }
        if(lower&&ship.y<this.market.root.position.y+4.7&&
            Math.hypot(ship.x-ocean.tunnelEntrance.x,ship.z-ocean.tunnelEntrance.z)<2.85) {
            this.switchLayer('ocean',new THREE.Vector3(ocean.center.x,ocean.topY-6.5,ocean.center.z+11),now);
            this.faceTravelDirection(new THREE.Vector3(ocean.center.x,ocean.bottomY+6,ocean.center.z-4));return;
        }
        if(!lower&&ship.y>ocean.topY-3.05&&
            Math.hypot(ship.x-ocean.returnPoint.x,ship.z-ocean.returnPoint.z)<ocean.portalRadius-.1){
            const outside=ocean.tunnelEntrance.clone().addScaledVector(ocean.tunnelDirection,-6).add(new THREE.Vector3(0,1.7,0));
            this.switchLayer('lower',outside,now);
            this.faceTravelDirection(outside.clone().addScaledVector(ocean.tunnelDirection,-10));
        }
    }

    crash(now) {
        const impact=Math.abs(this.speed);this.speed=0;
        if(impact<2.3||now<this.impactAt+480)return;
        this.impactAt=now;
        const severity=THREE.MathUtils.clamp((impact-2.3)/(19-2.3),0,1);
        const damage=this.tuning.strength==='armored'?1:this.tuning.strength==='reinforced'?
            Math.round(5+15*severity):Math.round(10+20*severity);
        this.damage=Math.min(100,this.damage+damage);
        if(!this.borrowed)this.city.notice('Collision',this.damage+'% damage. Market Street Auto can repair it for '+this.market.money(this.repairCost())+'.',4400);
    }

    flipLookDirection(){
        this.camera.rotateOnWorldAxis(new THREE.Vector3(0,1,0),Math.PI);
    }

    faceTravelDirection(point){
        this.camera.lookAt(point);
        if(this.rearView)this.flipLookDirection();
    }

    moveCamera(dt) {
        const car=this.position;
        this.car.shell.visible=!this.driving||!this.cockpit;
        const along=new THREE.Vector3(Math.sin(this.heading),0,Math.cos(this.heading)).multiplyScalar(this.rearView?-1:1);
        if(this.ramp){
            this.camera.position.copy(car).add(new THREE.Vector3(0,1.92,0));
            this.camera.lookAt(this.camera.position.clone().add(along).setY(car.y+1.2));
            return;
        }
        if(this.cockpit){
            this.camera.position.copy(car).add(new THREE.Vector3(0,1.92,0));
            if(this.layer==='surface'||this.market.backup.inside(car))this.camera.lookAt(this.camera.position.clone().add(along));
            return;
        }
        if(this.layer==='lower'&&this.market.backup.inside(car)){
            this.camera.position.copy(car).add(new THREE.Vector3(0,2.1,0)).addScaledVector(along,-2.6);
            this.camera.lookAt(car.clone().addScaledVector(along,4).setY(car.y+1.4));
            return;
        }
        if(this.layer!=='surface'){
            const view=this.camera.getWorldDirection(new THREE.Vector3());
            const distance=8.8;
            const point=car.clone().add(new THREE.Vector3(0,1.05,0)).addScaledVector(view,-distance);
            const bottom=this.layer==='ocean'?this.city.ocean.bottomY:this.market.root.position.y;
            const top=this.layer==='ocean'?this.city.ocean.topY:3.5;
            point.y=THREE.MathUtils.clamp(point.y,bottom+1.05,top-.36);
            this.camera.position.lerp(point,dt>=1?1:1-Math.exp(-dt*11));
            return;
        }
        const point=car.clone().addScaledVector(along,-6);
        point.y+=3.67;
        if(!this.insideGardens(car)){
            const eye=car.clone().add(new THREE.Vector3(0,1.78,0));
            const ray=new THREE.Ray(eye,point.clone().sub(eye).normalize()),hit=new THREE.Vector3();
            const reach=eye.distanceTo(point);let closest=reach;
            for(const box of this.surface.garden.colliders){
                if(box.max.y<car.y+.9||box===this.parkedBox||!ray.intersectBox(box,hit))continue;
                const range=eye.distanceTo(hit);
                if(range>.60&&range<closest)closest=range-.25;
            }
            if(closest<reach-.1)point.copy(ray.at(Math.max(.75,closest),hit));
        }
        this.camera.position.lerp(point,dt>=1?1:1-Math.exp(-dt*13));
        this.camera.lookAt(car.clone().addScaledVector(along,5.1).add(new THREE.Vector3(0,1.08,0)));
    }

    update(dt,locked,now,layer) {
        this.lowerRoot.visible=layer==='lower'||Boolean(this.ramp);
        this.cockpitView.visible=this.driving&&this.cockpit&&!this.rearView;
        this.steeringWheel.rotation.z=this.steering*-1.6;
        this.hud.hidden=!this.driving;
        if(this.driving){
            if(!this.neighborhood.trunk.open&&!this.neighborhood.garage?.open){
                if(this.ramp)this.rampStep(dt,locked,now);
                else if(this.layer==='surface')this.surfaceStep(dt,locked,now);
                else if(this.layer==='lower'&&this.market.backup.inside(this.position))this.backupStep(dt,locked,now);
                else this.waterStep(dt,locked,now);
                this.moveCamera(dt);
            }
            const item=this.market.storage.current();
            if(item)item.model.visible=this.neighborhood.trunk.open;
        }
        this.updateLights(layer);
        this.car.bumper.rotation.z=this.damage*.0042;
        for(const [i,mark] of this.scuffs.entries())mark.visible=this.damage>=7+i*19;
        this.smoke.visible=!this.borrowed&&this.damage>=55&&this.layer==='surface'&&layer==='surface';
        if(this.smoke.visible){
            const phase=now*.0014%1;
            this.smoke.position.set(Math.sin(now*.005)*.22,.93+phase*1.44,1.72-phase*.76);
            this.smoke.scale.setScalar(.16+phase*.32);this.smoke.material.opacity=.38*(1-phase);
        }
        if(!this.hud.hidden){
            this.speedDisplay.textContent=Math.round(Math.abs(this.speed)*3.6);
            this.damageMeter.value=this.damage;
            this.damageDisplay.textContent=this.damage+'% damage';
            const controls=this.layer==='surface'?(this.nearGate()&&!this.surface.gateOpen?'G open garden gate · WASD drive':
                this.atMechanic()&&this.damage>0?'E exit · Visit repair counter · Y trunk':'WASD drive · E exit · Y trunk'):
                this.layer==='lower'?'Look + WASD hover · Rise in the lake shaft for the gardens · E exit · Y trunk':
                    'Look + WASD hover · White roof portal returns to the lake · E exit · Y trunk';
            const movement=this.ramp?'W forward · S back · follow the ramp':this.borrowed?'WASD drive · E exit':controls;
            this.hud.querySelector('small').textContent=movement+' · F lights '+(this.car.lamps.on?'on':'off')+
                (this.rearView?' · R face forward':' · R look back');
        }
    }

    snapshot() {
        if(this.borrowed)return {...this.borrowed.saved,controlSensitivity:this.controlSensitivity};
        return {position:this.position.toArray(),heading:this.heading,damage:this.damage,glass:Boolean(this.car.root.userData.multiplayerGlass),layer:this.layer,
            driving:this.driving,dive:this.diving,ramp:this.ramp,cockpit:Boolean(this.cockpit),rearView:this.driving&&this.rearView,
            lightOverride:this.car.lamps.override,tuning:{...this.tuning},controlSensitivity:this.controlSensitivity};
    }

    restore(data) {
        const {min,max,defaultValue}=CITY_CONTROL_SENSITIVITY;
        this.controlSensitivity=Number.isFinite(data?.controlSensitivity)?
            THREE.MathUtils.clamp(data.controlSensitivity,min,max):defaultValue;
        if(data){
            if(data.tuning)this.configure({...this.tuning,...data.tuning});
            this.moveVehicleTo(data.layer||'surface');
            this.position.fromArray(data.position);this.car.root.rotation.y=data.heading;this.damage=data.damage;
            this.models.setGlass(this.car,Boolean(data.glass));
            this.car.lamps.override=data.lightOverride??null;
            this.driving=Boolean(data.driving);this.diving=data.dive||null;
            this.ramp=data.ramp||null;this.cockpit=Boolean(data.cockpit);this.rearView=this.driving&&Boolean(data.rearView);
        }
        this.updateParkedBox();
    }
}
