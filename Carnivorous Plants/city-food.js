class CityFood {
    constructor(neighborhood){
        this.n=neighborhood;this.city=neighborhood.city;this.market=this.city.market;
        this.remaining=1;this.balloonColor=null;this.held=null;
        this.hud=document.createElement('div');this.hud.className='city-hunger';
        this.hud.innerHTML='<label for="hunger-meter">Hunger <span>100%</span></label><meter id="hunger-meter" min="0" max="1" low=".25" optimum="1" value="1"></meter>';
        this.heldLabel=document.createElement('small');
        this.heldLabel.className='held-food';this.heldLabel.hidden=true;
        this.hud.append(this.heldLabel);
        neighborhood.display.append(this.hud);
        this.panel=document.createElement('div');this.panel.className='home-shop-modal food-modal';this.panel.hidden=true;
        this.panel.innerHTML='<section class="home-shop-panel" role="dialog" aria-modal="true" aria-labelledby="food-shop-title">'+
            '<button type="button" class="exploration-close" aria-label="Close food shop">×</button>'+
            '<h2 id="food-shop-title"></h2><p class="food-shop-note"></p><div class="home-shop-products"></div>'+
            '<p class="home-shop-status" role="status"></p></section>';
        neighborhood.display.append(this.panel);
        this.panel.querySelector('button').onclick=()=>this.close(true);
        this.panel.addEventListener('click',event=>{if(event.target===this.panel)this.close(true);});
        document.addEventListener('keydown',event=>{
            if(!this.open||event.code!=='Escape')return;
            event.stopImmediatePropagation();event.preventDefault();this.close(false);
        },true);
        this.balloon=new THREE.Group();
        this.city.camera.add(this.balloon);this.balloon.position.set(-.62,-.12,-1.36);
        const color=new THREE.MeshStandardMaterial({color:0xe65969,roughness:.29});
        this.balloonSkin=new THREE.Mesh(new THREE.SphereGeometry(.16,16,13),color);
        this.balloonSkin.position.y=.39;this.balloonSkin.scale.y=1.23;this.balloon.add(this.balloonSkin);
        neighborhood.models.box(this.balloon,neighborhood.models.materials.cream,0,.055,0,.007,.42,.007);
        this.balloon.visible=false;
        this.parkVendors=this.makeVendors();
        this.models=new FoodModels();
    }

    makeVendors(){
        const park=this.n.park;
        const stalls=[
            [16,park.food.z,'Pier Snacks'],[-107,-138,'Blue Ribbon Lemonade'],[104,-138,'Balloon Cart'],
            [-39,-127.7,'Churro Stand',[['Churro','food'],['Iced water','drink']]],
            [58,-126.8,'Lantern Scoops',[['Strawberry ice cream','food'],['Chocolate shake','drink']]]
        ];
        return stalls.map(([x,z,name,choices],i)=>{
            const point=new THREE.Vector3(x,1.36,z+(i?1.12:0));
            const vendor=this.n.residents.makePerson(125+i);
            park.root.add(vendor.root);vendor.root.position.set(x,.11,z-1.15);
            if(i){
                const mat=i===1?'blue':'scarlet';
                park.box(park.root,'cream',x,.54,z,3.35,1.02,1.85);
                park.box(park.root,mat,x,1.10,z,3.51,.14,1.99);
                for(const s of [-1,1]){
                    park.box(park.root,'metal',x+s*1.52,1.83,z-.68,.095,1.44,.095);
                    park.box(park.root,'night',x+s*1.38,.28,z-.88,.38,.48,.16);
                }
                for(let slat=0;slat<8;slat++)park.box(park.root,slat%2?mat:'cream',x-1.55+slat*.44,2.57,z-.14,.449,.142,2.18);
                if(i===2)for(let j=0;j<6;j++){
                    const px=x+Math.sin(j*2.5)*.49,py=2.36+.22*(j%3);
                    park.mesh(park.root,['scarlet','blue','copper','purple'][j%4],park.ball,px,py,z-.68).scale.set(.19,.25,.19);
                }
                this.city.surface.sign(name.toUpperCase(),x,2.83,z+.96,0,3.55);
                if(i>=3)this.city.garden.collider(x,.57,z,3.35,1.14,1.85);
            }
            return {name,point,vendor,choices};
        });
    }

    get open(){return !this.panel.hidden;}
    targets(add){
        const {supermarket,cafe}=this.n.buildings;
        add(supermarket.foodCounter,'food-shop','E · Buy food or a drink',2.8,{name:supermarket.name});
        add(cafe.foodCounter,'food-shop','E · Order at the café',2.8,{name:cafe.name,cafe:true});
        for(const vendor of this.parkVendors)add(vendor.point,'food-shop','E · '+vendor.name,3.15,
            {name:vendor.name,park:true,choices:vendor.choices});
    }

    show(shop){
        this.n.menus.closeOtherPanels();this.n.menus.closeTravel(false);this.n.stopMovement();this.n.controls.unlock();
        const {name,park,cafe,choices:menu}=shop;
        this.panel.querySelector('h2').textContent=name;
        const restoration=park ? .15 : .10;
        this.panel.querySelector('.food-shop-note').textContent='Press E to eat or drink your order for '+Math.round(restoration*100)+'% hunger and 10 health. Use Z to save it for later.';
        this.panel.querySelector('[role=status]').textContent='';
        const items=this.panel.querySelector('.home-shop-products');items.replaceChildren();
        const choices=menu||(cafe?[
            ['Iced coffee','drink'],['Mocha','drink'],['Frappuccino','drink'],['Cappuccino','drink'],
            ['Decaf','drink'],['Milk tea','drink'],['Glazed donut','food'],['Chocolate donut','food'],
            ['Vanilla ice cream','food'],['Cookie','food'],['Iced water','drink']
        ]:park?[['Pretzel','food'],['Lemonade','drink'],['Balloon','balloon']]:
            [['Sandwich','food'],['Apple','food'],['Spring water','drink'],['Orange juice','drink']]);
        for(const [label,type] of choices){
            const button=document.createElement('button'),title=document.createElement('strong'),price=document.createElement('span');
            title.textContent=label;price.textContent=this.market.money(this.market.price(500));button.dataset.food=type;
            button.append(title,price);button.onclick=()=>this.buy(type,restoration,label);items.append(button);
        }
        this.panel.hidden=false;this.panel.querySelector('button').focus();
    }

    buy(type,restoration,label){
        const status=this.panel.querySelector('[role=status]');
        if(type!=='balloon'){
            if(!this.buyToHand({label,type,restoration},500,status))return false;
            this.close(true);
            window.activeNurseryGame?.persistence?.save();
            return true;
        }
        if(!this.market.spend(500)){status.textContent='You need 5 coins.';return false;}
        const colors=[0xe65969,0x99bff7,0xf7d160,0xa186df];
        this.setBalloon(colors[(colors.indexOf(this.balloonColor)+1)%colors.length]);
        status.textContent='Bought a balloon.';
        window.activeNurseryGame?.persistence?.save();return true;
    }

    makeItem({label,type='food',restoration=0,health=10}){
        return {label,type,restoration,health,model:this.models.make(label,type)};
    }

    hold(item){
        this.held=item;
        this.city.camera.add(item.model);
        item.model.position.set(.40,-.38,-.87);item.model.rotation.set(.08,-.25,0);
        this.heldLabel.textContent=item.label+' · E to '+(item.type==='drink'?'drink':'eat')+' · Z to stow';
        this.heldLabel.hidden=false;
    }

    clearHand(){
        this.held=null;
        this.heldLabel.hidden=true;
    }

    buyToHand(order,price,status){
        if(!this.market.storage.handsFree()){
            status.textContent='Free your hands first. Use Z to stow what you’re carrying.';
            return false;
        }
        if(!this.market.spend(price)){
            status.textContent='You need '+this.market.money(this.market.price(price))+'.';
            return false;
        }
        this.hold(this.makeItem(order));
        return true;
    }

    consume(){
        const item=this.held;
        if(!item)return false;
        this.clearHand();
        item.model.parent?.remove(item.model);
        this.remaining=Math.min(1,this.remaining+item.restoration);
        const airport=this.n.airport;
        const firstClass=airport.currentTier()==='first'&&airport.region(this.city.camera.position)==='cabin';
        airport.adjustHealth(item.health,firstClass?150:100);
        this.render();
        this.city.notice(item.label,'Hunger '+Math.round(this.remaining*100)+'%'+
            ' · Health '+Math.round(airport.health)+'%.');
        window.activeNurseryGame?.persistence?.save();
        return true;
    }

    close(relock=false){
        if(!this.open)return;
        this.panel.hidden=true;document.activeElement?.blur();if(relock)this.n.controls.lock();
    }

    setBalloon(color){
        this.balloonColor=color;
        if(color!==null)this.balloonSkin.material.color.setHex(color);
        else this.balloon.visible=false;
    }

    render(){
        const percent=Math.round(this.remaining*100)+'%',text=this.hud.querySelector('span');
        if(text.textContent!==percent)text.textContent=percent;
        this.hud.querySelector('meter').value=this.remaining;
    }

    update(layer,dt,now){
        const previous=this.remaining;
        this.remaining=Math.max(0,this.remaining-dt/(this.city.atmosphere.halfCycleSeconds*6));
        if(previous>0&&this.remaining===0){
            this.remaining=1;
            const penalty=Math.min(10000,this.market.balanceCents);
            if(penalty>0){
                this.market.balanceCents-=penalty;
                this.market.updateWallet();
            }
            this.city.notice('Hunger refilled',penalty>0?'Lost '+this.market.money(penalty)+'.':'Hunger is back to 100%.');
            window.activeNurseryGame?.persistence?.save();
        }
        this.render();this.hud.hidden=!layer;
        this.balloon.visible=this.balloonColor!==null&&layer==='surface'&&!this.n.driving.driving&&!this.n.park.riding;
        this.balloon.rotation.z=Math.sin(now*.0027)*.14;
        if(layer==='surface'&&this.city.camera.position.z<-105){
            for(const {vendor} of this.parkVendors){
                vendor.root.visible=(this.city.atmosphere.state?.daylight??1)>=.23;
                if(vendor.root.visible)this.city.residents.animate(vendor,false,dt,now);
            }
        }
    }

    snapshot(){
        const held=this.held;
        return {remaining:this.remaining,balloon:this.balloonColor,
            held:held?{label:held.label,type:held.type,restoration:held.restoration,health:held.health}:null};
    }
    restore(state){
        if(!state)return;
        const remaining=THREE.MathUtils.clamp(state.remaining??1,0,1);
        this.remaining=remaining===0?1:remaining;
        this.setBalloon(state.balloon??null);
        if(state.held)this.hold(this.makeItem(state.held));
        this.render();
    }
}
