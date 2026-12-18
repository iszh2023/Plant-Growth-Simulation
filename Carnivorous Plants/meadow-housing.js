class MeadowCottage {
    constructor(surface,x,z,index,{name,price,w,d,shade,roof,upper,age}){
        Object.assign(this,{surface,x,z,w,d,name,price,age,upper,index,floor:.15,brightness:.82,closed:false,sleeping:false});
        const b=surface.buildings,box=(...args)=>b.boxAt(this,...args);
        const side=index%2?1:-1,couchX=side*(w/2-1.15),livingZ=index%3===1?-1.2:1.1;
        const handleX=index%3===2?.82:0;
        const path=d/2+1.8;
        box('lawn',0,.081,0,w+3.1,.15,d+3.2);
        box('oakFloor',0,.075,0,w,.15,d);
        b.exterior(this,w,d,2.97,shade,{front:1,doorX:handleX,doorWidth:1.54});
        if(upper)b.upperFloor(this,shade);
        b.roof(this,w,d,upper?5.94:2.97,roof);
        this.door=b.door(this,'meadow-house-'+(index+1),handleX,d/2,1.54,index%2?'cedar':'blue',-1);
        this.lock=surface.garden.collider(x+handleX,1.23,z+d/2,1.48,2.27,.16);
        this.point=b.at(this,handleX,1.38,d/2+.15);
        this.exit=b.at(this,handleX,2,path);
        box('yardWalk',handleX,.085,path,1.76,.17,3.6);
        box('cedar',handleX,.11,d/2+.64,2.56,.22,1.04);
        if(index!==0){
            box('terracotta',handleX,2.64,d/2+.78,w*.5,.16,1.96);
            for(const edge of [-1,1])box('cedar',handleX+edge*(w*.24),1.38,d/2+1.54,.15,2.48,.16,true);
        }
        b.yardFlowers(this,-w*.31,d/2+.71,Math.min(w*.27,2.8));
        b.potted(this,w*.36,d/2+.72);
        if(index>=2)b.outdoorSeat(this,w*.31,d/2+1.15);
        box('wovenRug',couchX-side*.90,.159,livingZ,2.4,.022,2.7);
        box(index%2?'oliveFabric':'blueFabric',couchX,.55,livingZ,.88,.84,index>2?2.75:2.08,true);
        box('darkWood',couchX-side*1.23,.51,livingZ,.66,.17,1.13,true);
        const tvZ=-d/2+.91,tvX=side*(w*.26);
        box('cedar',tvX,.47,tvZ+.14,1.85,.82,.52,true);
        box('tvImage',tvX,1.36,tvZ,1.61,.90,.105);
        box('counter',-side*(w/2-.54),.61,.35,.81,1.12,2.45,true);
        box('stainless',-side*(w/2-.55),1.19,.72,.54,.06,.46);
        if(index>0)b.bookcase(this,side*w*.27,d/2-.42,1.26);
        if(index>2)b.potted(this,side*w*.34,-d/2+.72);
        if(!upper){
            const bedX=-side*(w/2-1.30),bedZ=-d/2+1.59;
            b.bed(this,bedX,bedZ);
            if(index>0){
                const partitionX=bedX+side*1.61;
                box('plaster',partitionX,1.55,-d/2+1.35,.13,2.8,2.7,true);
                box('oak',bedX,.85,-d/2+3.31,1.9,1.38,.45,true);
            }
        }
        this.beanbag=new CityBeanbag(surface,b.at(this,-side*w*.24,.15,d/2-1.30),side*.70,index%2?'ochreLinen':'oliveFabric');
        this.light=new THREE.PointLight(0xffe3b8,0,9.5,1.4);
        this.light.position.copy(b.at(this,0,2.64,.08));surface.root.add(this.light);
        this.curtain=new THREE.Mesh(surface.boxGeometry,surface.materials.wovenRug);
        this.curtain.position.copy(b.at(this,w/2-.14,1.5,0));this.curtain.scale.set(.05,1.28,Math.min(2.5,d*.32));surface.root.add(this.curtain);
        this.points={tv:b.at(this,tvX,1.40,tvZ-.10),light:b.at(this,handleX+.97,1.48,d/2-.2),
            curtain:b.at(this,w/2-.24,1.50,0)};
        surface.sign(name.toUpperCase(),x,2.5,z+d/2+.11,Math.min(4.65,w*.64));
        b.interiors.push(this);
    }

    connect(n){this.n=n;}
    inside(point){
        return Math.abs(point.x-this.x)<this.w/2&&Math.abs(point.z-this.z)<this.d/2&&point.y>.1&&point.y<(this.upper?6:3);
    }
    arrive(){
        this.n.stopMovement();
        this.n.city.camera.position.copy(this.point).setY(2.15).z-=1.35;
        this.n.city.camera.lookAt(this.x,2.15,this.z);
    }
    render(active){
        this.light.intensity=active?this.brightness*.95:0;
        this.curtain.visible=this.closed;
    }
    targets(add){
        this.beanbag.target(add);
        const actions=[[this.bedPoint,'E · Rest on the bed','bed'],[this.points.tv,'E · Order plants and snacks','tv'],
            [this.points.light,'E · Adjust room lighting','light'],[this.points.curtain,
                this.closed?'E · Open curtain':'E · Close curtain','curtain']];
        for(const [point,label,action] of actions)add(point,'suite',label,2.65,{suite:this,action});
    }
    use(action,exit,shop){
        const {n}=this,camera=n.city.camera;
        if(action==='curtain')this.closed=!this.closed;
        else if(action==='tv')shop();
        else if(action==='light')n.airport.panel.lightControls(this);
        else if(action==='bed'){
            n.stopMovement();this.sleeping=!this.sleeping;
            if(this.sleeping){
                this.standing=camera.position.clone();
                camera.position.copy(this.bedPoint).y+=.68;
                camera.lookAt(camera.position.clone().add(new THREE.Vector3(0,.7,-2)));
            }else if(this.standing)camera.position.copy(this.standing);
        }
        window.activeNurseryGame?.persistence?.save();
    }
    settings(){return {brightness:this.brightness,closed:this.closed};}
    restore(settings){
        if(!settings)return;
        this.brightness=settings.brightness??.82;this.closed=Boolean(settings.closed);
    }
}

