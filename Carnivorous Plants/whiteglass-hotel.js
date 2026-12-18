class WhiteglassHotel {
    constructor(surface,x,z){
        Object.assign(this,{surface,x,z,name:'Whiteglass Hotel',garageY:-6.2,levels:9,story:3.48});
        this.root=new THREE.Group();this.root.name=this.name;surface.root.add(this.root);
        this.glassExempt=true;this.root.glassProperty=this;
        this.drive={minX:22.5,maxX:31.5,bottom:3,top:34};
        this.stair={minX:-16.75,maxX:-14.05,bottom:2,top:15.25};
        this.stairOpening={...this.stair,bottom:1.49,top:15.82};
        this.groundHoles=[this.drive,this.stairOpening];
        this.parkingShaft={minX:8.99,maxX:12.61,bottom:-18.02,top:-14.54};
        this.vipStair={bottom:-11.55,top:-5.54,minZ:1.08,maxZ:3.68,
            opening:{minX:-12.06,maxX:-4.94,minZ:1.08,maxZ:3.68},lowerY:8*this.story};
        this.stay=null;
        this.rooms=[
            {id:'basic',name:'Basic',nightly:10,level:2,description:'Single bed, reading lamp and a private outdoor balcony.',style:'basic',width:9.4,balconyWidth:7.4,balconyDepth:3.2},
            {id:'upgraded',name:'Upgraded',nightly:25,level:5,description:'Queen bed, beanbag, room-service TV and a furnished outdoor balcony.',style:'upgraded',width:9.4,balconyWidth:8.5,balconyDepth:4},
            {id:'suite',name:'Suite',nightly:50,level:9,description:'Two private levels with an upstairs entry, full kitchen, bathroom, butler and fountain terrace.',style:'suite',width:28.2,balconyWidth:36.4,balconyDepth:31.5}
        ];
        this.points={
            revolving:this.at(0,1.5,19),reception:this.at(-8,1.45,-4.15)
        };
        this.water=new WhiteglassWater(this);
        this.buildAtrium();
        this.buildGarage();
        this.buildGardens();
        this.guestLift=new WhiteglassLift(this,true);
        this.parkingLift=new WhiteglassLift(this,false);
    }

    at(x,y,z){return new THREE.Vector3(this.x+x,y,this.z+z);}
    box(mat,x,y,z,w,h,d,solid=false){this.surface.box(mat,this.x+x,y,this.z+z,w,h,d,solid).glassProperty=this;}
    sign(text,x,y,z,width,rotation=0){this.surface.sign(text,this.x+x,y,this.z+z,rotation,width);}

    slab(x1,x2,z1,z2,y,material='plaster',thickness=.20){
        this.box(material,(x1+x2)/2,y-thickness/2,(z1+z2)/2,x2-x1,thickness,z2-z1,true);
    }

    deck(x1,x2,z1,z2,y,material,holes){
        const cuts=[x1,...holes.flatMap(h=>[h.minX,h.maxX]).filter(x=>x>x1&&x<x2),x2].sort((a,b)=>a-b);
        for(let i=1;i<cuts.length;i++){
            const lo=cuts[i-1],hi=cuts[i],middle=(lo+hi)/2;
            let start=z1;
            for(const hole of holes.filter(h=>middle>h.minX&&middle<h.maxX).sort((a,b)=>a.bottom-b.bottom)){
                if(hole.top<=z1||hole.bottom>=z2)continue;
                if(hole.bottom>start)this.slab(lo,hi,start,hole.bottom,y,material);
                start=Math.max(start,hole.top);
            }
            if(start<z2)this.slab(lo,hi,start,z2,y,material);
        }
    }

    ground(center){
        const east=this.x-center,baseZ=-70-this.z,limit=310;
        const holes=this.groundHoles;
        const edges=[-limit-east,...holes.flatMap(h=>[h.minX,h.maxX]),limit-east].sort((a,b)=>a-b);
        for(let i=1;i<edges.length;i++){
            const x1=edges[i-1],x2=edges[i],middle=(x1+x2)/2;
            const hole=holes.find(h=>middle>h.minX&&middle<h.maxX);
            const bands=hole?[[baseZ-limit,hole.bottom],[hole.top,baseZ+limit]]:[[baseZ-limit,baseZ+limit]];
            for(const [z1,z2] of bands)this.box('grass',middle,-.075,(z1+z2)/2,x2-x1,.14,z2-z1);
        }
    }

    buildAtrium(){
        const roof=(this.levels+1)*this.story;
        this.deck(-18,18,-29,19,.10,'tileFloor',[this.stairOpening,this.parkingShaft]);
        this.box('tileFloor',-15.4,.025,15.52,2.70,.14,.58);
        this.box('yardWalk',0,.025,22.2,16,.05,6);
        this.box('yardWalk',0,.025,31,4.2,.05,14);
        this.receptionDesk();
        this.sign('WHITEGLASS HOTEL',0,3.8,19.5,11);
        this.sign('STAIRS TO PARKING',-15.4,2.85,16.8,3.4);
        for(const [x,z] of [[-7,4.25],[6.5,4.25],[6.5,-6.5]]){
            this.box('blueFabric',x,.50,z,2.65,.72,.82,true);
            this.box('oliveFabric',x,.49,z+2.55,2.45,.72,.80,true);
            this.box('darkWood',x,.51,z+1.28,1.55,.17,.78,true);
            this.box('porcelain',x,.66,z+1.24,.29,.15,.29);
            this.planter(x+2.07,.1,z+.72,1.14,.96);
        }
        for(let i=0;i<=this.levels;i++){
            const y=i*this.story,center=y+this.story/2;
            for(const side of [-1,1]){
                const sections=side<0?[[-29,19]]:[[-29,-10.14],[-7.06,19]];
                for(const [from,to] of sections){
                    this.box('plaster',side*18,y+.33,(from+to)/2,.33,.67,to-from,true);
                    this.box('clearGlass',side*18,center+.22,(from+to)/2,.23,2.76,to-from,true);
                }
                for(let z=-28;z<=19;z+=4)if(side<0||z< -10.14||z> -7.06)
                    this.box('softWhite',side*18,center,z,.42,this.story,.18);
            }
            const room=this.rooms.find(entry=>entry.level===i||entry.id==='suite'&&entry.level-1===i);
            const opening=room?room.width/2-.11:0;
            for(const side of [-1,1])this.box('clearGlass',side*(18+opening)/2,center,-29,18-opening,this.story,.24,true);
            for(let x=-16;x<=16;x+=4)if(Math.abs(x)>=opening)this.box('softWhite',x,center,-29,.19,this.story,.37);
            if(i===0){
                for(const side of [-1,1])this.box('clearGlass',side*10.1,1.59,19,15.8,3.18,.23,true);
                this.box('plaster',0,3.36,19,36,.40,.32,true);
            } else{
                this.box('plaster',0,y+.32,19,36,.68,.27,true);
                this.box('clearGlass',0,center+.25,19,36,2.75,.23,true);
                this.gallery(i,y);
            }
            for(let x=-16;x<=16;x+=4)this.box('softWhite',x,center,19,.19,this.story,.31);
        }
        for(const side of [-1,1]){
            this.box('plaster',side*14.4,roof,-5,7.8,.35,48.6,true);
            this.box('plaster',0,roof,side===1?14.65:-19.65,21,.35,side===1?9.3:19.3,true);
        }
        this.box('clearGlass',0,roof,0,21,.18,20,true);
        for(const x of [-8,-4,0,4,8])this.box('stainless',x,roof-.02,0,.13,.22,20);
        for(const z of [-7,-3.5,0,3.5,7])this.box('stainless',0,roof-.02,z,21,.22,.13);
        this.chandelier(roof);
        this.revolvingDoor();
    }

    gallery(level,y){
        this.slab(-18,-10.85,-19,19,y,'tileFloor');
        this.slab(10.85,18,-19,19,y,'tileFloor');
        this.slab(-10.85,10.85,-19,-10.45,y,'tileFloor');
        this.slab(-10.85,10.85,10.45,19,y,'tileFloor');
        for(const side of [-1,1]){
            this.box('softWhite',side*10.9,y-.13,0,.40,.48,21.1);
            this.box('softWhite',0,y-.13,side*10.5,21.8,.48,.40);
            this.box('rail',side*10.92,y+1.12,0,.13,.14,21,true);
            this.box('rail',0,y+1.12,side*10.5,21.9,.14,.13,true);
            this.surface.garden.collider(this.x+side*10.92,y+.62,this.z,.11,1.28,21);
            this.surface.garden.collider(this.x,y+.62,this.z+side*10.5,21.8,1.28,.12);
            for(let i=-10;i<=10;i++){
                this.box('bronze',side*10.92,y+.59,i,.036,1.02,.038);
                this.box('bronze',i,y+.59,side*10.5,.038,1.02,.036);
            }
            for(const offset of [-6.9,0,6.9]){
                this.planter(side*11.52,y,offset,1.03,2.7);
                this.planter(offset,y,side*11.1,2.7,1.03);
                this.box('light',side*17.76,y+2.39,offset,.20,.32,.35);
            }
        }
        const room=this.rooms.find(entry=>entry.level===level);
        if(room){
            const balcony={width:room.balconyWidth,depth:room.balconyDepth,vip:room.id==='suite',open:false,panels:[]};
            room.unit=new CitySuite(this.surface,{name:room.id==='suite'?'VIP suite':room.name+' room',
                x:this.x,z:this.z-23.42,y,style:room.style,width:room.width,balcony,stair:room.id==='suite'?this.vipStair:null,glassExempt:true});
            this.buildBalcony(room,y);
            room.entry=this.at(0,y+1.46,-17.56);
            room.outside=this.at(0,y+2,-16.1);
            room.entryBlocker=this.surface.garden.collider(this.x,y+1.73,this.z-17.76,2,3.45,.15);
            const door=new THREE.Group();
            door.position.copy(this.at(-.96,y,-17.75));this.root.add(door);room.frontDoor=door;
            const leaf=new THREE.Mesh(this.surface.boxGeometry,this.surface.materials.darkWood);
            leaf.position.set(.96,1.30,0);leaf.scale.set(1.92,2.6,.16);door.add(leaf);
            const handle=new THREE.Mesh(this.surface.boxGeometry,this.surface.materials.bronze);
            handle.position.set(1.63,1.10,.12);handle.scale.set(.19,.045,.075);door.add(handle);
            if(room.id==='suite'){
                room.entryClosed=room.entryBlocker.clone();
                this.buildVipRooms(room.unit);
                room.unit.beanbags.push(...room.downstairsSeats);
                room.unit.lights.push(room.loungeLight);
                this.vip=room;
            }
            for(const side of [-1,1])this.box('plaster',side*9.5,y+1.66,-17.75,17.0,3.32,.23,true);
            this.sign(room.id==='suite'?'VIP SUITE':room.name.toUpperCase(),0,y+2.81,-17.60,2.7);
        }else{
            this.box('plaster',0,y+1.66,-17.75,36,3.32,.23,true);
            for(const x of [-12,-5,5,12])this.box('cedar',x,y+1.21,-17.59,1.35,2.42,.13);
        }
        if(level===this.levels-1)this.buildVipLower(y);
    }

    receptionDesk(){
        const top=new THREE.Shape();
        top.moveTo(-3.25,-.63);top.lineTo(3.25,-.63);
        top.quadraticCurveTo(3.85,-.62,3.85,.12);top.quadraticCurveTo(3.80,.86,3.12,.91);
        top.lineTo(-3.12,.91);top.quadraticCurveTo(-3.80,.86,-3.85,.12);
        top.quadraticCurveTo(-3.85,-.62,-3.25,-.63);
        for(const [mat,base,height,scale] of [['darkWood',.1,1.03,1],['bronze',.19,.065,1.024],
            ['bronze',1.04,.094,1.027],['porcelain',1.13,.13,1.068]]){
            const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(top,{depth:height,bevelEnabled:false,curveSegments:10}),
                this.surface.materials[mat]);
            mesh.position.copy(this.at(-8,base,-5.33));mesh.scale.set(scale,scale,1);mesh.rotation.x=-Math.PI/2;this.root.add(mesh);
        }
        this.surface.garden.collider(this.x-8,.66,this.z-5.37,7.28,1.14,1.55);
        for(let i=0;i<31;i++)this.box(i%5?'oak':'bronze',-11.1+i*.207,.63,-4.68,.078,.84,.075);
        this.box('charcoal',-8,2.12,-8,7.38,2.73,.28,true);
        this.box('bronze',-8,3.52,-7.83,7.52,.068,.20);
        this.box('light',-8,3.48,-7.72,7.22,.044,.20);
        this.sign('WHITEGLASS · RECEPTION',-8,2.64,-7.815,6.0);
        this.box('darkWood',-8,.61,-7.72,5.2,.94,.52,true);
        for(const x of [-10.45,-5.55]){
            this.box('charcoal',x,1.29,-5.73,.65,.07,.31);
            this.box('charcoal',x,1.53,-5.77,.61,.39,.10);
            this.box('glass',x,1.54,-5.70,.54,.31,.045);
            this.box('bronze',x-.61,1.43,-5.03,.075,.34,.075);
            this.box('light',x-.61,1.63,-5.03,.31,.14,.27);
        }
        this.box('bronze',-7.49,1.28,-4.95,.27,.07,.27);
        this.box('linen',-8.22,1.27,-4.93,.47,.028,.33);
        this.planter(-12.27,.1,-7.07,1.27,1.22);
        this.planter(-3.69,.1,-7.07,1.27,1.22);
    }

    buildVipRooms(unit){
        const y=unit.y,offsetZ=unit.z-this.z;
        const box=(mat,x,h,z,w,height,d,solid=false)=>this.box(mat,x,y+h,offsetZ+z,w,height,d,solid);
        const item=unit.item,glass='clearGlass';
        for(const side of [-1,1]){
            const sections=side<0?[[-5.58,-1.68],[.91,1.48],[3.37,5.51]]:[[-5.58,-1.68],[.91,5.51]];
            for(const [a,b] of sections)box('plaster',side*4.65,1.68,(a+b)/2,.19,3.36,b-a,true);
            box('plaster',side*4.65,3.06,-.40,.19,.62,2.57,true);
            box('darkWood',side*4.66,2.76,-.38,.27,.14,2.55);
        }
        box('plaster',-4.65,3.06,2.425,.19,.62,1.89,true);
        box('darkWood',-4.66,2.76,2.425,.27,.14,1.91);
        this.sign('BATHROOM',-4.52,y+2.83,offsetZ-.42,2.15,Math.PI/2);
        this.sign('STAIRS TO LOUNGE',-4.52,y+2.83,offsetZ+2.42,1.77,Math.PI/2);
        this.sign('KITCHEN',4.52,y+2.83,offsetZ-.42,2.10,-Math.PI/2);

        for(const [a,b,c,d] of unit.floorSections(-13.90,-4.75,-5.63,5.63))
            box('bathTile',(a+b)/2,.014,(c+d)/2,b-a,.022,d-c);
        const oval=new THREE.SphereGeometry(1,24,13);
        const tubProfile=[[0,0],[.72,0],[.91,.16],[1.02,.56],[1.06,.77],[1,.84],
            [.92,.79],[.80,.58],[.60,.22],[0,.21]].map(([radius,height])=>new THREE.Vector2(radius,height));
        item('porcelain',-11.72,.11,-2.61,1,1,1.57,new THREE.LatheGeometry(tubProfile,32));
        item('water',-11.72,.834,-2.61,.87,.022,1.36,oval);
        box('porcelain',-11.73,.15,-2.61,1.67,.10,2.35,true);
        box('bronze',-12.55,1.18,-3.72,.078,.62,.078);
        box('bronze',-12.32,1.45,-3.72,.50,.068,.068);
        box('bath',-11.72,.03,-.55,2.34,.041,1.02);
        box('porcelain',-13.15,.56,3.39,.86,.8,1.10,true);
        item('porcelain',-12.67,.63,3.36,.58,.19,.43,oval);
        item('bath',-12.46,.695,3.35,.26,.049,.32,oval);
        box('darkWood',-8.52,.49,4.98,4.36,.92,.86,true);
        box('porcelain',-8.52,.99,4.98,4.48,.13,.95);
        for(const x of [-9.6,-7.43]){
            item('bath',x,1.062,4.91,.47,.061,.28,oval);
            box('bronze',x,1.19,5.25,.069,.28,.069);
            box('mirror',x,1.94,5.52,1.22,1.08,.08);
            box('light',x,2.54,5.45,1.17,.085,.15);
        }
        box('bath',-6.4,.066,-3.83,2.09,.12,2.77);
        box(glass,-7.52,1.31,-3.83,.075,2.49,2.8,true);
        box(glass,-6.54,1.30,-2.48,1.69,2.47,.074,true);
        box('stainless',-6.73,2.45,-4.43,.22,.087,.22);
        box('porcelain',-11.61,1.26,4.58,.65,.11,.32);
        box('bronze',-11.61,1.34,4.61,.82,.049,.068);
        box('light',-9.36,3.24,0,2.22,.105,.35);
        unit.lights.push(...[-8.5,9.6].map(x=>{
            const light=new THREE.PointLight(0xffe1af,0,9,1.5);
            light.position.copy(unit.at(x,3.03,-.5));unit.root.add(light);
            return light;
        }));

        box('oakFloor',9.32,.014,0,9.18,.021,11.26);
        box('darkWood',13.17,.53,-1.4,1.19,1.06,5.85,true);
        box('porcelain',13.17,1.09,-1.4,1.27,.13,5.96);
        box('bronze',12.88,1.36,-3.48,.076,.48,.076);
        box('charcoal',13.16,1.16,-3.18,.61,.046,.92);
        box('stainless',13.23,.62,-.32,1.15,.81,.99);
        box('charcoal',12.62,.63,-.32,.055,.50,.73);
        for(const z of [-.56,-.16])for(const x of [12.91,13.27])
            item('charcoal',x,1.17,z,.142,.022,.142,oval);
        box('darkWood',13.49,2.18,-1.71,.53,.75,3.91);
        box('light',13.20,1.77,-1.71,.22,.047,3.60);
        box('stainless',12.91,1.18,4.29,1.63,2.32,1.62,true);
        box('charcoal',12.07,1.61,4.27,.07,.082,1.50);
        for(const z of [3.90,4.20])box('darkWood',12.02,1.37,z,.076,.46,.064);
        box('darkWood',9.60,.57,-.40,2.15,1.10,2.95,true);
        box('porcelain',9.61,1.15,-.39,2.24,.125,3.14);
        item('ceramic',9.35,1.27,-1.31,.35,.145,.32,oval);
        for(let i=0;i<4;i++)item(i%2?'ivy':'flower',9.35+Math.sin(i*2.2)*.18,1.38,-1.30+Math.cos(i*2.2)*.19,.094,.091,.092,oval);
        box('darkWood',8.57,.57,3.59,3.26,.92,1.35,true);
        box('oak',8.57,1.05,3.59,3.44,.14,1.53);
        for(const x of [7.58,9.57]){
            box('oliveFabric',x,.53,2.38,.78,.69,.70,true);
            box('oliveFabric',x,.54,4.79,.78,.69,.70,true);
            box('porcelain',x,1.135,3.59,.47,.039,.49);
        }
        for(const z of [-1.37,.64,3.61]){
            box('bronze',9.60,2.99,z,.045,.69,.045);
            item('light',9.60,2.65,z,.25,.12,.25,oval);
        }
    }

    buildVipLower(y){
        const s=this.surface,room=this.rooms.find(entry=>entry.id==='suite'),half=room.width/2,z=-23.42;
        const box=(mat,x,h,dz,w,height,d,solid=false)=>this.box(mat,x,y+h,z+dz,w,height,d,solid);
        this.slab(-half,half,z-5.75,z+5.75,y,'oakFloor');
        for(const side of [-1,1]){
            box('cream',side*(half-.10),1.72,0,.22,3.44,11.5,true);
            box('softWhite',side*half/2,.41,-5.65,half,.82,.21,true);
            box('clearGlass',side*half/2,1.81,-5.65,half,1.99,.14,true);
            box('softWhite',side*half/2,3.08,-5.65,half,.57,.21,true);
        }
        box('cream',0,1.69,5.67,room.width,3.46,.26,true);
        for(const x of [-11.1,-7.42,-3.7,0,3.7,7.42,11.1])box('bronze',x,1.81,-5.55,.065,2.05,.13);
        box('wovenRug',-.55,.02,.50,7.8,.035,5.48);
        box('blueFabric',-3.05,.58,-.69,.94,.81,3.1,true);
        box('oliveFabric',1.80,.53,-2.27,3.74,.92,.80,true);
        box('darkWood',.32,.50,.55,2.17,.17,1.22,true);
        box('porcelain',.10,.61,.58,.53,.05,.44);
        box('oak',5.62,.64,3.65,5.28,1.17,1.14,true);
        box('porcelain',5.62,1.28,3.65,5.4,.17,1.25);
        for(const x of [3.05,4.31,5.65,6.97,8.30]){
            box('bronze',x,.34,2.22,.10,.66,.10);
            box('oliveFabric',x,.70,2.22,.50,.16,.50);
        }
        for(const x of [3.0,4.25,5.49,6.77,8.03]){
            box('darkWood',x,2.04,5.20,1.19,1.50,.72,true);
            for(const h of [1.58,2.13,2.68]){
                box('oak',x,h,4.85,1.15,.068,.44);
                for(let i=0;i<5;i++)box(['clay','blue','oliveFabric','book','linen'][i],
                    x+(i-2)*.16,h+.14,4.67,.12,.25+(i%2)*.08,.15);
            }
        }
        for(const side of [-1,1]){
            this.planter(side*12.05,y,z-4.61,2.12,.87);
            box('light',side*7.25,3.24,-.80,1.84,.095,.54);
        }
        room.loungeLight=new THREE.PointLight(0xffdeb5,0,15,1.38);
        room.loungeLight.position.copy(this.at(.9,y+2.93,z+.22));this.root.add(room.loungeLight);
        room.downstairsSeats=[
            new CityBeanbag(s,this.at(-5.7,y,z-3.17),.89,'blueFabric'),
            new CityBeanbag(s,this.at(10.6,y,z-.55),-1.15,'ochreLinen')
        ];
        this.buildVipStairs(box,z,y);
    }

    buildVipStairs(box,centerZ,y){
        const s=this.vipStair,depth=s.maxZ-s.minZ,middleZ=(s.minZ+s.maxZ)/2;
        const length=s.top-s.bottom,step=length/18;
        for(let i=0;i<18;i++){
            const x=s.bottom+step*(i+.5),height=(i+1)*this.story/18;
            box('oak',x,height-.105,middleZ,step+.019,.21,depth);
            box('bronze',x-step*.48,height-.04,middleZ,.041,.08,depth+.03);
            for(const z of [s.minZ,s.maxZ])if(i%2===0)box('bronze',x,height+.43,z,.063,.92,.076);
        }
        const angle=Math.atan2(this.story,length),d=Math.hypot(this.story,length);
        for(const z of [s.minZ,s.maxZ]){
            const rail=new THREE.Mesh(this.surface.boxGeometry,this.surface.materials.bronze);
            rail.position.copy(this.at((s.bottom+s.top)/2,y+this.story*.5+.92,centerZ+z));
            rail.scale.set(d+.2,.058,.071);rail.rotation.z=angle;this.root.add(rail);
            box('clearGlass',(s.opening.minX+s.opening.maxX)/2,this.story+.60,z,
                s.opening.maxX-s.opening.minX,1.20,.09,true);
            box('bronze',(s.opening.minX+s.opening.maxX)/2,this.story+1.22,z,s.opening.maxX-s.opening.minX,.071,.12);
        }
        box('clearGlass',s.opening.minX,this.story+.60,middleZ,.10,1.20,depth,true);
        box('bronze',s.opening.minX,this.story+1.22,middleZ,.14,.072,depth+.15);
        this.sign('PRIVATE LOUNGE',s.top+.10,y+this.story+1.85,centerZ+s.maxZ+.055,2.03);
        this.sign('UPSTAIRS · EXIT',s.bottom-.15,y+2.55,centerZ+s.maxZ+.055,2.22);
    }

    vipFloorAt(point,feet){
        const unit=this.vip.unit,s=this.vipStair,x=point.x-unit.x,z=point.z-unit.z;
        if(Math.abs(x)>unit.width/2-.04||Math.abs(z)>unit.depth/2+.03||feet<s.lowerY-.65)return null;
        if(feet>unit.y+3.03)return null;
        const opening=s.opening;
        if(x>opening.minX-.12&&x<opening.maxX+.12&&z>s.minZ&&z<s.maxZ){
            const slope=THREE.MathUtils.lerp(s.lowerY,unit.y,THREE.MathUtils.clamp((x-s.bottom)/(s.top-s.bottom),0,1));
            if(feet>=slope-.64)return slope;
        }
        return feet>=unit.y-.55?unit.y:s.lowerY;
    }

    buildBalcony(room,y){
        const {width,depth}=room.unit.balcony,half=width/2,front=-29.04-depth,back=-28.99;
        const vip=room.id==='suite';
        if(vip){
            const pool={minX:-11.22,maxX:11.22,bottom:-56.38,top:-34.88};
            const spa={minX:12.70,maxX:17.48,bottom:-40.25,top:-34.11};
            this.deck(-half,half,front,back,y,'yardWalk',[pool,spa]);
            this.water.add('pool',pool,y,4.20);
            this.water.add('spa',spa,y,2.72);
            room.unit.balcony.waterline=point=>this.water.onTerrace(point);
        }else this.slab(-half,half,front,back,y,'yardWalk',.26);
        this.box('softWhite',0,y-.18,front,width+.18,.36,.26);
        for(const [x,z,w,d] of [[0,front,width,.13],[-half,(front+back)/2,.13,depth],[half,(front+back)/2,.13,depth]]){
            this.box('clearGlass',x,y+.62,z,w,1.20,d,true);
            this.box('bronze',x,y+1.25,z,w+.034,.083,d+.034);
        }
        for(let i=0;i<=Math.ceil(width/2.2);i++){
            const dx=-half+i*width/Math.ceil(width/2.2);
            this.box('bronze',dx,y+.61,front,.079,1.23,.10);
        }
        for(const sign of [-1,1]){
            for(let dz=front+1.64;dz<back;dz+=1.75)this.box('bronze',sign*half,y+.61,dz,.10,1.23,.079);
            this.planter(sign*(half-.68),y,front+.76,1.08,1.11);
        }
        if(vip){
            for(const side of [-1,1])this.balconyVines(side*2.13,y,-29.26,side);
            room.fountain=this.balconyFountain(-15.36,y,-53.9);
            room.fireplace=this.balconyFireplace(15.63,y,-53.9);
            this.box('oliveFabric',13.80,y+.51,-57.1,2.92,.75,.94,true);
            this.surface.withProp('Terrace table',()=>{
                this.box('darkWood',13.15,y+.47,-54.04,.92,.15,1.03,true);
                for(const dx of [-.32,.32])for(const dz of [-.37,.37])
                    this.box('bronze',13.15+dx,y+.20,-54.04+dz,.064,.41,.064);
            });
            this.box('blueFabric',13.70,y+.48,-51.69,2.46,.76,.95,true);
            this.planter(16.48,y,-57.48,1.15,1.38);
            for(const x of [-16.14,-13.62])this.surface.withProp('Lounge chair',()=>{
                this.box('cedar',x,y+.31,-34.74,1.02,.40,2.03,true);
                this.box('linen',x,y+.55,-34.78,1.00,.16,1.96);
                this.box('blueFabric',x,y+.69,-35.55,.98,.24,.54);
            });
        }else{
            this.box('oliveFabric',1.91,y+.49,front+1.19,1.77,.72,.66,true);
            this.box('oak',.38,y+.49,front+1.21,.70,.14,.65,true);
        }
    }

    balconyFireplace(x,y,z){
        const h=this,s=this.surface;
        const fireplace=new THREE.Group();
        fireplace.name='VIP terrace fireplace';
        fireplace.position.copy(this.at(x,y,z));
        fireplace.rotation.y=-Math.PI/2;
        this.root.add(fireplace);
        const part=(mat,x1,y1,z1,w,height,d)=>{
            const mesh=new THREE.Mesh(s.boxGeometry,s.materials[mat]);
            mesh.position.set(x1,y1,z1);mesh.scale.set(w,height,d);fireplace.add(mesh);
        };
        part('stone',0,.13,.08,2.91,.26,1.63);
        part('charcoal',0,.74,-.49,2.54,1.24,.18);
        for(const side of [-1,1]){
            part('stone',side*1.01,.78,-.03,.56,1.18,1.17);
            for(let i=0;i<4;i++)part('softWhite',side*1.02,.36+i*.229,.575,.56,.022,.035);
        }
        part('softWhite',0,1.44,.01,2.79,.25,1.39);
        part('stone',0,1.86,-.14,2.46,.62,1.04);
        part('stone',0,2.54,-.24,1.43,.84,.82);
        part('bronze',0,2.98,-.24,1.67,.16,.99);
        part('charcoal',0,.30,.17,1.63,.19,.69);
        for(const z1 of [-.10,.19,.42])part('bark',0,.44,z1,1.34,.14,.15);
        const fire=new THREE.SphereGeometry(1,12,9);
        const flames=[];
        for(let i=0;i<9;i++){
            const material=new THREE.MeshBasicMaterial({color:i%3===0?0xfff095:i%2?0xffaa39:0xd76524,transparent:true,opacity:.85,depthWrite:false});
            const mesh=new THREE.Mesh(fire,material);
            const width=.074+(i%3)*.026,scale=.23+(i%4)*.074;
            mesh.position.set((i%5-2)*.163,.53+scale*.46,(Math.floor(i/5)-.5)*.20);
            mesh.scale.set(width,scale,width);
            fireplace.add(mesh);flames.push({mesh,scale});
        }
        const glow=new THREE.PointLight(0xff9a53,0,8,1.4);
        glow.position.set(0,.84,.64);fireplace.add(glow);
        const collider=s.garden.collider(this.x+x,y+.77,this.z+z,1.43,1.54,2.72);
        s.registerImpactObject(fireplace,'Fireplace',[collider]);
        return {flames,glow};
    }

    animateFireplace(fireplace,now,nearby){
        fireplace.glow.intensity=nearby?1.34+.20*Math.sin(now*.014)+.13*Math.cos(now*.023):0;
        if(!nearby)return;
        for(const [i,{mesh,scale}] of fireplace.flames.entries()){
            mesh.scale.y=scale*(.74+.42*Math.sin(now*.011+i*1.67));
            mesh.rotation.z=Math.sin(now*.008+i*1.31)*.27;
        }
    }

    balconyVines(x,y,z,side){
        const s=this.surface;
        this.planter(x,y,z-.32,.95,.66);
        for(const dx of [-.31,0,.31])this.box('bronze',x+dx,y+1.72,z-.04,.038,2.47,.047);
        for(let i=0;i<7;i++)this.box('bronze',x,y+.62+i*.39,z-.06,.73,.038,.046);
        const leaves=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),s.materials.leaf,66);
        const pose=new THREE.Object3D();
        for(let strand=0;strand<3;strand++){
            const points=Array.from({length:12},(_,i)=>this.at(x+(strand-1)*.195+Math.sin(i*.94+strand)*.148,
                y+.60+i*.215,z-.14-Math.abs(Math.cos(i*.79+strand))*.095));
            points.at(-1).x-=side*.27;
            const vine=new THREE.CatmullRomCurve3(points);
            const stem=new THREE.Mesh(new THREE.TubeGeometry(vine,25,.022,5,false),s.materials.ivy);this.root.add(stem);
            for(let i=0;i<22;i++){
                pose.position.copy(vine.getPoint((i+.4)/22));
                pose.position.x+=(i%2===0?1:-1)*(.084+(i%3)*.018);
                pose.position.z-=.065;pose.scale.set(.14,.055,.081);pose.rotation.set(.42,.36,(i%2?-.55:.55));
                pose.updateMatrix();leaves.setMatrixAt(strand*22+i,pose.matrix);
            }
        }
        this.root.add(leaves);
    }

    balconyFountain(x,y,z){
        const s=this.surface,group=new THREE.Group();
        group.position.copy(this.at(x,y,z));this.root.add(group);
        const cylinder=(mat,h,r1,r2,length)=>{
            const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,length,36),s.materials[mat]);
            mesh.position.y=h;group.add(mesh);
        };
        cylinder('stone',.26,1.69,1.82,.52);
        cylinder('water',.50,1.52,1.52,.052);
        cylinder('softWhite',.78,.20,.39,.62);
        cylinder('porcelain',1.10,.63,.32,.22);
        cylinder('water',1.218,.56,.56,.026);
        cylinder('softWhite',1.30,.17,.24,.18);
        for(const [h,radius,thickness,mat] of [[.50,1.59,.093,'softWhite'],[1.206,.58,.049,'porcelain']]){
            const rim=new THREE.Mesh(new THREE.TorusGeometry(radius,thickness,8,44),s.materials[mat]);
            rim.rotation.x=Math.PI/2;rim.position.y=h;group.add(rim);
        }
        const collider=s.garden.collider(group.position.x,y+.46,group.position.z,2.59,.92,2.59);
        s.registerImpactObject(group,'Fountain',[collider]);
        const spray=new THREE.InstancedMesh(new THREE.SphereGeometry(.048,8,6),
            new THREE.MeshStandardMaterial({color:0xa5e0f3,emissive:0x324655,roughness:.27}),45);
        spray.frustumCulled=false;group.add(spray);
        const fountain={center:new THREE.Vector3(),spray,pose:new THREE.Object3D()};
        this.animateFountain(fountain,0);
        return fountain;
    }

    animateFountain(fountain,now){
        const {center,spray,pose}=fountain;
        for(let i=0;i<spray.count;i++){
            const phase=(now*.00118+(i%9)/9)%1,angle=Math.floor(i/9)*Math.PI*2/5;
            const radius=.13+phase*1.05;
            pose.position.copy(center).add(new THREE.Vector3(Math.cos(angle)*radius,
                1.38+2.58*phase-3.45*phase*phase,Math.sin(angle)*radius));
            pose.scale.setScalar(1-phase*.39);pose.updateMatrix();spray.setMatrixAt(i,pose.matrix);
        }
        spray.instanceMatrix.needsUpdate=true;
    }

    buildGardens(){
        this.box('lawn',0,.04,-53,37.6,.075,24);
        this.box('yardWalk',0,.089,-53,2.64,.021,23.6);
        for(const z of [-45.5,-60.5])this.box('yardWalk',0,.085,z,34.3,.018,1.84);
        for(const side of [-1,1]){
            this.box('water',side*7.48,.10,-52.65,8.4,.048,5.45);
            for(const end of [-1,1]){
                this.box('stone',side*7.48,.15,-52.65+end*2.75,8.5,.20,.18);
                this.box('stone',side*7.48+end*4.19,.15,-52.65,.18,.20,5.49);
            }
            for(const [offset,z,height] of [[4.3,-47.75,10.5],[12.88,-49.4,15.8],[15.75,-55.1,16.9],[8.7,-61.6,12.25],[15.3,-62.45,14.1]])
                this.gardenTree(side*offset,z,height);
            for(const z of [-44.31,-61.82])this.box('cedar',side*5.71,.49,z,2.26,.16,.69);
        }
        for(let i=0;i<27;i++){
            const x=(i%14-6.5)*8.15+Math.sin(i*7.3)*2.8;
            const z=-104-Math.floor(i/14)*19+Math.cos(i*2.5)*8.6;
            this.gardenTree(x,z,16+(i%5)*3.22);
        }
    }

    gardenTree(x,z,height){
        const s=this.surface;
        this.box('bark',x,height*.33,z,height*.036,height*.65,height*.036,true);
        for(const [i,[dx,dz,up,w,h]] of [[0,0,.73,.22,.29],[.074,.043,.65,.16,.21],[-.105,.049,.71,.145,.23],
            [.013,-.115,.80,.145,.24]].entries()){
            s.crowns.push({x:this.x+x+dx*height,y:height*up,z:this.z+z+dz*height,
                sx:w*height,sy:h*height,sz:w*.89*height,color:i%2?'treeLight':'tree',angle:i*1.2});
        }
    }

    planter(x,y,z,w,d){
        this.box('softWhite',x,y+.43,z,w,.70,d);
        this.box('darkWood',x,y+.79,z,w-.13,.075,d-.13);
        for(let i=0;i<5;i++){
            const px=x+Math.sin(i*2.4)*w*.32,pz=z+Math.cos(i*2.4)*d*.32;
            this.box(i%2?'ivy':'tree',px,y+.99,pz,.23,.36,.25);
        }
    }

    chandelier(roof){
        const s=this.surface;
        const crown=19.2;
        this.box('bronze',0,(roof+crown)/2,0,.13,roof-crown,.13);
        const crystal=new THREE.OctahedronGeometry(.22),rim=new THREE.TorusGeometry(1,.042,8,56);
        const metal=s.materials.bronze;
        const lit=new THREE.MeshStandardMaterial({color:0xffefd2,emissive:0xf2b868,emissiveIntensity:.76,roughness:.23});
        for(const [index,radius] of [3.6,2.75,1.85,.8].entries()){
            const y=crown-index*1.65;
            const hoop=new THREE.Mesh(rim,metal);hoop.scale.set(radius,radius,1);hoop.rotation.x=Math.PI/2;
            hoop.position.copy(this.at(0,y,0));this.root.add(hoop);
            const count=26-index*5;
            const drops=new THREE.InstancedMesh(crystal,lit,count),pose=new THREE.Object3D();this.root.add(drops);
            for(let i=0;i<count;i++){
                const angle=i/count*Math.PI*2;
                pose.position.copy(this.at(Math.sin(angle)*radius,y-.44-(i%3)*.22,Math.cos(angle)*radius));
                pose.scale.set(.77,2.25+(i%3)*.35,.77);pose.rotation.y=angle;pose.updateMatrix();
                drops.setMatrixAt(i,pose.matrix);
            }
        }
        this.lobbyLight=new THREE.PointLight(0xffe4af,0,33,1.1);
        this.lobbyLight.position.copy(this.at(0,9,0));this.root.add(this.lobbyLight);
    }

    revolvingDoor(){
        const s=this.surface;
        this.rotor=new THREE.Group();this.rotor.position.copy(this.at(0,0,19));this.root.add(this.rotor);
        const disc=new THREE.Mesh(new THREE.CylinderGeometry(2.04,2.04,.18,26),s.materials.stainless);
        disc.position.copy(this.at(0,2.98,19));this.root.add(disc);
        for(let i=0;i<3;i++){
            const wing=new THREE.Group();wing.rotation.y=i*Math.PI*2/3;this.rotor.add(wing);
            for(const [mat,x,y,w,h] of [['clearGlass',.95,1.46,1.86,2.83],['stainless',1.89,1.46,.078,2.85],
                ['stainless',.95,1.12,1.91,.078]]){
                const mesh=new THREE.Mesh(s.boxGeometry,s.materials[mat]);mesh.position.set(x,y,0);mesh.scale.set(w,h,.075);wing.add(mesh);
            }
        }
        for(const side of [-1,1]){
            this.box('stainless',side*2,1.50,19,.13,2.88,.14);
            this.box('clearGlass',side*1.85,1.46,19,.11,2.8,2.3,true);
        }
        s.garden.collider(this.x,1.52,this.z+19,4.6,3.02,.24);
    }

    buildGarage(){
        const y=this.garageY,d=this.drive,s=this.stair;
        this.slab(-35,35,-35,19,y,'concrete');
        this.deck(-35,35,-35,19,-.26,'concrete',[...this.groundHoles,this.parkingShaft]);
        const h=5.9;
        this.box('charcoal',0,y+h/2,-35,70,h,.35,true);
        for(const side of [-1,1])this.box('charcoal',side*35,y+h/2,-8,.36,h,54,true);
        for(const [a,b] of [[-35,d.minX],[d.maxX,35]])this.box('charcoal',(a+b)/2,y+h/2,19,b-a,h,.33,true);
        const run=d.top-d.bottom,middle=(d.top+d.bottom)/2,rise=-y;
        const road=new THREE.Mesh(new THREE.BoxGeometry(d.maxX-d.minX,.17,Math.hypot(run,rise)),this.surface.materials.road);
        road.rotation.x=-Math.atan2(rise,run);road.position.copy(this.at(27,y/2-.08,middle));this.root.add(road);
        this.box('road',27,.023,44.5,9,.043,21);
        for(const edge of [d.minX,d.maxX]){
            this.box('concrete',edge,.27,middle,.34,.55,run,true);
            for(let i=0;i<13;i++){
                const z=d.bottom+(i+.5)*run/13,bottom=this.slope(z,d);
                this.box('concrete',edge,(bottom+.12)/2,z,.33,.12-bottom,run/13+.04,true);
            }
        }
        for(let i=0;i<12;i++){
            const z=d.bottom+(i+.5)*run/12;
            const stripe=new THREE.Mesh(this.surface.boxGeometry,this.surface.materials.stripe);
            stripe.position.copy(this.at(27,this.slope(z,d)+.025,z));
            stripe.scale.set(.13,.025,1.1);stripe.rotation.x=road.rotation.x;this.root.add(stripe);
        }
        this.sign('WHITEGLASS HOTEL PARKING',27,2.9,34.9,7);
        this.box('road',27,y+.015,-10.5,7.8,.025,26);
        this.sign('P1 · PARKING',23,y+3.3,-28,5.1);
        this.sign('EXIT RAMP',27,y+3.15,3.2,3.7,Math.PI);
        this.sign('STAIRS TO LOBBY',-15.4,y+2.67,1,3.5);
        for(let i=0;i<34;i++){
            const length=(s.top-s.bottom)/34,z=s.bottom+(i+.5)*length,top=this.slope(z,s,.1);
            this.box('stone',-15.4,top-.12,z,2.7,.24,length+.014);
            for(const edge of [s.minX,s.maxX])this.box('rail',edge,top+.62,z,.13,1.24,length+.015,true);
        }
        this.parking=[];
        for(const [row,z] of [-30,-15,1,13].entries()){
            for(let i=0;i<13;i++){
                const x=-31+i*4.25;
                if((row>=2&&Math.abs(x+15.4)<4.1)||(row===1&&Math.abs(x-10.8)<4.2)||Math.abs(x+27)<2.7)continue;
                this.box('stripe',x-2.07,y+.025,z,.08,.03,5.28);
                this.box('stripe',x,y+.025,z-2.57,4.15,.03,.087);
                if((i+row*3)%6!==4)this.parking.push({x,z,heading:row%2?0:Math.PI});
            }
        }
        for(const z of [-23.5,-7.15,7.25]){
            this.box('road',-2,y+.016,z,61,.024,5.35);
            for(let x=-31;x<30;x+=5)this.box('light',x,-.47,z,2.26,.12,.20);
        }
        for(const x of [-33,25,-13,12])for(const z of [-27,-12,4,14]){
            if(x===25||x===-13&&z===14)continue;
            this.box('stone',x,-3.25,z,.45,5.89,.45,true);
        }
        for(let i=0;i<8;i++){
            this.box('stripe',-12+i*.52,y+.036,8.2,.24,.028,3.1);
            this.box('stripe',11+i*.52,y+.036,-7.15,.24,.028,3.1);
        }
        this.garageLight=new THREE.PointLight(0xdde8ff,0,46,1);
        this.garageLight.position.copy(this.at(-1,-1,-8));this.root.add(this.garageLight);
    }

    slope(z,ramp,top=0){
        return THREE.MathUtils.lerp(this.garageY,top,THREE.MathUtils.clamp((z-ramp.bottom)/(ramp.top-ramp.bottom),0,1));
    }

    floorAt(point,eyeHeight){
        const x=point.x-this.x,z=point.z-this.z,feet=point.y-eyeHeight;
        if(Math.abs(x)>35||z>this.drive.top)return null;
        if(eyeHeight>0){
            const basin=this.water.floorAt(point,feet);
            if(basin!==null)return basin;
        }
        if(eyeHeight>0&&z>=-35){
            const platform=this.guestLift.floorAt(point,feet)??this.parkingLift.floorAt(point,feet);
            if(platform!==null)return platform;
            const duplex=this.vipFloorAt(point,feet);
            if(duplex!==null)return duplex;
        }
        if(eyeHeight>0&&feet>1&&z<-28.9){
            for(let i=this.rooms.length-1;i>=0;i--){
                const {unit}=this.rooms[i],{width,depth}=unit.balcony;
                if(feet>=unit.y-.60&&Math.abs(x)<width/2&&point.z>=unit.z-5.65-depth)return unit.y;
            }
        }
        if(z<-35)return null;
        const onRamp=ramp=>x>ramp.minX&&x<ramp.maxX&&z>=ramp.bottom&&z<=ramp.top;
        if(onRamp(this.drive))return this.slope(z,this.drive);
        if(eyeHeight>0&&onRamp(this.stair))return this.slope(z,this.stair,.10);
        if(Math.abs(x)<35&&z>-35&&z<19&&feet<-2.7)return this.garageY;
        if(Math.abs(x)<18&&z>-29&&z<19){
            const roof=(this.levels+1)*this.story+.175;
            if(feet>=roof-.51)return roof;
            const level=Math.min(this.levels,Math.floor((feet+.55)/this.story));
            if(level>0&&z>=-19&&(Math.abs(x)>10.85||Math.abs(z)>10.45))return level*this.story;
            if(feet<.75||Math.abs(x)<10.85&&Math.abs(z)<10.45)return .10;
        }
        return null;
    }

    connect(n){
        this.n=n;
        this.water.connect(n);
        for(const room of this.rooms)room.unit.connect(n);
        this.guestLift.connect(n);this.parkingLift.connect(n);
        const garage=this.garageTraffic=new THREE.Group();garage.name='Whiteglass garage cars';this.root.add(garage);
        const colors=[0xb3b5b9,0x8b3e36,0x22272c,0x759ca3,0xe4d9c1,0x626e53,0x354e78];
        const styles=['honda','supra','wagon','jeep','mustang','classic','ferrari'];
        const instances=new Map();
        for(const [i,spot] of this.parking.entries()){
            const car=n.models.car(styles[i%styles.length],colors[(i*3)%colors.length]);
            car.root.position.copy(this.at(spot.x,this.garageY+.038,spot.z));car.root.rotation.y=spot.heading;
            car.root.updateMatrixWorld(true);
            const collider=this.surface.garden.collider(car.root.position.x,this.garageY+.83,car.root.position.z,car.wide*2,1.6,car.long*2);
            car.root.traverse(mesh=>{
                if(!mesh.isMesh)return;
                const key=mesh.geometry.id+':'+mesh.material.id;
                if(!instances.has(key))instances.set(key,{mesh,poses:[],blockers:[]});
                const batch=instances.get(key);
                batch.poses.push(mesh.matrixWorld.clone());
                if(mesh.material.userData.breakableGlass)batch.blockers.push(collider);
            });
        }
        for(const {mesh,poses,blockers} of instances.values()){
            const batch=new THREE.InstancedMesh(mesh.geometry,mesh.material,poses.length);
            batch.castShadow=mesh.castShadow;batch.receiveShadow=mesh.receiveShadow;
            poses.forEach((pose,i)=>batch.setMatrixAt(i,pose));
            garage.add(batch);
            if(blockers.length)this.surface.registerGlassBatch(batch,poses,blockers,this);
        }
        this.lane=[[-27,-23.5],[27,-23.5],[27,7.25],[-27,7.25]].map(([x,z])=>this.at(x,this.garageY+.038,z));
        this.drivers=Array.from({length:5},(_,i)=>{
            const car=n.models.car(styles[(i+2)%styles.length],colors[(i+1)%colors.length]);
            const start=i%this.lane.length,next=(start+1)%this.lane.length;
            car.root.position.copy(this.lane[start]).lerp(this.lane[next],i===4?.68:.12);
            garage.add(car.root);
            return {car,next,pace:2.25+i*.21};
        });
        const paths=[
            [[-9,5.8],[-9,10.5],[-14,10.5],[-14,5.8]],
            [[10.8,-16],[10.8,-5],[12.8,-5],[12.8,-16]],
            [[-27,-17],[-27,-27],[-23,-27],[-23,-17]],
            [[3,-10],[10,-10],[10,-4],[3,-4]]
        ];
        this.walkers=Array.from({length:12},(_,i)=>{
            const underground=i<8;
            const sequence=underground?paths[i%4]:[[-7,11],[3,11],[3,3],[-3,3],[-3,11]];
            const points=sequence.map(([x,z])=>this.at(x,underground?this.garageY+.13:.23,z));
            const person=n.residents.makePerson(920+i,i%6===0);
            const index=(i+(underground?Math.floor(i/4):0))%points.length;
            person.root.position.copy(points[index]);this.root.add(person.root);
            return {person,points,next:(index+1)%points.length,underground};
        });
        const clerk=n.residents.makePerson(938);
        clerk.root.position.copy(this.at(-7.5,.19,-6.53));this.root.add(clerk.root);
        this.clerk=clerk;

        const rig=n.city.residents;
        const butler=rig.person(0xa77556,0x312725,0xf5f2e8,1.77,940,0xe9e6d8);
        butler.speed=1.85;butler.root.name='Whiteglass VIP butler';butler.root.visible=false;this.root.add(butler.root);
        for(const [x,y,z,w,h,d,color] of [[-.052,1.398,.107,.11,.060,.036,0x353233],
            [.052,1.398,.107,.11,.060,.036,0x353233],[0,1.395,.128,.044,.045,.034,0x302d2d],
            [-.129,1.316,.109,.074,.026,.024,0xb8984d]]){
            const pin=new THREE.Mesh(this.surface.boxGeometry,rig.material(color));
            pin.position.set(x,y,z);pin.scale.set(w,h,d);butler.body.add(pin);
        }
        this.butler=butler;
    }

    get room(){return this.rooms.find(room=>room.id===this.stay?.room);}
    get movingWithPlayer(){return Boolean(this.transit||this.guestLift.ride?.passenger||this.parkingLift.ride?.passenger);}
    savedLanding(point){return this.guestLift.savedLanding(point)||this.parkingLift.savedLanding(point);}
    activeSuite(point){return this.rooms.find(room=>room.unit.inside(point))?.unit||null;}
    levelAt(point,eyeHeight=2){
        const x=point.x-this.x,z=point.z-this.z,feet=point.y-eyeHeight;
        if(z<-28.9){
            const balcony=this.rooms.find(room=>room.unit.onBalcony(point));
            if(balcony)return balcony.level;
        }
        if(this.guestLift.contains(point))return this.guestLift.floor;
        if(this.parkingLift.contains(point))return this.parkingLift.floor;
        if(x>17.82&&x<20.71&&Math.abs(z-this.guestLift.z)<1.61)
            return THREE.MathUtils.clamp(Math.floor((feet+.55)/this.story),0,this.levels);
        if(x<-35||x>35||z<-35||z>35)return null;
        if(feet<-1&&(Math.abs(x)<35&&z<19||x>this.drive.minX&&x<this.drive.maxX))return -1;
        if(Math.abs(x)>18.2||z<-29.3||z>20.2)return null;
        return THREE.MathUtils.clamp(Math.floor((feet+.55)/this.story),0,this.levels);
    }

    location(point){
        if(this.guestLift.contains(point))return 'Whiteglass Hotel · Panoramic elevator';
        if(this.parkingLift.contains(point))return 'Whiteglass Hotel · Parking elevator';
        const level=this.levelAt(point);
        if(level===null)return null;
        if(level<0)return 'Whiteglass Hotel · Underground garage';
        const room=this.activeSuite(point);
        if(room){
            const section=room.onBalcony(point)?' balcony':room===this.vip.unit?
                (point.y<room.y+1.85?' · Downstairs':' · Upstairs'):'';
            return 'Whiteglass Hotel · '+room.name+section;
        }
        return level?'Whiteglass Hotel · Floor '+level:'Whiteglass Hotel · Atrium lobby';
    }

    targets(add,point){
        this.guestLift.targets(add,point);
        this.parkingLift.targets(add,point);
        if(this.guestLift.contains(point)||this.parkingLift.contains(point))return;
        const level=this.levelAt(point);
        const suite=this.activeSuite(point);
        if(suite){
            if(suite===this.room?.unit){
                suite.targets(add,'E · Leave the room');
                if(suite===this.vip.unit&&this.butlerVisit?.arrived&&!this.butlerVisit.leaving&&!suite.onBalcony(point)){
                    const butler=this.butler.root.position.clone().add(new THREE.Vector3(0,1.45,0));
                    add(butler,'whiteglass','E · Speak to the butler',2.5,'butler');
                }
            }
            return;
        }
        const target=(where,label,action,range=2.8)=>add(where,'whiteglass',label,range,action);
        if(point.y>.8&&point.y<3.8)target(this.points.revolving,'E · Use the revolving door','door',3.15);
        if(level===0)target(this.points.reception,'E · Speak to reception','reception',3);
        else if(level>0){
            const room=this.rooms.find(room=>room.level===level);
            if(room&&room===this.room)target(room.entry,'E · Enter your '+room.name.toLowerCase()+' room','room');
        }
    }

    move(to,toward){
        this.water.leave();
        this.n.stopMovement();
        const camera=this.n.city.camera;
        camera.position.copy(to);camera.lookAt(toward);
    }

    interact(action){
        const {city}=this.n;
        if(action==='door'){
            if(this.transit)return;
            this.n.stopMovement();
            const entering=city.camera.position.z>this.z+19;
            this.transit={started:performance.now(),from:city.camera.position.clone(),
                to:this.at(0,2.1,entering?16.52:21.5),rotation:this.rotor.rotation.y};
        }else if(action==='reception')this.reception();
        else if(action==='room'&&this.room)this.room.unit.arrive();
        else if(action==='butler'&&this.room===this.vip&&this.butlerVisit?.arrived){
            city.notice('Whiteglass butler','Welcome to your suite. Use the TV for room service or to dismiss me.');
        }
    }

    roomService(room){
        const vip=room===this.vip&&room===this.room&&room.unit.inside(this.n.city.camera.position);
        const attendants=vip?[[
            this.butlerVisit?'Dismiss the butler':'Call the butler',
            this.butlerVisit?'Send the attendant back to the hall.':'Have the Whiteglass attendant come to your suite.',
            ()=>this.callButler()
        ]]:[];
        this.n.airport.roomShop(false,attendants);
    }

    callButler(){
        const {city,airport}=this.n,unit=this.vip.unit;
        if(this.room!==this.vip||!unit.inside(city.camera.position))return;
        airport.panel.close(true);
        if(this.butlerVisit){
            this.butlerVisit.leaving=true;
            return;
        }
        const entrance=unit.at(.03,.10,6.38),greeting=unit.at(.62,.10,2.63);
        this.butler.root.position.copy(entrance);
        this.butler.root.visible=true;
        this.butlerVisit={entrance,greeting,arrived:false,leaving:false};
        city.notice('Room service','Your butler is on the way.');
    }

    updateButler(dt,now,point){
        const visit=this.butlerVisit,room=this.vip,butler=this.butler;
        if(visit&&(this.room!==room||!room.unit.inside(point))){
            this.butlerVisit=null;
            butler.root.visible=false;
        }
        const active=this.butlerVisit;
        if(active){
            const goal=active.leaving?active.entrance:active.greeting;
            if(this.n.city.residents.walk(butler,goal,dt,now)){
                if(active.leaving){
                    this.butlerVisit=null;butler.root.visible=false;
                }else{
                    if(!active.arrived)this.n.city.notice('Whiteglass butler','Your butler has arrived.');
                    active.arrived=true;
                    const pos=butler.root.position;
                    butler.root.rotation.y=Math.atan2(point.x-pos.x,point.z-pos.z);
                }
            }
        }
        const inDoorway=this.butlerVisit&&this.butler.root.position.z>room.unit.z+4.98;
        const nearDoorway=Math.abs(point.x-room.unit.x)<1.14&&Math.abs(point.z-room.frontDoor.position.z)<.52;
        const wasOpen=room.frontDoor.rotation.y!==0;
        const open=Boolean(inDoorway||wasOpen&&nearDoorway);
        if(open!==wasOpen){
            room.frontDoor.rotation.y=open?-Math.PI*.56:0;
            if(open)room.entryBlocker.makeEmpty();else room.entryBlocker.copy(room.entryClosed);
        }
    }

    reception(){
        const {city,airport}=this.n,panel=airport.panel;
        this.checkCheckout();
        if(this.room){
            const {name,nightly}=this.room;
            panel.show(this.name,name+' room · Checkout on game day '+this.stay.checkout+'.',[
                ['Find the panoramic elevator','Take the glass lift from the east side of the lobby',()=>{
                    panel.close(true);this.move(this.guestLift.landing(0),this.guestLift.at(0,2.1,0));
                }],
                ['Extend one night · '+nightly+' coins','Keep the same room',()=>{
                    if(!this.charge(nightly))return;
                    this.stay.checkout++;this.save();this.reception();
                }],
                ['Check out','End this reservation',()=>{
                    this.endStay();panel.close(true);city.notice(this.name,'Checked out.');
                }]
            ]);
            return;
        }
        let nights;
        const items=panel.show(this.name,'Choose a room and the number of game nights to stay.',
            this.rooms.map(room=>[
                'Book '+room.name+' · '+room.nightly+' coins per night',room.description,()=>{
                    if(!nights.reportValidity())return;
                    const count=nights.valueAsNumber;
                    if(this.stay||!this.charge(room.nightly*count))return;
                    this.stay={room:room.id,checkout:city.day()+count};
                    panel.close(true);city.notice(this.name,room.name+' room booked. Use the guest elevator to reach floor '+room.level+'.');
                    this.save();
                }
            ]));
        const label=document.createElement('label');
        nights=document.createElement('input');
        nights.type='number';nights.required=true;nights.min=1;nights.max=99;nights.step=1;nights.value=1;
        label.className='whiteglass-nights';label.textContent='Nights';label.append(nights);items.prepend(label);
    }

    charge(coins){
        const market=this.n.city.market;
        if(market.spend(coins*100))return true;
        this.n.airport.panel.status.textContent='You need '+market.money(coins*100)+'.';
        return false;
    }

    checkCheckout(){
        const room=this.room;
        if(!room)return;
        const {city}=this.n,day=city.day();
        if(day<this.stay.checkout)return;
        if(room.unit.inside(city.camera.position)){
            const nights=day-this.stay.checkout+1,coins=room.nightly*nights;
            if(this.charge(coins)){
                this.stay.checkout+=nights;city.notice(this.name,'Late checkout · '+city.market.money(city.market.price(coins*100))+' for '+nights+' extra '+(nights===1?'night.':'nights.'));
                this.save();return;
            }
            room.unit.sleeping=false;
            this.n.seated=null;
            this.n.airport.panel.close(false);
            this.move(this.at(-7,2.1,-2.4),this.points.reception);
            city.notice(this.name,'Your stay ended. Book again at reception to return to your room.');
        }
        this.endStay();
    }

    endStay(){
        const unit=this.room?.unit;
        if(unit){unit.balcony.open=false;unit.syncBalconyDoor();}
        this.stay=null;
        this.save();
    }

    save(){window.activeNurseryGame?.persistence?.save();}

    update(dt,now,active){
        const camera=this.n.city.camera,level=active?this.levelAt(camera.position):null;
        this.guestLift.update(dt,camera.position);
        this.parkingLift.update(dt,camera.position);
        const nearby=active&&Math.abs(camera.position.x-this.x)<55&&Math.abs(camera.position.z-this.z)<56;
        this.lobbyLight.intensity=level!==null&&level>=0?2.0:0;
        this.garageLight.intensity=level===-1?2.1:0;
        this.clerk.root.visible=nearby;
        if(this.clerk.root.visible)this.n.city.residents.animate(this.clerk,false,dt,now);
        if(this.transit){
            const t=THREE.MathUtils.clamp((now-this.transit.started)/850,0,1),smooth=t*t*(3-2*t);
            const {from,to,rotation}=this.transit;
            camera.position.lerpVectors(from,to,smooth);
            this.rotor.rotation.y=rotation+smooth*Math.PI*2/3;
            if(t===1)this.transit=null;
        }
        const rampView=Math.abs(camera.position.x-this.x-27)<7&&camera.position.z>this.z+2&&camera.position.z<this.z+40;
        this.garageTraffic.visible=nearby&&(level===-1||rampView);
        for(const walker of this.walkers){
            const {person,points,next,underground}=walker;
            person.root.visible=nearby&&(underground?level===-1:level!==-1);
            if(person.root.visible&&this.n.city.residents.walk(person,points[next],dt,now))walker.next=(next+1)%points.length;
        }
        if(nearby)for(const driver of this.drivers)this.driveCar(driver,dt);
        this.checkCheckout();
        this.updateButler(dt,now,camera.position);
        if(nearby)this.animateFountain(this.vip.fountain,now);
        this.water.animate(now,nearby,dt);
        this.animateFireplace(this.vip.fireplace,now,nearby&&camera.position.y>this.vip.unit.y-2);
        for(const room of this.rooms)room.unit.render(active&&room.unit.inside(camera.position)&&!room.unit.onBalcony(camera.position));
    }

    driveCar(driver,dt){
        const {car,pace}=driver,pos=car.root.position,target=this.lane[driver.next];
        const ahead=target.clone().sub(pos),length=ahead.length();
        if(length<.15){driver.next=(driver.next+1)%this.lane.length;return;}
        ahead.divideScalar(length);
        const player=this.n.driving;
        const obstacles=[this.n.city.camera.position,player.layer==='surface'?player.position:null,
            ...this.walkers.filter(entry=>entry.underground).map(entry=>entry.person.root.position)];
        const otherCars=this.drivers.filter(other=>other!==driver).map(other=>other.car.root.position);
        const blocked=(point,reach,width)=>{
            if(!point||Math.abs(point.y-pos.y)>2.5)return false;
            const x=point.x-pos.x,z=point.z-pos.z,along=x*ahead.x+z*ahead.z;
            return along>0&&along<reach&&Math.abs(x*ahead.z-z*ahead.x)<width;
        };
        const waiting=obstacles.some(point=>blocked(point,3.9,1.30))||otherCars.some(point=>blocked(point,5.2,1.65));
        car.root.rotation.y=Math.atan2(ahead.x,ahead.z);
        if(waiting)return;
        const step=Math.min(length,pace*dt);
        pos.addScaledVector(ahead,step);this.n.models.roll(car,step,0);
    }

    snapshot(){return {stay:this.stay&&{...this.stay},settings:this.rooms.map(room=>room.unit.settings())};}

    restore(state,legacyDay,legacySettings){
        if(state){
            this.stay=state.stay&&this.rooms.some(room=>room.id===state.stay.room)?{...state.stay}:null;
            this.rooms.forEach((room,i)=>room.unit.restore(state.settings?.[i]));
            return;
        }
        if(legacyDay>=this.n.city.day())this.stay={room:'basic',checkout:legacyDay+1};
        this.rooms[0].unit.restore(legacySettings);
        const point=this.n.city.camera.position;
        if(Math.abs(point.x-this.x)<8&&Math.abs(point.z-this.z)<8&&point.y>32&&point.y<37)
            this.move(this.at(0,2.1,14),this.at(0,2.1,0));
    }
}
