class CityTravelPanel {
    constructor(n){
        this.n=n;
        this.node=document.createElement('div');this.node.className='home-shop-modal';this.node.hidden=true;
        this.node.innerHTML='<section class="home-shop-panel" role="dialog" aria-modal="true" aria-labelledby="travel-service-title">'+
            '<button type="button" class="exploration-close" aria-label="Close service menu">×</button>'+
            '<h2 id="travel-service-title"></h2><p class="travel-service-note"></p><div class="home-shop-products"></div>'+
            '<p class="home-shop-status" role="status"></p></section>';
        n.display.append(this.node);
        this.node.querySelector('.exploration-close').onclick=()=>this.close(true);
        this.status=this.node.querySelector('[role=status]');
        document.addEventListener('keydown',event=>{
            if(this.open&&event.code==='Escape'){
                event.preventDefault();event.stopImmediatePropagation();this.close(false);
            }
        },true);
    }
    get open(){return !this.node.hidden;}
    close(relock=false){
        if(!this.open)return;
        this.node.hidden=true;document.activeElement?.blur();
        if(relock)this.n.controls.lock();
    }
    lightControls(room){
        const items=this.show('Room lighting','Drag the slider to set the light level.');
        const label=document.createElement('label'),range=document.createElement('input');
        range.type='range';range.min=0;range.max=100;range.value=Math.round(room.brightness*100);
        label.textContent='Brightness';label.append(range);items.append(label);
        range.oninput=()=>{room.brightness=Number(range.value)/100;room.render(true);};
        range.onchange=()=>window.activeNurseryGame?.persistence?.save();
    }

    show(title,note,actions=[]){
        this.n.menus.closeOtherPanels();this.n.menus.closeTravel(false);this.n.menus.toggleHelp(false);
        this.n.stopMovement();this.n.controls.unlock();
        this.node.querySelector('h2').textContent=title;
        this.node.querySelector('.travel-service-note').textContent=note;
        this.status.textContent='';
        const items=this.node.querySelector('.home-shop-products');
        items.replaceChildren();
        items.classList.remove('whiteglass-floor-picker');
        for(const [label,detail,action] of actions){
            const button=document.createElement('button'),strong=document.createElement('strong'),small=document.createElement('span');
            strong.textContent=label;small.textContent=detail;button.append(strong,small);
            button.type='button';button.onclick=action;items.append(button);
        }
        this.node.hidden=false;this.node.querySelector('.exploration-close').focus();
        return items;
    }
}

class CityBeanbag {
    constructor(surface,center,angle=0,color='blueFabric'){
        this.center=center;
        this.angle=angle;
        this.point=center.clone().add(new THREE.Vector3(0,.76,0));
        const root=new THREE.Group(),geometry=new THREE.SphereGeometry(1,16,11);
        root.position.copy(center);root.rotation.y=angle;surface.root.add(root);
        for(const [y,z,w,h,d] of [[.37,.08,.80,.37,.72],[.70,-.34,.70,.59,.41]]){
            const part=new THREE.Mesh(geometry,surface.materials[color]);
            part.position.set(0,y,z);part.scale.set(w,h,d);part.rotation.x=-.20;root.add(part);
        }
        const collider=surface.garden.collider(center.x,center.y+.35,center.z,1.33,.70,1.27);
        surface.registerImpactObject(root,'Beanbag',[collider],offset=>{
            this.center.add(offset);this.point.add(offset);
        });
    }

    target(add){add(this.point,'beanbag','E · Sit on the beanbag',2.25,this);}

    sit(n){
        if(n.seated||n.driving.driving)return;
        const camera=n.city.camera;
        n.stopMovement();
        n.seated={chair:this,position:camera.position.clone()};
        camera.position.copy(this.center).y+=1.22;
        camera.lookAt(camera.position.clone().add(new THREE.Vector3(Math.sin(this.angle),0,Math.cos(this.angle))));
    }

    static stand(n){
        if(!n.seated)return;
        n.stopMovement();n.city.camera.position.copy(n.seated.position);n.seated=null;
    }
}