class MeadowHousing {
    constructor(surface){
        this.surface=surface;this.root=new THREE.Group();this.root.name='Meadow City';surface.root.add(this.root);
        this.sites=[];this.lots=[];this.owned=new Set();this.rentals={};this.guests=[];
        const x=surface.airport.hubs[1].x;
        this.trafficRoutes=[[x-54,x+38,-141,-46,6]];
        this.streets=[
            {vertical:false,center:-46,from:x-85.5,to:x+85.5},
            {vertical:false,center:-141,from:x-67,to:x+53},
            {vertical:true,center:x-54,from:-160,to:-42},
            {vertical:true,center:x+38,from:-176,to:-44},
            {vertical:true,center:x,from:-50,to:-20}
        ];
        const road=(dx,z,w,d)=>surface.box('road',x+dx,.018,z,w,.034,d);
        road(0,-46,171,8.1);road(-54,-101,8.2,118);road(38,-110,8.2,132);road(-7,-141,120,8.1);
        road(0,-34,6.8,31);
        const cottages=[
            {name:'Clover Cottage',price:100,w:7.8,d:8.0,shade:'siding',roof:2,age:'Older cottage'},
            {name:'Fern House',price:450,w:9.0,d:9.0,shade:'clay',roof:0,age:'Refreshed cottage'},
            {name:'Maple Terrace',price:1050,w:10.7,d:9.8,shade:'plaster',roof:1,age:'Recently renovated'},
            {name:'Pine Corner',price:1900,w:11.3,d:11.0,shade:'paleSage',roof:2,upper:true,age:'Older two-story house'},
            {name:'Garden House',price:3250,w:13.0,d:11.5,shade:'blue',roof:0,upper:true,age:'Renovated two-story house'},
            {name:'Lakeside Villa',price:5000,w:16.0,d:13.6,shade:'softWhite',roof:1,upper:true,age:'New villa'}
        ];
        for(const [index,[dx,z]] of [[-28,-67],[-8,-67],[12,-67],[12,-98],[-8,-98],[-28,-89]].entries())
            this.house(x+dx,z,index,cottages[index]);
        this.tower(x-28,-114,'Juniper Condos','condo',5200,6,'stone');
        this.tower(x+16,-125,'Meadow Sky Condos','condo',7500,11,'cream');
        this.whiteglass=new WhiteglassHotel(surface,x+61,-101);
        this.whiteglass.ground(x);
        this.sites.push({id:'hotel-8',kind:'whiteglass',name:this.whiteglass.name});
        road(87,-49,8.5,15);
        road(78,-46,24.5,8.1);
        surface.box('yardWalk',x+75,.046,-63.5,2.15,.09,29);
        surface.box('yardWalk',x+68,.046,-77.35,15.5,.09,2.15);
        this.tower(x-72,-103,'Parkview Hotel','hotel',10,7,'stone');
        const plots=[[-39,-178],[-18,-178],[5,-178],[27,-178],[50,-178],[72,-178]];
        for(const [i,[dx,z]] of plots.entries()){
            const center=x+dx,id='lot-'+(i+1);
            surface.box('walk',center,.041,z+8,13,.083,.42);
            for(const edge of [-1,1]){
                surface.box('stone',center+edge*6.5,.115,z,.29,.22,16.1);
                surface.box('stone',center,.115,z+edge*8.1,13.2,.22,.29);
            }
            surface.sign('PLOT '+(i+1)+' · 50 COINS',center,1.5,z+7.82,0,3.25);
            const flag=new THREE.Mesh(surface.boxGeometry,surface.materials.ivy);
            flag.position.set(center+5.7,1.08,z+7.55);flag.scale.set(.58,.37,.092);this.root.add(flag);
            this.lots.push({id,name:'Meadow plot '+(i+1),x:center,z,point:new THREE.Vector3(center,1.32,z+8.22),price:50,flag});
        }
        for(const [i,[dx,z]] of [[-74,-51],[-46,-95],[-37,-139],[33,-90],[52,-137],[78,-54],[-12,-154],[8,-151]].entries()){
            surface.lamp(x+dx,z);
            if(i%2)surface.box('walk',x+dx,.067,z,5.4,.135,8.3);
        }
        surface.sign('MEADOW CITY',x,2.8,-43,0,7.5);
    }

