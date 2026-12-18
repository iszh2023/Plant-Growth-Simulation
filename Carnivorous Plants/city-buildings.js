class CityBuildings {
    constructor(city) {
        this.city=city;this.garden=city.garden;this.root=city.root;
        this.lots=[];this.houses=[];this.businesses=[];this.doors=[];this.interiors=[];
        const colors={plaster:0xe8dfca,siding:0xb5c1a4,clay:0xc58065,cedar:0x86604b,
            oak:0xb68b5e,linen:0xe2d5ae,ceramic:0xedebdf,bath:0x9dbbb5,blueFabric:0x587685,
            oliveFabric:0x727958,darkWood:0x634535,counter:0x484b47,screen:0x1e2b32,
            stainless:0xb5c0be,charcoal:0x353e43,book:0xb27354,flower:0xcf8583,leaf:0x477052,
            bronze:0xa67f52,softWhite:0xf4ead7,terracottaPot:0xae694f,ochreLinen:0xbb945c,
            paleSage:0x9bad99,porcelain:0xf4f1e6,windowWood:0x665145,matBlack:0x282c29};
        for(const [name,color] of Object.entries(colors))city.materials[name]=new THREE.MeshStandardMaterial({color,roughness:.78});
        for(const [name,base] of [['oakFloor','#b99166'],['yardWalk','#afa597'],['tileFloor','#d1ddda'],['roofTile','#596367'],['terracotta','#986957']])
            city.materials[name]=new THREE.MeshStandardMaterial({map:this.surfaceTexture(name,base),roughness:.94});
        for(const [name,base] of [['wovenRug','#5d7980'],['quilt','#679298'],['ticking','#b3a285'],['bathTile','#c6d2bc'],
            ['plankWall','#a7a74a'],['jute','#84755d']]){
            const texture=this.surfaceTexture(name,base);
            city.materials[name]=new THREE.MeshStandardMaterial({map:texture,roughness:.95});
        }
        city.materials.lawn=new THREE.MeshStandardMaterial({map:this.surfaceTexture('lawn','#66794f'),roughness:1});
        city.materials.mirror=new THREE.MeshStandardMaterial({color:0xbccbd1,metalness:.24,roughness:.17,emissive:0x2e3a42,emissiveIntensity:.23});
        city.materials.frosted=new THREE.MeshStandardMaterial({color:0xd1ddd4,transparent:true,opacity:.72,
            depthWrite:false,side:THREE.DoubleSide,roughness:.89});
        city.materials.clearGlass=new THREE.MeshStandardMaterial({color:0x83acb7,transparent:true,opacity:.30,
            depthWrite:false,side:THREE.DoubleSide,roughness:.26,metalness:.10});
        city.materials.tvImage=this.televisionMaterial();
    }

    surfaceTexture(name,base) {
        const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d');
        ctx.fillStyle=base;ctx.fillRect(0,0,128,128);
        if(name==='oakFloor') {
            for(let row=0;row<8;row++){
                const y=row*16;
                ctx.fillStyle=['#a9835a','#c09a72','#b38a63','#ba956c'][row%4];ctx.fillRect(0,y,128,15);
                ctx.fillStyle='#8c6b4d';ctx.fillRect((row*47)%110,y,1,15);
                ctx.fillStyle='#e4c498';ctx.fillRect(0,y+3,128,1);
            }
        } else if(['wovenRug','quilt','ticking','jute'].includes(name)) {
            for(let i=0;i<128;i+=2){
                ctx.fillStyle=i%8?'#f8e6b71e':'#151d2644';ctx.fillRect(i,0,1,128);
                ctx.fillStyle=i%6?'#29262113':'#ffffff39';ctx.fillRect(0,i,128,1);
            }
            if(name==='quilt'){
                ctx.strokeStyle='#ffffff43';ctx.lineWidth=1;
                for(let i=-128;i<256;i+=16){
                    ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+128,128);ctx.stroke();
                    ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i-128,128);ctx.stroke();
                }
            }
            if(name==='ticking')for(let i=1;i<128;i+=14){
                ctx.fillStyle='#594a3a35';ctx.fillRect(i,0,2,128);
            }
        } else if(name==='bathTile'||name==='plankWall') {
            const tiles=name==='bathTile';
            for(let row=0;row<8;row++){
                ctx.fillStyle=tiles?['#bacabd','#d6e0d5','#c6d3c8'][row%3]:['#aaa486','#aaa689','#b7b090'][row%3];
                ctx.fillRect(0,row*16,128,15);
                if(tiles){
                    ctx.fillStyle='#e5e2d0';
                    for(let i=12*(row%2);i<128;i+=25)ctx.fillRect(i,row*16,1,15);
                }
                else {
                    ctx.fillStyle='#504c3638';ctx.fillRect(0,row*16+13,128,1);
                }
            }
        } else if(name==='lawn') {
            for(let i=0;i<2900;i++){
                ctx.fillStyle=['#21382030','#b8ac6622','#e9dfa312'][i%3];
                ctx.fillRect((i*49+Math.floor(i/38))%128,(i*31+Math.floor(i/29))%128,1+(i%2),2+i%5);
            }
        } else if(name==='roofTile'||name==='terracotta') {
            for(let row=0;row<11;row++){
                const y=row*12,offset=(row%2)*8;
                ctx.fillStyle='#221d1b2c';ctx.fillRect(0,y+11,128,2);
                ctx.fillStyle='#fff2d324';ctx.fillRect(0,y,128,2);
                for(let x=offset;x<128;x+=16)ctx.fillRect(x,y+2,1,9);
            }
        } else {
            for(let y=0;y<8;y++)for(let x=0;x<8;x++){
                ctx.fillStyle=(x+y)%2?'#ffffff19':'#342e2116';ctx.fillRect(x*16,y*16,15,15);
            }
        }
        for(let i=0;i<1100;i++){
            ctx.fillStyle=i%2?'#ffffff14':'#4031201a';
            ctx.fillRect((i*433)%127,(i*773+Math.floor(i/7))%127,1+(i%5===0),1);
        }
        const texture=new THREE.CanvasTexture(canvas);texture.anisotropy=4;return texture;
    }

    televisionMaterial() {
        const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
        const ctx=canvas.getContext('2d'),gradient=ctx.createLinearGradient(0,0,512,256);
        gradient.addColorStop(0,'#0d2627');gradient.addColorStop(1,'#355b46');
        ctx.fillStyle=gradient;ctx.fillRect(0,0,512,256);
        ctx.fillStyle='#f0dcb0';ctx.font='italic 59px Georgia';ctx.fillText('Root & Trap',39,115);
        ctx.font='bold 22px system-ui';ctx.fillStyle='#cfdfc2';ctx.fillText('PLANTS DELIVERED TO YOUR DOOR',42,167);
        ctx.fillStyle='#ddae69';ctx.fillRect(43,187,70,3);
        return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas)});
    }

    boxAt(site,material,x,y,z,w,h,d,solid=false) {
        this.city.box(material,site.x+x,y,site.z+z,w,h,d,solid).glassProperty=site;
    }

    at(site,x,y,z) {return new THREE.Vector3(site.x+x,y,site.z+z);}

    meshAt(site,material,geometry,x,y,z) {
        const mesh=new THREE.Mesh(geometry,this.city.materials[material]);
        mesh.position.copy(this.at(site,x,y,z));this.root.add(mesh);return mesh;
    }

    buildLot(lot) {
        this.lots.push(lot);
        const {row,col,x,z,w,d}=lot,i=row*10+col;
        if(CityServices.buildLot(this,lot))return true;
        if(CityPets.buildLot(this,lot))return true;
        if(row===5&&col===8){this.buildHome({x:x-2.5,z:z+.15,lot});return true;}
        if(row===4&&col===8){this.buildGarage({x,z:z-.6,lot});return true;}
        if((row===6&&col===8)||(row===6&&col===7)||(row===3&&col===8)) {
            const names={'6,8':'City Library','6,7':'Market Street Supermarket','3,8':'Corner Café'};
            this.buildBusiness({x,z,lot},w-3.5,d-3.8,names[row+','+col],i);return true;
        }
        const residential=col===9&&row>0&&row<9||col===0&&row>=2&&row<=7||
            row===8&&col>=1&&col<=4||row===1&&col>=5&&col<=7;
        if(!residential)return false;
        this.buildHouse({x,z:z+.75,lot},Math.min(w-3,12.5+(i%3)*.8),Math.min(d-6,9.4+(i%4)*.7),i);
        return true;
    }

    exterior(site,w,d,h,material,{front=-1,doorX=0,doorWidth=1.3,backDoor=null,windows=true,bay=null}={}) {
        const b=(...args)=>this.boxAt(site,...args),t=.17;
        for(const side of [-1,1]) {
            if(windows){
                const windowWidth=Math.min(2.5,d*.32);
                for(const end of [-1,1]){
                    const length=(d-windowWidth)/2;
                    b(material,side*w/2,h/2,end*(windowWidth/2+length/2),t,h,length,true);
                }
                b(material,side*w/2,.44,0,t,.88,windowWidth,true);
                b(material,side*w/2,(h+2.12)/2,0,t,h-2.12,windowWidth,true);
                b('clearGlass',side*w/2,1.50,0,.045,1.24,windowWidth,true);
                b('plaster',side*(w/2+.03),.91,0,.235,.081,windowWidth+.16);
            } else b(material,side*w/2,h/2,0,t,h,d,true);
        }
        for(const side of [-1,1]) {
            const entry=side===front?{x:doorX,width:doorWidth}:backDoor;
            const line=side*d/2;
            const openings=[entry,side===front?bay:null].filter(Boolean).sort((a,b)=>a.x-b.x);
            const spans=[];
            let cursor=-w/2;
            for(const opening of openings){
                spans.push([cursor,opening.x-opening.width/2]);
                cursor=opening.x+opening.width/2;
            }
            spans.push([cursor,w/2]);
            for(const [low,high] of spans){
                if(high-low<.08)continue;
                if(!windows||high-low<2.4){b(material,(low+high)/2,h/2,line,high-low,h,t,true);continue;}
                const span=high-low,width=Math.min(span-.65,span*.67),cx=(low+high)/2;
                b(material,low+(span-width)/4,h/2,line,(span-width)/2,h,t,true);
                b(material,high-(span-width)/4,h/2,line,(span-width)/2,h,t,true);
                b(material,cx,.46,line,width,.92,t,true);
                b(material,cx,(h+2.16)/2,line,width,h-2.16,t,true);
                b('clearGlass',cx,1.54,line,width,1.24,.055,true);
                b('plaster',cx,.94,line+side*.095,width+.16,.095,.31);
                b('darkWood',cx,1.54,line+side*.038,.06,1.23,.07);
            }
            for(const opening of openings)b(material,opening.x,(h+2.32)/2,line,opening.width,h-2.32,t,true);
        }
    }

    door(site,id,x,z,width,material,turn=-1) {
        const pivot=new THREE.Group();pivot.position.copy(this.at(site,x-width/2,0,z));this.root.add(pivot);
        const leaf=new THREE.Mesh(this.city.boxGeometry,this.city.materials[material]);
        leaf.position.set(width/2,1.24,0);leaf.scale.set(width-.055,2.20,.09);pivot.add(leaf);
        for(const side of [-1,1]){
            const handle=new THREE.Mesh(this.city.boxGeometry,this.city.materials.stainless);
            handle.position.set(width-.22,1.14,.077*side);handle.scale.set(.16,.045,.065);pivot.add(handle);
        }
        const bounds=new THREE.Box3().setFromObject(leaf);this.garden.colliders.push(bounds);
        const door={id,pivot,leaf,bounds,point:this.at(site,x,1.23,z),width,turn,angle:0,open:false,automaticUntil:0};
        this.doors.push(door);return door;
    }

    updateDoors(dt,now,camera=null) {
        for(const door of this.doors){
            const access=!door.private||this.access?.canEnter(door);
            if(door.lockBox){
                if(access)door.lockBox.makeEmpty();
                else door.lockBox.copy(door.lockBounds);
            }
            const closeToPlayer=camera&&access&&Math.abs(camera.position.y-door.point.y)<1.9&&
                Math.hypot(camera.position.x-door.point.x,camera.position.z-door.point.z)<door.width*.72+.45;
            const wanted=door.open||now<door.automaticUntil||closeToPlayer&&Math.abs(door.angle)>.5?door.turn*1.53:0;
            const angle=THREE.MathUtils.clamp(wanted,door.angle-dt*2.8,door.angle+dt*2.8);
            if(angle===door.angle)continue;
            door.angle=angle;door.pivot.rotation.y=angle;door.pivot.updateMatrixWorld(true);door.bounds.setFromObject(door.leaf);
        }
    }

    roof(site,w,d,h,style) {
        const b=(...args)=>this.boxAt(site,...args);
        const rise=style===1?0:style===2?1.28:1.76;
        site.roof={width:w+.3,depth:d+.37,height:h+(rise?.093:.26),rise};
        if(style===1) {
            b('roof',0,h+.13,0,w+.56,.26,d+.6,true);
            for(const side of [-1,1])b('plaster',side*w/2,h+.38,0,.12,.30,d+.27);
            return;
        }
        const slope=Math.atan2(rise,w/2);
        for(const side of [-1,1]){
            const roof=this.meshAt(site,style===2?'roofTile':'terracotta',
                new THREE.BoxGeometry(Math.hypot(w/2,rise)+.44,.17,d+.66),side*w/4,h+rise/2,0);
            roof.rotation.z=-side*slope;
        }
        for(let column=0;column<26;column++){
            const step=w/26,x=-w/2+(column+.5)*step,y=h+rise*(1-Math.abs(x)/(w/2));
            this.garden.collider(site.x+x,y,site.z,step+.005,.19,d+.47);
        }
        for(const end of [-1,1]){
            const gable=new THREE.Shape();gable.moveTo(-w/2,0);gable.lineTo(0,rise);gable.lineTo(w/2,0);
            const mesh=this.meshAt(site,'plaster',new THREE.ShapeGeometry(gable),0,h,end*d/2);
            mesh.rotation.y=end<0?Math.PI:0;
        }
        b('clay',-w*.23,h+rise*.72,-d*.24,.56,1.16,.65);
    }

    plot(site) {
        const {lot}=site;
        this.city.box('lawn',lot.x,.142,lot.z,lot.w-2.3,.014,lot.d-2.5);
    }

    yardFlowers(site,x,z,w=2.1) {
        this.boxAt(site,'darkWood',x,.205,z,w,.13,.72);
        for(let i=0;i<7;i++){
            const px=x-w*.43+i*w*.14,pz=z+Math.sin(i*3.7)*.20;
            this.boxAt(site,'leaf',px,.385,pz,.056,.30,.048);
            this.boxAt(site,'flower',px,.54+(i%3)*.018,pz,.13,.10,.13);
        }
    }

    buildHome(site) {
        const w=13.5,d=12,h=2.95,b=(...args)=>this.boxAt(site,...args);
        this.home=site;site.name='Your house';site.w=w;site.d=d;site.floor=.155;
        this.plot(site);
        b('oakFloor',0,.075,0,w,.16,d);
        this.exterior(site,w,d,h,'plaster',{doorWidth:1.42,backDoor:{x:4.5,width:1.38}});
        this.roof(site,w,d,h,0);
        b('linen',0,h-.044,0,w-.10,.10,d-.11);
        site.lamp=new THREE.PointLight(0xffe0a9,0,10.5,1.4);
        site.lamp.position.copy(this.at(site,.2,2.55,-3.38));this.root.add(site.lamp);
        site.door=this.door(site,'home-front',0,-6,1.42,'blue',-1);
        site.backDoor=this.door(site,'home-back',4.5,6,1.38,'cedar',1);
        for(const x of [-2.25,2.25])for(const z of [-3.44,3.44])
            b('plaster',x,1.55,z,.13,2.79,5.06,true);
        const columns=[-4.5,0,4.5];
        for(const side of [-1,1])for(const x of columns) {
            const z=side*.87,opening=1.23,part=(4.5-opening)/2;
            for(const end of [-1,1])b('plaster',x+end*(opening+part)/2,1.54,z,part,2.78,.13,true);
            b('plaster',x,2.68,z,opening,.48,.13,true);
        }
        site.bathDoor=this.door(site,'home-bath',0,.87,1.23,'oak',-1);
        site.rooms=[
            {name:'Study',x:-4.5,z:-3.44},{name:'Living room',x:0,z:-3.44},{name:'Kitchen',x:4.5,z:-3.44},
            {name:'Bedroom',x:-4.5,z:3.44},{name:'Bathroom',x:0,z:3.44},{name:'Dining room',x:4.5,z:3.44}
        ];
        for(const {name,x,z} of site.rooms){
            const floor=name==='Bathroom'||name==='Kitchen'?'tileFloor':'oakFloor';
            b(floor,x,.157,z,4.36,.012,4.96);
            b('charcoal',x,2.827,z,.67,.045,.59);
            b('light',x,2.797,z,.58,.035,.51);
        }
        b('yardWalk',0,.16,-7.15,3.6,.17,2.38);
        b('roof',0,2.77,-6.89,3.9,.14,1.96,true);
        for(const x of [-1.74,1.74])b('plaster',x,1.49,-7.76,.16,2.53,.16,true);
        b('yardWalk',-.22,.156,-8.12,1.42,.045,3.46);
        b('concrete',10.45,.118,-6.13,3.44,.16,6.42);
        b('yardWalk',4.49,.175,7.80,4.36,.085,3.34);
        this.yardFlowers(site,-3.5,-7.96,3.35);
        this.yardFlowers(site,4.11,-7.54,2.65);
        this.yardFlowers(site,-4.75,7.63,2.98);
        for(const [x,z] of [[-6.78,7.92],[-6.14,8.22],[-6.72,-7.74],[6.62,-7.72],[6.88,8.18]])
            this.city.crowns.push({x:site.x+x,y:.46,z:site.z+z,sx:.63,sy:.42,sz:.45,color:'tree',angle:x*.54});
        for(const side of [-1,1]){
            const x=side*7.85;b('cedar',x,.63,7.15,.11,1.02,3.75,true);
            for(let i=0;i<6;i++)b('darkWood',x,.77,5.43+i*.67,.19,1.24,.19);
        }
        b('cedar',0,.63,9.02,15.70,1.02,.13,true);
        for(let i=-7;i<=7;i++)b('darkWood',i*1.08,.77,9.03,.18,1.25,.19);
        this.outdoorSeat(site,1.85,8.10);
        b('concrete',6.08,.40,8.19,.49,.48,.49);
        b('charcoal',6.08,.66,8.19,.80,.23,.48);
        b('oak',-2.04,.44,-7.04,.76,.48,.53,true);

        // A clear route runs from the front door past the couch to the central hall.
        this.garden.collider(site.x-1.44,.45,site.z-3.40,.92,.55,2.34);
        this.upholstery(site,'oliveFabric',-1.44,.46,-3.40,.91,.49,2.27,.065);
        this.upholstery(site,'oliveFabric',-1.79,.84,-3.40,.26,.64,2.33,.064);
        for(const end of [-1,1])this.upholstery(site,'oliveFabric',-1.36,.69,-3.40+end*1.11,.74,.29,.24,.045);
        for(const z of [-4,-3.35,-2.71]){
            this.upholstery(site,'linen',-1.56,.83,z,.16,.32,.36,.045);
            this.upholstery(site,'siding',-1.26,.703,z,.48,.10,.57,.029);
        }
        b('wovenRug',.15,.175,-3.4,2.55,.024,3.40);
        for(const side of [-1,1]){
            b('linen',.15+side*1.15,.189,-3.40,.033,.006,3.15);
            b('linen',.15,.189,-3.40+side*1.52,2.30,.006,.034);
        }
        this.frameArt(site,-2.161,1.94,-3.25,Math.PI/2);
        this.frameArt(site,2.161,1.87,-5.11,-Math.PI/2);
        b('oak',-.38,.48,-3.4,.65,.12,1.23);
        for(const x of [-.59,-.17])for(const z of [-3.83,-2.98])b('darkWood',x,.28,z,.055,.31,.055);
        b('darkWood',1.80,.44,-3.43,.58,.56,2.03,true);
        b('screen',1.94,1.16,-3.43,.15,.98,1.71);
        b('tvImage',1.856,1.18,-3.43,.025,.84,1.52);
        site.tv=this.at(site,1.72,1.17,-3.43);
        this.potted(site,1.55,-5.39);

        // Study with shelves and an open desk alcove.
        this.bookcase(site,-5.68,-5.58,1.62);
        b('oak',-5.77,.93,-2.71,1.30,.12,.70,true);
        b('darkWood',-6.24,.49,-2.72,.11,.84,.62);
        b('darkWood',-5.16,.49,-2.72,.11,.84,.62);
        b('screen',-5.87,1.25,-2.97,.54,.35,.055);
        this.chair(site,-5.76,-2.11);
        this.potted(site,-3.03,-5.40);
        this.frameArt(site,-2.342,1.92,-3.89,-Math.PI/2);

        // Kitchen cabinets leave a full-length aisle to the dining room.
        b('oliveFabric',5.98,.60,-3.55,1.05,.86,3.78,true);
        b('counter',5.98,1.07,-3.55,1.10,.105,3.81);
        for(let i=0;i<5;i++)b('stainless',5.43,.79,-5.07+i*.68,.049,.037,.23);
        b('stainless',5.94,1.13,-4.25,.58,.048,.72);
        b('stainless',6.15,1.23,-4.25,.054,.23,.055);
        b('stainless',5.97,1.31,-4.25,.36,.055,.041);
        b('charcoal',5.97,1.132,-2.85,.75,.044,.73);
        for(const x of [5.77,6.16])for(const z of [-3.03,-2.68])b('stainless',x,1.16,z,.17,.025,.17);
        b('stainless',3.05,1.15,-5.41,.96,1.95,1.04,true);
        b('charcoal',2.66,1.25,-4.865,.05,.30,.06);
        b('charcoal',3.05,.83,-4.878,.94,.025,.015);

        this.bed(site,-5.2,4.25);
        b('cedar',-2.87,1.15,5.23,.82,1.99,1.19,true);
        b('stainless',-3.32,1.01,5.23,.055,.27,.05);
        this.potted(site,-5.92,1.44);
        this.frameArt(site,-2.344,2,4.85,-Math.PI/2);

        // Bathroom fixtures sit off the path from the privacy door.
        b('ceramic',-1.42,.467,4.52,1.08,.61,2.22,true);
        b('bath',-1.43,.785,4.51,.82,.038,1.87);
        b('ceramic',-1.44,.82,5.62,1.12,.095,.16);
        b('stainless',-1.40,.995,5.43,.38,.059,.048);
        b('oliveFabric',1.57,.61,5.22,.96,.89,1.11,true);
        b('ceramic',1.56,1.07,5.21,1.05,.14,1.20);
        b('bath',1.37,1.157,5.18,.51,.023,.58);
        b('clearGlass',1.99,1.89,5.22,.046,.79,.81);
        this.meshAt(site,'ceramic',new THREE.CylinderGeometry(.29,.205,.49,14),1.55,.4,2.02);
        b('ceramic',1.62,.74,1.74,.59,.59,.32);
        b('ceramic',1.49,.66,2.16,.53,.11,.65,true);
        b('bath',-.21,.168,2.58,1.01,.025,.62);

        b('oak',4.56,.95,3.87,1.37,.105,1.77,true);
        for(const x of [4.04,5.07])for(const z of [3.17,4.57])b('darkWood',x,.53,z,.086,.79,.085);
        this.chair(site,3.47,3.85);this.chair(site,5.63,3.85);
        b('ceramic',4.55,1.043,3.87,.35,.087,.33);
        b('cedar',6.15,.51,1.90,.70,.70,1.26,true);
        this.potted(site,6.02,5.36);
        this.frameArt(site,2.343,1.94,4.65,Math.PI/2);

        this.furnishHomeDetails(site);
        site.parcel=this.at(site,.93,.33,-6.62);
        site.parking=this.at(site,10.45,.19,-6.3);
        site.arrival=this.at(site,0,2.16,-8.40);
        site.deliveryPullout=this.at(site,4.6,.04,-11.1);
        this.interiors.push(site);
        this.city.sign('YOUR HOUSE',site.x,2.65,site.z-7.89,Math.PI,2.10);
    }

    furnishHomeDetails(site) {
        const b=(...args)=>this.boxAt(site,...args);
        const cylinder=(material,x,y,z,top,base,height,segments=18)=>
            this.meshAt(site,material,new THREE.CylinderGeometry(top,base,height,segments),x,y,z);
        const tray=(material,x,y,z,w,d)=>b(material,x,y,z,w,.027,d);
        const mug=(material,x,y,z,radius=.061)=>{
            cylinder(material,x,y+.057,z,radius,radius*.83,.113,14);
            const handle=this.meshAt(site,material,new THREE.TorusGeometry(.045,.010,6,13),x+radius,y+.059,z);
            return handle;
        };
        const clock=this.meshAt(site,'windowWood',new THREE.CylinderGeometry(.19,.19,.04,24),-.98,2.36,.776);
        clock.rotation.x=Math.PI/2;
        const clockface=this.meshAt(site,'softWhite',new THREE.CylinderGeometry(.165,.165,.015,24),-.98,2.36,.749);
        clockface.rotation.x=Math.PI/2;
        b('matBlack',-.98,2.382,.738,.017,.107,.012);
        const hour=this.meshAt(site,'matBlack',new THREE.BoxGeometry(.08,.014,.018),-1.008,2.338,.735);
        hour.rotation.z=.63;

        // Trim, millwork and folded curtains sit inside the actual window openings.
        for(const side of [-1,1]){
            b('softWhite',side*6.65,.246,0,.055,.17,11.77);
            for(const z of [-3.44,3.44])for(const face of [-1,1])b('softWhite',side*2.25+face*.084,.235,z,.039,.151,4.95);
            for(const x of [-4.5,0,4.5]){
                const z=side*.87;
                for(const end of [-1,1])b('softWhite',x+end*1.426,.233,z-side*.076,1.56,.146,.039);
                for(const end of [-1,1])b('softWhite',x+end*.655,1.27,z,.086,2.235,.194);
                b('softWhite',x,2.404,z,1.39,.093,.205);
            }
            b('softWhite',side*.746,1.23,-5.88,.092,2.18,.084);
        }
        for(const [x,z,w] of [[-3.7,-5.81,3.54],[3.7,-5.81,3.54],[-3.36,5.81,3.31]])this.curtains(site,x,z,w);
        b('jute',.06,.248,-7.21,1.22,.023,.59);
        b('ticking',.01,.166,-5.05,1.17,.016,1.12);
        b('wovenRug',-.02,.168,-.02,11.78,.024,.93);
        b('oak',1.64,.615,-4.81,.61,.11,.70);
        for(const x of [1.42,1.87])for(const z of [-5.07,-4.56])b('darkWood',x,.357,z,.067,.48,.065);
        tray('porcelain',1.63,.686,-4.86,.25,.22);
        b('stainless',1.62,.708,-4.88,.063,.019,.096);
        b('warmTrim',1.54,1.50,-5.79,.71,.091,.047);
        for(const x of [1.34,1.54,1.74])b('bronze',x,1.464,-5.733,.052,.102,.058);
        this.upholstery(site,'ticking',1.40,1.27,-5.66,.18,.43,.10,.026);

        // Living room fabrics, reading lamp and the pieces left on the coffee table.
        const coffee=this.meshAt(site,'oak',new THREE.CylinderGeometry(.116,.116,.018,18),-.48,.557,-3.61);
        coffee.scale.y=.85;
        mug('porcelain',-.48,.561,-3.61);
        tray('book',-.41,.565,-3.20,.31,.23);
        tray('softWhite',-.405,.582,-3.20,.285,.213);
        b('matBlack',-.55,.555,-3.07,.054,.025,.16);
        for(let i=0;i<4;i++)b('stainless',-.55,.571,-3.13+i*.029,.025,.007,.012);
        this.upholstery(site,'ochreLinen',-1.31,.748,-2.48,.39,.062,.50,.027);
        for(const z of [-4.32,-2.55]){
            b('cedar',1.481,.46,z,.028,.317,.385);
            b('bronze',1.453,.48,z,.025,.032,.135);
        }
        b('matBlack',1.81,.80,-4.18,.36,.11,.26);
        b('matBlack',1.81,.80,-2.67,.36,.11,.26);
        this.houseLamp(site,-1.80,-4.90,.16,1.46);
        this.frameArt(site,-2.157,2.04,-2.34,Math.PI/2);

        // Study desk with shelves, stationery and a small shaded lamp.
        tray('jute',-5.68,.998,-2.61,.61,.39);
        b('matBlack',-5.89,1.009,-2.66,.49,.027,.152);
        tray('softWhite',-5.34,1.016,-2.65,.153,.24);
        b('book',-5.38,1.035,-2.67,.021,.016,.151);
        this.houseLamp(site,-6.16,-2.77,1.001,.44);
        b('oak',-6.433,1.83,-3.23,.27,.11,2.44);
        for(const z of [-4.10,-3.01,-2.29]){
            b('book',-6.38,2.01,z,.19,.25,.12);
            b('siding',-6.39,2.002,z+.13,.18,.246,.083);
        }

        // Kitchen cupboards, a tiled backsplash, cookware and a breakfast tray.
        b('bathTile',6.645,1.56,-3.54,.027,1.08,3.62);
        b('paleSage',6.27,2.13,-3.40,.84,.74,3.71);
        for(let i=0;i<5;i++){
            const z=-4.87+i*.739;
            b('siding',5.833,2.13,z,.072,.707,.706);
            b('bronze',5.79,1.949,z+.183,.031,.127,.026);
            b('paleSage',5.426,.627,z,.052,.64,.704);
            b('cedar',5.394,.941,z,.024,.078,.715);
        }
        b('matBlack',5.423,.668,-2.86,.049,.55,.72);
        b('stainless',5.386,.876,-2.86,.028,.061,.61);
        b('mirror',5.389,.632,-2.86,.018,.26,.47);
        const pan=cylinder('matBlack',5.95,1.23,-2.68,.186,.15,.068);
        pan.rotation.y=.3;b('matBlack',5.73,1.237,-2.59,.33,.038,.057);
        tray('oak',5.90,1.145,-5.08,.44,.48);
        cylinder('ceramic',6.03,1.339,-5.10,.122,.15,.294);
        cylinder('bronze',6.03,1.498,-5.10,.14,.14,.04);
        mug('bath',5.69,1.145,-4.98);
        for(const z of [-2.03,-1.85])mug('porcelain',6.04,1.138,z,.049);

        // A quilt, night lamp, and wardrobe hardware make the bedroom feel occupied.
        b('plankWall',-2.327,1.52,3.44,.022,2.71,4.92);
        this.upholstery(site,'quilt',-5.20,.792,3.92,1.84,.087,1.65,.041);
        this.upholstery(site,'wovenRug',-5.20,.794,3.26,1.89,.056,.37,.028);
        b('wovenRug',-3.44,.171,3.59,.62,.022,2.04);
        for(const x of [-5.66,-4.77])this.upholstery(site,'ticking',x,.85,5.08,.75,.16,.43,.055);
        this.houseLamp(site,-3.87,5.16,.79,.40);
        b('oak',-3.295,.88,5.22,.031,1.73,.033);
        b('bronze',-3.267,1.01,5.07,.032,.27,.038);
        b('bronze',-3.267,1.01,5.36,.032,.27,.038);
        tray('book',-3.83,.802,4.91,.23,.16);
        b('ticking',-3.47,.53,1.65,.54,.69,.51);
        b('windowWood',-3.47,.89,1.65,.57,.065,.54);

        // Stoneware and tile details around the bath, vanity and towels.
        b('bathTile',-2.165,.93,3.55,.029,1.47,4.92);
        b('bathTile',2.166,.91,3.55,.029,1.46,4.92);
        b('bathTile',0,.93,5.891,4.33,1.48,.027);
        b('frosted',0,1.57,5.911,4.22,1.15,.028);
        b('softWhite',-2.139,1.682,3.54,.039,.048,4.94);
        b('softWhite',2.139,1.682,3.54,.039,.048,4.94);
        b('windowWood',2.00,1.89,5.22,.055,.87,.90);
        b('mirror',1.963,1.89,5.22,.028,.79,.80);
        b('stainless',1.93,1.30,5.20,.048,.27,.047);
        b('stainless',1.84,1.418,5.20,.21,.049,.046);
        mug('bath',1.67,1.149,5.63,.054);
        b('book',1.66,1.289,5.63,.022,.15,.023);
        b('softWhite',1.70,1.294,5.65,.020,.15,.022);
        b('bronze',.86,1.22,5.795,.56,.053,.061);
        this.upholstery(site,'ticking',.86,1.06,5.752,.42,.36,.054,.022);
        b('stainless',-1.47,2.195,4.48,1.23,.037,.036);
        b('clearGlass',-.95,1.50,5.14,.046,1.30,.76);
        b('stainless',-.95,2.133,5.14,.042,.035,.79);

        // Table settings, a framed print and a planted patio behind the house.
        tray('ticking',4.54,1.016,3.86,.44,1.62);
        for(const x of [4.10,5.00])for(const z of [3.46,4.31]){
            cylinder('porcelain',x,1.043,z,.135,.105,.025);
            b('stainless',x>4.45?x+.17:x-.172,1.05,z,.022,.025,.176);
        }
        cylinder('terracottaPot',4.54,1.148,3.88,.081,.084,.26);
        for(const side of [-1,1]){
            b('leaf',4.54+side*.068,1.318,3.88,.137,.035,.18);
            b('flower',4.54+side*.085,1.474,3.88,.109,.060,.087);
        }
        b('oak',6.08,.887,1.90,.83,.071,1.32);
        for(const z of [1.57,2.22])b('bronze',5.76,.588,z,.029,.059,.174);
        tray('jute',4.49,.233,7.07,1.18,.51);
        const table=new THREE.Group();this.root.add(table);
        table.add(cylinder('cedar',4.19,.76,8.03,.57,.57,.105,20));
        table.add(cylinder('darkWood',4.19,.465,8.03,.067,.096,.49));
        table.add(cylinder('darkWood',4.19,.226,8.03,.36,.38,.061));
        this.city.registerImpactObject(table,'Breakfast table');
        this.chair(site,3.37,8.14,true);
        this.potted(site,5.66,6.77);
        this.potted(site,-1.72,-7.21);
        b('ceramic',-2.09,.748,-6.95,.383,.103,.286);
        b('charcoal',-4.84,.69,-8.57,.372,.57,.301);
        b('bronze',-4.84,.981,-8.58,.43,.043,.346);
        b('darkWood',-4.84,.31,-8.58,.083,.53,.079);
        b('rail',-1.64,1.09,-7.71,.082,.083,.76);
        b('rail',1.64,1.09,-7.71,.082,.083,.76);
        this.houseLamp(site,1.38,-6.29,1.88,.46);
    }

    houseLamp(site,x,z,base,height) {
        this.meshAt(site,'bronze',new THREE.CylinderGeometry(.132,.16,.045,18),x,base+.026,z);
        this.meshAt(site,'bronze',new THREE.CylinderGeometry(.027,.032,height*.76,12),x,base+height*.42,z);
        this.meshAt(site,'ticking',new THREE.CylinderGeometry(.124,.212,height*.23,18,1,true),x,base+height*.86,z);
        this.meshAt(site,'light',new THREE.SphereGeometry(.084,10,7),x,base+height*.825,z);
    }

    curtains(site,x,z,width) {
        const b=(...args)=>this.boxAt(site,...args),rodY=2.345;
        b('bronze',x,rodY,z,width+.35,.046,.046);
        for(const side of [-1,1]){
            const span=x+side*(width/2-.16);
            for(let i=0;i<8;i++){
                const offset=(i-3.5)*.074,fold=(i%2)*.043;
                b(i%2?'linen':'ticking',span+offset,1.43,z+fold,.09,1.69,.089);
            }
            b('bronze',span,1.65,z+.07,.50,.023,.027);
        }
    }

    upholstery(site,material,x,y,z,width,height,depth,radius) {
        const shape=new THREE.Shape(),w=width/2-radius,h=height/2-radius;
        shape.moveTo(-w,-h);shape.lineTo(w,-h);shape.lineTo(w,h);shape.lineTo(-w,h);shape.closePath();
        const geo=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.015,depth-2*radius),steps:1,
            bevelEnabled:true,bevelSegments:3,bevelSize:radius,bevelThickness:radius});
        geo.translate(0,0,-Math.max(.015,depth-2*radius)/2);
        this.meshAt(site,material,geo,x,y,z);
    }

    frameArt(site,x,y,z,yaw) {
        if(!this.art){
            const canvas=document.createElement('canvas');canvas.width=128;canvas.height=160;
            const ctx=canvas.getContext('2d');
            ctx.fillStyle='#604b3c';ctx.fillRect(0,0,128,160);
            ctx.fillStyle='#dad2bb';ctx.fillRect(6,6,116,148);
            ctx.fillStyle='#dedfc7';ctx.fillRect(15,15,98,130);
            ctx.strokeStyle='#536246';ctx.lineWidth=2;ctx.beginPath();
            ctx.moveTo(65,129);ctx.bezierCurveTo(87,94,48,60,66,27);ctx.stroke();
            for(let i=0;i<8;i++){
                const left=i%2===0?1:-1,y=28+i*12,x=67+left*13;
                ctx.fillStyle=['#657858','#9e9a6d','#778962'][i%3];
                ctx.beginPath();ctx.ellipse(x,y,18,6,left*.54,0,Math.PI*2);ctx.fill();
            }
            this.art=new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(canvas),roughness:.96});
        }
        const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.48,.60),this.art);
        mesh.position.copy(this.at(site,x,y,z));mesh.rotation.y=yaw;this.root.add(mesh);
    }

    chair(site,x,z,rotate=false,y=0) {
        const b=(...args)=>this.boxAt(site,...args);
        this.city.withProp('Chair',()=>{
            b('darkWood',x,.51+y,z,.50,.095,.53);
            b('linen',x,.576+y,z,.493,.052,.48);
            b('darkWood',x+(rotate?.22:0),.80+y,z+(rotate?0:.22),rotate?.08:.48,.49,rotate?.47:.079);
            for(const i of [-1,1])for(const j of [-1,1])b('darkWood',x+i*.20,.32+y,z+j*.20,.055,.42,.055);
        });
    }

    bed(site,x,z,y=0) {
        const b=(...args)=>this.boxAt(site,...args);
        b('darkWood',x,.38+y,z,1.95,.39,2.48,true);
        b('ceramic',x,.63+y,z,1.86,.22,2.38);
        site.bedding=this.meshAt(site,'blueFabric',new THREE.BoxGeometry(1.89,.09,1.70),x,.758+y,z-.31);
        site.bedPoint=this.at(site,x,.803+y,z-.24);
        b('darkWood',x,.90+y,z+1.21,2.03,1.08,.15);
        for(const side of [-1,1])b('linen',x+side*.44,.81+y,z+.80,.75,.13,.41);
        b('cedar',x+1.36,.50+y,z+.84,.54,.56,.55);
    }

    potted(site,x,z,y=0) {
        this.meshAt(site,'clay',new THREE.CylinderGeometry(.22,.155,.31,10),x,.31+y,z);
        for(let i=0;i<4;i++){
            const leaf=this.meshAt(site,'leaf',new THREE.SphereGeometry(1,8,5),x+Math.cos(i*2)*.17,.69+y+(i%2)*.15,z+Math.sin(i*2)*.16);
            leaf.scale.set(.09,.26,.135);leaf.rotation.z=Math.sin(i*3.1)*.61;
        }
    }

    bookcase(site,x,z,width=1.65,y=0) {
        const b=(...args)=>this.boxAt(site,...args);
        b('darkWood',x,.995+y,z,width,1.72,.37,true);
        for(let tier=0;tier<3;tier++){
            const height=.39+tier*.54+y;
            b('oak',x,height,z+.10,width,.085,.40);
            for(let i=0;i<7;i++){
                const size=.25+(i%3)*.04;
                b(['book','blue','ivy','clay'][i%4],x+(i-3)*width*.119,height+.05+size/2,z+.24,.105,size,.17);
            }
        }
    }

    outdoorSeat(site,x,z) {
        const b=(...args)=>this.boxAt(site,...args);
        b('cedar',x,.48,z,1.42,.10,.54);
        b('cedar',x,.76,z+.23,1.42,.43,.075);
        for(const side of [-1,1])b('rail',x+side*.57,.30,z,.10,.36,.40);
    }

    buildHouse(site,w,d,i) {
        Object.assign(site,{name:'House '+(14+i),w,d,floor:.15});
        const b=(...args)=>this.boxAt(site,...args),style=i%3,upper=i%4!==0;
        const shade=['siding','clay','plaster','blue','cream'][i%5];
        this.plot(site);
        b('oakFloor',0,.075,0,w,.15,d);
        const bay=style===2?{x:w*.26,width:3}:null;
        this.exterior(site,w,d,2.97,shade,{doorX:-.5,doorWidth:1.34,bay});
        site.door=this.door(site,'neighbor-'+i,-.5,-d/2,1.34,'cedar');site.door.private=true;
        const threshold=this.at(site,-.5,1.23,-d/2);
        site.door.lockBox=this.garden.collider(threshold.x,threshold.y,threshold.z,1.34,2.27,.17);
        site.door.lockBounds=site.door.lockBox.clone();
        b('yardWalk',-.5,.155,-d/2-1.74,1.28,.055,3.6);
        b('cedar',-.5,.19,-d/2-.42,2.48,.16,.92);
        this.yardFlowers(site,-w*.34,-d/2-.93,Math.min(2.3,w*.25));
        this.outdoorSeat(site,w*.31,-d/2-.71);
        this.bookcase(site,-w/2+.98,d/2-.45,1.26);
        b('oliveFabric',-w/2+.7,.57,-.85,.91,.84,2.3,true);
        b('oak',-w/2+1.65,.49,-.85,.76,.10,1.17);
        b('blueFabric',-w/4,.169,0,2.5,.026,3.5);
        b('counter',0,.67,d/2-.52,2.9,.99,.80,true);
        this.potted(site,1.9,d/2-.81);
        if(upper)this.upperFloor(site,shade);
        else this.bed(site,w/2-1.4,d/2-1.52);
        if(style===2){site.bayWindow=true;this.bayWindow(site);}
        this.roof(site,w,d,upper?5.94:2.97,style);
        site.yard=this.at(site,-w*.22,.16,-d/2-2.05);
        site.front=this.at(site,-.5,site.floor,-d/2+.58);
        site.porch=this.at(site,-.5,.21,-d/2-.88);
        site.sidewalk=this.at(site,-.5,.14,site.lot.back+3.78-site.z);
        site.indoor=this.at(site,-.45,site.floor,-d*.05);
        site.flowerbed=this.at(site,-w*.34,.24,-d/2-.93);
        this.houses.push(site);this.interiors.push(site);
    }

    bayWindow(site) {
        const width=3,center=site.w*.26,front=-site.d/2;
        const points=[];
        // The projecting wall is a shallow arc, with separate windowpanes and mullions.
        for(let i=0;i<=12;i++) {
            const u=i/12,x=center-width/2+u*width,z=front-.04-Math.sin(u*Math.PI)*.91;
            points.push(new THREE.Vector2(x,z));
        }
        const outline=new THREE.Shape();outline.moveTo(points[0].x,-front);
        for(const point of points)outline.lineTo(point.x,-point.y);
        outline.lineTo(points.at(-1).x,-front);outline.closePath();
        const floor=this.meshAt(site,'oakFloor',new THREE.ShapeGeometry(outline),0,.151,0);
        floor.rotation.x=-Math.PI/2;
        const lid=this.meshAt(site,'roofTile',new THREE.ShapeGeometry(outline),0,2.32,0);
        lid.rotation.x=-Math.PI/2;
        for(let i=0;i<points.length-1;i++){
            const a=points[i],b=points[i+1],mid=a.clone().lerp(b,.5),rx=Math.atan2(b.y-a.y,b.x-a.x);
            for(const [mat,y,h] of [['clay',.45,.86],['clearGlass',1.44,1.12],['plaster',2.05,.14]]){
                const pane=this.meshAt(site,mat,new THREE.BoxGeometry(a.distanceTo(b)+.019,h,.08),mid.x,y,mid.y);
                pane.rotation.y=-rx;
            }
            this.boxAt(site,'cedar',a.x,1.46,a.y,.053,1.20,.066);
            this.garden.collider(site.x+mid.x,.97,site.z+mid.y,a.distanceTo(b)+.06,1.94,Math.abs(a.y-b.y)+.10);
        }
    }

    upperFloor(site,material) {
        const {w,d}=site,b=(...args)=>this.boxAt(site,...args),level=3.07;
        const stair={x:w/2-1.01,width:1.31,bottom:-d/2+.7,top:-d/2+5.12,rise:level};
        site.stair=stair;const left=stair.x-stair.width/2-.14,right=w/2;
        b('oakFloor',(left-w/2)/2,level-.085,0,left+w/2,.17,d-.12);
        b('oakFloor',(left+right)/2,level-.085,(stair.top+d/2)/2,right-left,.17,d/2-stair.top);
        b('oakFloor',(left+right)/2,level-.085,(-d/2+stair.bottom)/2,right-left,.17,stair.bottom+d/2);
        for(const side of [-1,1]){
            b(material,side*w/2,4.49,0,.18,2.86,d,true);
            const z=side*d/2;
            b(material,0,3.46,z,w,.87,.18,true);b(material,0,5.52,z,w,.86,.18,true);
            for(const x of [-w*.27,w*.27]) {
                b('clearGlass',x,4.47,z,w*.32,1.17,.059,true);
                b('plaster',x,3.92,z,w*.35,.10,.24);
            }
            for(const x of [-w*.435,0,w*.435])b(material,x,4.47,z,w*.13,1.20,.17,true);
        }
        const run=stair.top-stair.bottom;
        for(let i=0;i<15;i++){
            const height=site.floor+(level-site.floor)*(i+1)/15,z=stair.bottom+run*(i+.5)/15;
            b('oak',stair.x,height-.08,z,stair.width,.16,run/15+.018);
            b('cedar',stair.x,height-.18,z-run/30,stair.width,.2,.048);
        }
        for(let i=0;i<6;i++){
            const z=stair.bottom+i*run/5;
            b('rail',left,site.floor+(level-site.floor)*i/5+.5,z,.077,1.02,.077);
        }
        b('rail',left,level+.57,(stair.top+stair.bottom)/2,.08,1.02,run,true);
        this.bed(site,-w*.20,d*.21,level-.15);
        this.bookcase(site,-w*.26,-d/2+.44,1.74,level-.15);
    }

    lobby(x,z,w,d,i) {
        const site={x,z,w,d,floor:.145,name:'City building'};
        const b=(...args)=>this.boxAt(site,...args);
        b('tileFloor',0,.075,0,w-.18,.15,d-.17);
        b('plaster',0,1.55,-d/2,w,3.10,.18,true);
        for(const side of [-1,1]){
            b('plaster',side*w/2,1.55,0,.19,3.10,d,true);
            const width=w/2-1.28,x=side*(1.28+width/2);
            b('trim',x,.35,d/2,width,.70,.22,true);
            b('clearGlass',x,1.72,d/2,width,2.04,.055,true);
            b('plaster',x,2.96,d/2,width,.45,.22,true);
            b('charcoal',side*1.28,1.49,d/2,.12,2.92,.16);
        }
        b('plaster',0,2.85,d/2,2.56,.50,.18,true);
        if(w<9.1){
            b('oak',-w*.20,.67,-d*.22,1.86,1.04,.77,true);
            this.outdoorSeat(site,w*.20,d*.26);
        } else {
            const counter=i%2?'cedar':'counter';
            b(counter,-w*.24,.65,-d*.23,w*.38,1.02,1.15,true);
            b('blueFabric',w*.23,.55,d*.15,1.69,.87,.64,true);
            b('oak',w*.22,.50,d*.055,1.03,.11,.64);
            b('darkWood',w*.22,.76,-d*.31,w*.36,1.22,.39,true);
        }
        this.interiors.push(site);
    }

    buildBusiness(site,w,d,name,i) {
        const b=(...args)=>this.boxAt(site,...args);
        this.lobby(site.x,site.z,w,d,i);
        site.name=name;
        site.staffPoint=this.at(site,-w*.23,.15,-d*.23-1.08);
        site.visitorRoute=[this.at(site,-2.1,.14,site.lot.front-3.82-site.z),this.at(site,0,.15,d/2+.53),
            this.at(site,0,.15,d*.18),this.at(site,-w*.16,.15,-d*.10),this.at(site,0,.15,d*.18),
            this.at(site,0,.15,d/2+.53)];
        this.businesses.push(site);
        if(name==='Market Street Supermarket'||name==='Corner Café'){
            site.arrival=this.at(site,0,2.14,d/2+1.6);
            site.parking=this.at(site,4.3,.08,site.lot.front-site.z-3.45);
            site.foodCounter=this.at(site,-w*.23,1.3,-d*.23+.2);
        }
        if(name==='Market Street Supermarket'){
            this.supermarket=site;
            b('counter',-w*.23,.65,-d*.23,3.26,1.30,.76,true);
            for(const z of [-d*.21,d*.18])for(const x of [w*.22,w*.38]){
                b('oak',x,.86,z,1.05,1.70,2.98,true);
                for(const y of [.55,1.02,1.48])for(let i=0;i<7;i++)
                    b(['clay','blue','cream','ivy'][i%4],x-.48,y,z-1.16+i*.386,.24,.28,.25);
            }
            this.city.sign('FOOD & DRINKS • 5 COINS',site.x-w*.23,2.37,site.z-d*.23+.43,0,3.94);
        }
        b('clay',0,3.39,0,w+.14,.63,d+.13);
        this.roof(site,w,d,3.63,i%3);
        this.city.sign(name.toUpperCase(),site.x,2.81,site.z+d/2+.24,0,Math.min(w-.4,6.8));
        b('blueFabric',0,.168,d*.21,3.8,.031,2.11);
        this.potted(site,-w*.35,d*.32);this.potted(site,w*.36,d*.31);
        if(name==='City Library'){
            for(const x of [-w*.25,0,w*.25])this.bookcase(site,x,-d/2+.51,2.55);
            b('oak',w*.25,.91,-d*.14,2.08,.13,1.05,true);
            this.chair(site,w*.25,-d*.14+.74);
        } else if(name==='Corner Café'){
            this.cafe=site;
            this.city.sign('CAFÉ MENU • 5 COINS',site.x-w*.23,2.37,site.z-d*.23+.43,0,3.15);
            for(const x of [w*.19,w*.34])for(const z of [-d*.20,.16*d]){
                b('oak',x,.90,z,.94,.12,.83,true);this.chair(site,x,z+.65);
            }
        } else for(const x of [-w*.26,w*.24])this.bookcase(site,x,-d/2+.51,2.82);
    }

    buildGarage(site) {
        const w=15.65,d=12.7,b=(...args)=>this.boxAt(site,...args);
        site.name='Market Street Auto';site.floor=.10;site.w=w;site.d=d;this.garage=site;
        b('concrete',0,.082,0,w,.164,d);
        for(const side of [-1,1])b('clay',side*w/2,1.98,0,.22,3.95,d,true);
        b('clay',0,1.98,-d/2,w,3.95,.24,true);
        const opening=5.75,x=-1.9;
        for(const [a,c] of [[-w/2,x-opening/2],[x+opening/2,w/2]])
            b('plaster',(a+c)/2,1.98,d/2,c-a,3.95,.22,true);
        b('clay',x,3.65,d/2,opening,.63,.25,true);
        b('roof',0,4.05,0,w+.43,.31,d+.46,true);
        b('concrete',x,.075,d/2+2.36,5.7,.13,4.72);
        for(const s of [-1,1]){
            b('stripe',x+s*1.54,.174,3.5,.105,.012,5.50);
            b('stripe',x+s*1.33,.301,1.34,.084,.020,4.29);
            b('light',x+s*1.68,3.81,1.44,.28,.065,2.25);
        }
        b('stripe',x,.301,-.68,2.80,.020,.093);
        for(const s of [-1,1])b('blue',x+s*2.64,1.48,1.29,.15,2.77,.26,true);
        b('charcoal',x,.20,1.25,3.05,.19,4.62);
        b('counter',4.8,.69,-3.45,4.12,1.13,.86,true);
        for(let i=0;i<5;i++)b('stainless',3.09+i*.75,.78,-2.989,.36,.056,.041);
        b('red',5.97,.74,-1.71,.86,1.31,.63,true);
        for(let i=0;i<4;i++)b('stainless',5.97,.56+i*.21,-1.377,.68,.032,.045);
        b('linen',4.8,2.40,-3.92,4.04,1.41,.085);
        for(let i=0;i<7;i++)b('charcoal',3.17+i*.51,2.29,-3.85,.071,.46,.048);
        this.city.sign('MARKET STREET AUTO',site.x,3.65,site.z+d/2+.36,0,6.5);
        this.city.sign('SERVICE BAY',site.x+x,2.75,site.z-4.6,0,3.6);
        this.city.sign('REPAIRS · E AT COUNTER',site.x+4.8,1.47,site.z-2.97,0,2.90);
        this.city.sign('CUSTOMIZE · G',site.x+4.35,2.82,site.z-2.97,0,2.95);
        site.service=this.at(site,x,.06,2.78);
        site.counter=this.at(site,4.8,1.37,-3.40);
        site.arrival=this.at(site,x,2.14,d/2+1.65);
        site.technician=this.at(site,4.75,.14,-4.30);
        this.interiors.push(site);
    }

    floorAt(position,eyeHeight) {
        const hotelFloor=this.city.meadow?.whiteglass.floorAt(position,eyeHeight);
        if(hotelFloor!=null)return hotelFloor;
        const {x,z,y}=position,feet=y-eyeHeight;
        let floor=0;
        for(const site of this.interiors){
            if(site.elevated&&feet<site.floor-1.35)continue;
            const px=x-site.x,pz=z-site.z;
            const roof=site.roof;
            if(roof&&Math.abs(px)<roof.width/2&&Math.abs(pz)<roof.depth/2){
                const top=roof.height+roof.rise*(1-Math.min(1,Math.abs(px)/(site.w/2)));
                if(feet>=top-.50)floor=Math.max(floor,top);
            }
            const inBay=site.bayWindow&&pz>=-site.d/2-.91&&pz<-site.d/2&&Math.abs(px-site.w*.26)<1.49;
            if(!inBay&&(Math.abs(px)>site.w/2-.05||Math.abs(pz)>site.d/2+.05))continue;
            floor=Math.max(floor,site.floor);
            const s=site.stair;
            if(!s)continue;
            if(Math.abs(px-s.x)<s.width/2+.04&&pz>=s.bottom-.13&&pz<=s.top+.10){
                const ramp=THREE.MathUtils.lerp(site.floor,s.rise,THREE.MathUtils.clamp((pz-s.bottom)/(s.top-s.bottom),0,1));
                if(feet>=ramp-.68)floor=Math.max(floor,ramp);
            } else if(feet>=s.rise-.36)floor=Math.max(floor,s.rise);
        }
        return floor;
    }

    location(position) {
        const home=this.home;
        if(position.y<2.88&&Math.abs(position.x-home.x)<home.w/2&&Math.abs(position.z-home.z)<home.d/2) {
            const z=position.z-home.z,x=position.x-home.x;
            if(Math.abs(z)<.91)return 'Your house';
            const column=THREE.MathUtils.clamp(Math.floor((x+6.75)/4.5),0,2);
            return home.rooms[(z>0?3:0)+column].name;
        }
        const g=this.garage;
        if(Math.abs(position.x-g.x)<g.w/2&&Math.abs(position.z-g.z)<g.d/2)return g.name;
        for(const station of [this.policeStation,this.fireStation]){
            if(Math.abs(position.x-station.bay.x)<7.1&&Math.abs(position.z-station.bay.z)<10)return station.name;
        }
        if(Math.abs(position.x-this.construction.point.x)<8.3&&Math.abs(position.z-this.construction.point.z)<11)return 'Construction site';
        return null;
    }

    snapshot(){return this.doors.filter(door=>door.open).map(door=>door.id);}
    restore(ids=[]){
        for(const door of this.doors)door.open=ids.includes(door.id);
        this.updateDoors(1,0);
    }
}