class CitySuite {
    constructor(surface,{name,x,z,y=0,garage=false,style='suite',width=9.4,balcony=null,stair=null,glassExempt=false}){
        Object.assign(this,{surface,name,x,z,y,garage,style,width,depth:11.5,balcony,stair,glassExempt,brightness:.82,closed:false,sleeping:false});
        this.root=new THREE.Group();this.root.name=name;surface.root.add(this.root);
        this.root.glassProperty=this;
        this.at=(dx,h,dz)=>new THREE.Vector3(x+dx,y+h,z+dz);
        const wall=(mat,dx,h,dz,w,height,d,solid=true)=>{
            surface.box(mat,x+dx,y+h,z+dz,w,height,d,solid).glassProperty=this;
        };
        const item=(mat,dx,h,dz,w,height,d,geo=surface.boxGeometry)=>{
            const mesh=new THREE.Mesh(geo,surface.materials[mat]);mesh.position.copy(this.at(dx,h,dz));mesh.scale.set(w,height,d);this.root.add(mesh);return mesh;
        };
        this.item=item;
        if(stair){
            for(const [a,b,c,d] of this.floorSections(-width/2,width/2,-this.depth/2,this.depth/2))
                wall('oakFloor',(a+b)/2,-.10,(c+d)/2,b-a,.20,d-c);
        }else wall('walk',0,-.077,0,width,.15,this.depth,false);
        wall('cream',0,3.42,0,width,.2,this.depth,Boolean(balcony));
        const entry=.935,wallSpan=width/2-entry;
        for(const side of [-1,1]){
            wall('cream',side*(width/2-.1),1.75,0,.22,3.5,this.depth);
            wall('stone',side*(entry+wallSpan/2),1.75,5.66,wallSpan,3.5,.2);
        }
        if(balcony)this.buildBalconyDoor(wall,item);
        else {
            wall('cream',0,.45,-5.65,9.3,.90,.2);
            wall('cream',0,2.99,-5.65,9.3,.87,.2);
            for(const side of [-1,1])wall('cream',side*3.66,1.735,-5.65,1.97,1.67,.2);
            const blocker=surface.garden.collider(x,y+1.73,z-5.65,5.35,1.65,.18);
            const windowGeometry=new THREE.BoxGeometry(5.35,1.66,.10);
            const glass=new THREE.Mesh(windowGeometry,new THREE.MeshPhysicalMaterial({
                color:0xb6dcf4,transparent:true,opacity:.14,roughness:.16,depthWrite:false
            }));
            glass.material.userData.breakableGlass=true;glass.impactCollider=blocker;
            glass.position.copy(this.at(0,1.72,-5.64));this.root.add(glass);
        }
        this.curtains=[-1,1].map(side=>{
            const curtain=item('blue',side*2.43,1.76,-5.42,1,2.02,.095);
            return {side,curtain};
        });
        const sphere=new THREE.SphereGeometry(1,16,10);
        for(const side of [-1,1])for(const dz of [-3.8,3.8]){
            item('light',side*3.67,3.24,dz,.35,.09,.44,sphere);
        }
        this.light=new THREE.PointLight(0xffdfae,0,11,1.5);
        this.light.position.copy(this.at(0,3.04,0));this.root.add(this.light);
        this.lights=[this.light];
        const bedWidth=style==='basic'?1.32:style==='upgraded'?1.87:2.35;
        const covering=style==='upgraded'?'oliveFabric':'blue';
        item(covering,-2.25,.42,-2.25,bedWidth,.71,3.32);
        item('cream',-2.25,.82,-2.25,bedWidth-.06,.23,3.24);
        item('cream',-2.25,1.04,-3.41,Math.min(.83,bedWidth-.23),.17,.38,sphere);
        item('trim',-2.25,1.02,-3.96,bedWidth+.1,1.02,.17);
        item(covering,-2.25,.968,-1.68,bedWidth-.07,.11,2.07);
        surface.garden.collider(x-2.25,y+.46,z-2.25,bedWidth,.93,3.32);
        this.beanbags=[];
        if(style==='basic'){
            wall('oak',2.85,.44,-2.6,1.46,.88,.72);
            item('bronze',2.87,1.12,-2.55,.08,.46,.08);
            item('light',2.87,1.36,-2.55,.31,.24,.31,sphere);
        }else{
            item('trim',3.08,.67,1.70,2.44,1.2,.52);
            item('glass',3.08,1.69,1.78,2.40,1.20,.14);
            surface.sign('ON-SCREEN SHOP',x+3.08,y+1.74,z+1.86,0,1.95);
            this.beanbags.push(new CityBeanbag(surface,this.at(2.67,0,-2.05),-.18,covering==='blue'?'blueFabric':covering));
            if(style==='suite'&&!garage)this.beanbags.push(new CityBeanbag(surface,this.at(2.63,0,.36),-.83,'oliveFabric'));
        }
        this.points={bed:this.at(-.94,1.1,-2.31),curtain:this.at(balcony?-2.25:0,1.63,-5.36),
            light:this.at(4.43,1.55,3.23),tv:this.at(3.08,1.58,2.01),
            exit:this.at(0,1.43,5.43),suitcase:this.at(-3.1,.95,3.45),butler:this.at(3.45,1.53,4.18)};
        if(y>0)surface.buildings.interiors.push({x,z,w:width-.1,d:this.depth-.05,floor:y,elevated:true});
    }