    house(x,z,index,options){
        const suite=new MeadowCottage(this.surface,x,z,index,options);
        this.sites.push({id:'house-'+(index+1),kind:'house',name:options.name,price:options.price,suite,
            point:suite.point,exit:suite.exit});
    }

    tower(x,z,name,kind,price,floors,material){
        const s=this.surface,hotel=kind==='hotel',width=hotel?14.7:12.8,depth=13.2;
        const height=3.65*floors,roomY=height-3.56;
        const site={id:kind+'-'+this.sites.length,kind,name,price};
        const box=(mat,dx,y,dz,w,h,d,solid=false)=>{
            s.box(mat,x+dx,y,z+dz,w,h,d,solid).glassProperty=site;
        };
        const garage=hotel?4.7:0;
        box('walk',0,.08,7.7,width+.9,.17,3.9);
        if(hotel){
            for(const side of [-1,1]){
                box('stone',side*(width/2-.14),1.5,0,.29,3,depth,true);
                box('cream',side*(width/2-1.28),1.5,depth/2,2.35,3,.22,true);
                box('stripe',side*2.53,.04,2,.12,.038,6.7);
            }
            box('concrete',0,.025,1.7,width,.05,10);
            box('stone',0,1.48,-2.6,width,2.96,.22,true);
            box('cream',0,3.1,depth/2,width,.43,.43);
            s.sign('HOTEL PARKING',x,2.70,z+6.85,0,3.6);
        } else box('cream',0,1.53,0,width,3.06,depth,true);
        box(material,0,(roomY+3.1)/2,0,width,roomY-3.1,depth,true);
        box('roof',0,height,.2,width+.48,.31,depth+.45,true);
        for(let y=4.54;y<roomY-.36;y+=3.65){
            box('cream',0,y+.73,depth/2+.02,width,.19,.25);
            for(const side of [-1,1]){
                for(const dx of [-4.4,-1.47,1.47,4.4])box('glass',dx,y,side*(depth/2+.07),2.56,1.74,.075);
                for(const dz of [-4.16,0,4.16])box('glass',side*(width/2+.04),y,dz,.072,1.74,3.78);
            }
        }
        const front=depth/2;
        s.sign(name.toUpperCase(),x,3.74,z+front+.22,0,Math.min(width-1,9));
        const suite=new CitySuite(s,{name:name+(hotel?' guest suite':' penthouse'),x,z,y:roomY});
        const point=new THREE.Vector3(x+(hotel?garage:0),1.58,z+front+.16);
        this.sites.push(Object.assign(site,{suite,point,exit:point.clone().add(new THREE.Vector3(0,.42,1.52))}));
    }

    connect(n){
        this.n=n;
        for(const site of this.sites)site.suite?.connect(n);
        this.whiteglass.connect(n);
        const center=this.surface.airport.hubs[1].x;
        this.guests=Array.from({length:16},(_,i)=>{
            const [x,z]=[[-46,-53],[-24,-52],[-5,-52],[20,-52],[33,-75],[44,-125],
                [-46,-110],[-48,-146]][i%8];
            const points=[[x,z],[x+5.5,z],[x+5.5,z-3.2],[x,z-3.2]].map(([dx,dz])=>new THREE.Vector3(center+dx,.13,dz));
            const person=n.residents.makePerson(815+i,i%7===0);
            this.root.add(person.root);person.root.position.copy(points[i%4]);
            return {person,points,next:(i+1)%4};
        });
    }
    people(){return this.guests.map(entry=>entry.person);}
    activeSuite(){
        const point=this.n.city.camera.position;
        return this.whiteglass.activeSuite(point)||this.sites.find(site=>site.suite?.inside(point))?.suite||null;
    }
    location(point){
        const hotel=this.whiteglass.location(point);
        if(hotel)return hotel;
        const site=this.sites.find(entry=>entry.suite?.inside(point)||entry.point?.distanceToSquared(point)<74);
        if(site)return site.name;
        return this.lotAt(point)?.name||'Meadow City';
    }
    lotAt(point){return this.lots.find(lot=>Math.abs(lot.x-point.x)<6.5&&Math.abs(lot.z-point.z)<8.2);}
    roadAt(point){
        const match=this.streets.map(road=>{
            const across=road.vertical?point.x:point.z,along=road.vertical?point.z:point.x;
            return {...road,along,difference:across-road.center};
        }).filter(road=>road.along>=road.from&&road.along<=road.to&&Math.abs(road.difference)<3.25)
            .sort((a,b)=>Math.abs(a.difference)-Math.abs(b.difference))[0];
        if(!match)return null;
        const sidewalk=point.clone().setY(.14),axis=match.vertical?'x':'z';
        sidewalk[axis]=match.center+(Math.sign(match.difference)||1)*4.3;
        return {vertical:match.vertical,center:match.center,sidewalk};
    }
    canPlant(point){
        const lot=this.lotAt(point);
        if(!lot||this.owned.has(lot.id))return true;
        this.n.city.notice(lot.name,'Buy this plot from its sign before planting or placing pots here.');
        return false;
    }
    access(site){
        return site.kind==='hotel'?this.rentals[site.id]>=this.n.city.day():this.owned.has(site.id);
    }
    targets(add){
        const point=this.n.city.camera.position;
        this.whiteglass.targets(add,point);
        if(this.whiteglass.activeSuite(point))return;
        const occupied=this.sites.find(site=>site.suite?.inside(point));
        if(occupied){
            occupied.suite.targets(add,'E · Return to the lobby');
            if(occupied.kind==='house'&&this.access(occupied))this.cottageDoor(add,occupied);
            return;
        }
        for(const site of this.sites){
            if(!site.point)continue;
            if(site.kind==='house'&&this.access(site))this.cottageDoor(add,site);
            else add(site.point,'housing',this.access(site)?'E · Enter '+site.name:'E · View '+site.name,3.4,site);
        }
        for(const site of this.lots)add(site.point,'housing',this.owned.has(site.id)?
            site.name+' · Owned':'E · Buy '+site.name+' · 50 coins',3.3,site);
    }
    cottageDoor(add,site){
        const door=site.suite.door;
        add(site.point,'city-door',door.open?'E · Close your front door':'E · Open your front door',2.85,door);
    }