    floorSections(x1,x2,z1,z2){
        const {opening}=this.stair;
        const left=Math.max(x1,opening.minX),right=Math.min(x2,opening.maxX);
        const near=Math.max(z1,opening.minZ),far=Math.min(z2,opening.maxZ);
        if(left>=right||near>=far)return [[x1,x2,z1,z2]];
        return [[x1,left,z1,z2],[right,x2,z1,z2],[left,right,z1,near],[left,right,far,z2]]
            .filter(([a,b,c,d])=>a<b&&c<d);
    }

    buildBalconyDoor(wall,item){
        const half=this.width/2,edge=1.36,span=half-edge;
        for(const side of [-1,1]){
            const x=side*(edge+span/2);
            wall('softWhite',x,.36,-5.65,span,.72,.22);
            wall('clearGlass',x,1.79,-5.65,span,2.16,.10);
            wall('softWhite',x,3.15,-5.65,span,.56,.22);
            wall('stainless',side*edge,1.40,-5.62,.075,2.78,.15);
            if(half>5)for(const offset of [4.65,8.1,11.6])
                wall('stainless',side*offset,1.81,-5.60,.07,2.17,.16);
        }
        wall('softWhite',0,3.15,-5.65,edge*2,.56,.22);
        item('bronze',0,.015,-5.65,edge*2,.03,.20);
        const door=new THREE.Group();
        door.position.copy(this.at(0,0,-5.63));this.root.add(door);
        for(const side of [-1,1]){
            const panel=new THREE.Group();door.add(panel);
            const blocker=this.surface.garden.collider(this.x+side*.675,this.y+1.44,this.z-5.65,1.35,2.87,.16);
            const closedBounds=blocker.clone();
            this.balcony.panels.push({side,panel,blocker,closedBounds});
            for(const [mat,x,y,w,h,d] of [['clearGlass',0,1.39,1.30,2.69,.073],['bronze',0,.064,1.35,.07,.105],
                ['bronze',0,2.71,1.35,.07,.105],['bronze',-.65,1.39,.055,2.65,.10],
                ['bronze',.65,1.39,.055,2.65,.10],['stainless',-side*.45,1.22,.045,.26,.14]]){
                const mesh=new THREE.Mesh(this.surface.boxGeometry,this.surface.materials[mat]);
                mesh.position.set(x,y,0);mesh.scale.set(w,h,d);panel.add(mesh);
                if(mat==='clearGlass'){mesh.impactCollider=blocker;this.balcony.panels.at(-1).pane=mesh;}
            }
        }
        this.balcony.point=this.at(0,1.48,-5.64);
        this.syncBalconyDoor();
    }

    syncBalconyDoor(){
        if(!this.balcony)return;
        const {open,panels}=this.balcony;
        for(const {side,panel,blocker,closedBounds,pane} of panels){
            panel.position.x=side*(open?1.99:.675);
            if(open||!pane.visible)blocker.makeEmpty();else blocker.copy(closedBounds);
        }
    }