    show(site){
        if(site.kind==='whiteglass'){this.whiteglass.reception();return;}
        const {airport,city}=this.n,panel=airport.panel,market=city.market,hotel=site.kind==='hotel',lot=!site.suite;
        if(lot&&this.owned.has(site.id)){city.notice(site.name,'You own this land. Plant seeds or place pots here.');return;}
        if(!lot&&this.access(site)){
            const options=[['Enter room',hotel?'Take the lift to your suite':'Visit your home',()=>{panel.close(true);site.suite.arrive();}]];
            if(hotel)options.push(['Extend stay · 10 coins','Add another game day',()=>this.purchase(site,true)]);
            panel.show(site.name,hotel?'Reserved through game day '+this.rentals[site.id]+'.':'You own this home.',options);
            return;
        }
        const kind=hotel?'A private suite with a bed, lighting, curtains and TV room service. Parking is beneath the hotel.':
            lot?'An open, flat plot for seeds, pots and outdoor growing.':site.kind==='house'?
                site.suite.age+' · '+(site.suite.upper?'Two stories':'One story')+' · '+Math.round(site.suite.w*site.suite.d)+' m² ground floor.':
                'A private home with a bed, adjustable lighting and room service.';
        const price=market.money(market.price(site.price*100));
        panel.show(site.name,kind,[[hotel?'Rent for today · '+price:'Buy · '+price,hotel?'Access until the next game day':'Permanent ownership',()=>this.purchase(site)]]);
    }
    purchase(site,extend=false){
        const {city,airport}=this.n,market=city.market,hotel=site.kind==='hotel';
        if(!hotel&&this.owned.has(site.id)||hotel&&!extend&&this.access(site))return;
        if(!market.spend(site.price*100)){
            airport.panel.status.textContent='You need '+market.money(site.price*100)+'.';return;
        }
        if(hotel)this.rentals[site.id]=extend?Math.max(city.day(),this.rentals[site.id]||0)+1:city.day();
        else {
            this.owned.add(site.id);
            if(site.kind==='house')site.suite.lock.makeEmpty();
        }
        airport.panel.close(true);
        if(site.suite)site.suite.arrive();
        else city.notice(site.name,'Plot purchased. You can plant and place pots here.');
        window.activeNurseryGame?.persistence?.save();
    }
    suiteAction(suite,action){
        const site=this.sites.find(item=>item.suite===suite);
        if(!site){
            const room=this.whiteglass.rooms.find(entry=>entry.unit===suite);
            if(room)suite.use(action,()=>this.whiteglass.move(room.outside,this.whiteglass.at(0,room.outside.y,-8)),
                ()=>this.whiteglass.roomService(room));
            return;
        }
        suite.use(action,()=>{
            this.n.seated=null;this.n.stopMovement();this.n.city.camera.position.copy(site.exit);
        },()=>this.n.airport.roomShop(false));
    }
    update(dt,now,layer){
        const camera=this.n.city.camera,active=layer==='surface'&&this.n.airport.region(camera.position)==='meadow';
        const night=(this.n.city.atmosphere.state?.daylight??1)<.23;
        for(const [i,guest] of this.guests.entries()){
            const {person,points,next}=guest;
            person.root.visible=active&&(!night||i<2)&&person.root.position.distanceToSquared(camera.position)<75*75;
            if(!person.root.visible)continue;
            if(this.n.city.residents.walk(person,points[next],dt,now))guest.next=(next+1)%points.length;
        }
        this.whiteglass.update(dt,now,active);
        for(const lot of this.lots)lot.flag.visible=this.owned.has(lot.id);
        for(const site of this.sites){
            if(!site.suite)continue;
            const occupied=active&&site.suite.inside(camera.position);
            if(occupied&&site.kind==='hotel'&&!this.access(site)){
                this.suiteAction(site.suite,'exit');
                this.n.city.notice(site.name,'A new game day has started. Renew at the entrance for 10 coins.');
            }
            site.suite.render(occupied);
        }
    }
    snapshot(){
        return {owned:[...this.owned],rentals:{...this.rentals},settings:this.sites.map(site=>site.suite?.settings()||null),whiteglass:this.whiteglass.snapshot()};
    }
    restore(state){
        if(!state)return;
        this.owned=new Set(state.owned||[]);this.rentals={...state.rentals};
        this.sites.forEach((site,i)=>{
            site.suite?.restore(state.settings?.[i]);
            if(site.kind!=='house')return;
            const home=site.suite,owned=this.owned.has(site.id);
            if(owned)home.lock.makeEmpty();
            const point=this.n.city.camera.position;
            if(!state.whiteglass&&point.y>3.2&&point.y<7.05&&Math.abs(point.x-home.x)<4.7&&Math.abs(point.z-home.z)<5.9){
                if(owned)home.arrive();
                else point.copy(home.exit);
            }
        });
        this.whiteglass.restore(state.whiteglass,this.rentals['hotel-8'],state.settings?.[8]);
        delete this.rentals['hotel-8'];
    }
}