    connect(n){this.n=n;}
    onBalcony(point){
        const balcony=this.balcony;
        return Boolean(balcony&&(balcony.waterline?.(point)||Math.abs(point.x-this.x)<balcony.width/2&&
            point.z<=this.z-5.65&&point.z>this.z-5.65-balcony.depth&&point.y>this.y-.22&&point.y<this.y+3.5));
    }
    inside(point){
        const interior=Math.abs(point.x-this.x)<this.width/2-.06&&Math.abs(point.z-this.z)<5.70&&
            point.y>(this.stair?.lowerY??this.y)-.2&&point.y<this.y+3.5;
        return interior||this.onBalcony(point);
    }
    arrive(){
        this.n.stopMovement();
        this.n.city.camera.position.copy(this.at(0,2,4.3));
        this.n.city.camera.lookAt(this.at(0,2,-4));
    }
    render(active){
        for(const {side,curtain} of this.curtains){
            curtain.scale.x=this.closed?2.70:.39;
            curtain.position.x=this.x+side*(this.closed?1.34:2.47);
        }
        for(const light of this.lights)light.intensity=active?this.brightness*.95:0;
    }

    targets(add,action){
        const {points,balcony}=this;
        if(this.stair&&this.n.city.camera.position.y<this.y+1.25){
            for(const beanbag of this.beanbags)if(beanbag.center.y<this.y)beanbag.target(add);
            return;
        }
        if(balcony){
            add(balcony.point,'suite',balcony.open?'E · Close balcony doors':'E · Open balcony doors',2.8,{suite:this,action:'balcony'});
            if(this.onBalcony(this.n.city.camera.position))return;
        }
        add(points.bed,'suite',this.sleeping?'E · Get up':'E · Rest on the bed',2.75,{suite:this,action:'bed'});
        if(!balcony?.open)add(points.curtain,'suite',this.closed?'E · Open curtains':'E · Close curtains',2.8,{suite:this,action:'curtain'});
        add(points.light,'suite','E · Adjust room lighting',2.6,{suite:this,action:'light'});
        if(this.style!=='basic')add(points.tv,'suite','E · '+(balcony?.vip?'Use the TV and call the butler':'Order plants and snacks'),2.8,{suite:this,action:'tv'});
        for(const beanbag of this.beanbags)beanbag.target(add);
        add(points.exit,'suite',action,2.6,{suite:this,action:'exit'});
    }

    use(action,exit,shop){
        const {n}=this,camera=n.city.camera;
        if(action==='curtain')this.closed=!this.closed;
        else if(action==='balcony'){
            if(this.balcony.open&&Math.abs(camera.position.x-this.x)<1.55&&Math.abs(camera.position.z-this.balcony.point.z)<.65){
                n.city.notice('Balcony doors','Step clear of the doorway before closing it.');return;
            }
            this.balcony.open=!this.balcony.open;
            if(this.balcony.open)this.closed=false;
            this.syncBalconyDoor();
        }
        else if(action==='bed'){
            n.stopMovement();this.sleeping=!this.sleeping;
            if(this.sleeping){
                camera.position.copy(this.at(-2.05,1.43,-2.75));
                camera.lookAt(this.points.bed);
            } else camera.position.copy(this.at(-.70,2,-2.15));
        } else if(action==='light'){
            n.airport.panel.lightControls(this);
        } else if(action==='tv')shop();
        else if(action==='exit'){this.sleeping=false;exit();}
        window.activeNurseryGame?.persistence?.save();
    }

    settings(){
        const settings={brightness:this.brightness,closed:this.closed};
        if(this.balcony)settings.balconyOpen=this.balcony.open;
        return settings;
    }
    restore(settings){
        if(!settings)return;
        this.brightness=settings.brightness??.82;this.closed=Boolean(settings.closed);
        if(this.balcony){
            this.balcony.open=Boolean(settings.balconyOpen);
            this.syncBalconyDoor();
        }
    }
}
