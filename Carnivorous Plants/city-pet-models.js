class CityPetModels {
    constructor(models) {
        this.models=models;
        this.palette=new Map();
        this.sphere=new THREE.SphereGeometry(1,16,11);
        this.cylinder=new THREE.CylinderGeometry(1,1,1,16);
        this.cone=new THREE.ConeGeometry(1,1,12);
        this.glass=new THREE.MeshStandardMaterial({color:0x84cbd6,transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false,roughness:.26});
        this.water=new THREE.MeshStandardMaterial({color:0x4ca8be,transparent:true,opacity:.42,depthWrite:false,roughness:.19});
    }

    material(color) {
        if(typeof color!=='number')return color;
        if(!this.palette.has(color))this.palette.set(color,new THREE.MeshStandardMaterial({color,roughness:.78}));
        return this.palette.get(color);
    }

    shape(parent,geometry,color,x,y,z,w,h,d) {
        const mesh=new THREE.Mesh(geometry,this.material(color));
        mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);
        return mesh;
    }

    oval(parent,color,x,y,z,w,h,d) {return this.shape(parent,this.sphere,color,x,y,z,w,h,d);}
    box(parent,color,x,y,z,w,h,d) {return this.models.box(parent,this.material(color),x,y,z,w,h,d);}
    tube(parent,color,x,y,z,r,h) {return this.shape(parent,this.cylinder,color,x,y,z,r,h,r);}
    pivot(parent,x,y,z) {
        const group=new THREE.Group();group.position.set(x,y,z);parent.add(group);return group;
    }

    eyes(head,x,y,z,r) {
        for(const side of [-1,1]){
            this.oval(head,0x231e1a,side*x,y,z,r,r*1.2,r*.81);
            this.oval(head,0xf8eace,side*x+.22*r,y+.34*r,z+.66*r,r*.26,r*.27,r*.21);
        }
    }

    make(species) {
        const root=new THREE.Group(),body=this.pivot(root,0,0,0);
        const pet={root,body,legs:[],wings:[],phase:0};
        if(['parakeet','parrot','chicken'].includes(species))this.bird(pet,species);
        else if(species==='snake')this.snake(pet);
        else if(species==='turtle')this.turtle(pet);
        else this.mammal(pet,species);
        return pet;
    }

    mammal(pet,species) {
        const profiles={
            dog:[.27,.42,.52,.56,.23,0xb77d4f,0x754c34],
            cat:[.20,.26,.43,.43,.17,0x4e5962,0xd7c5ad],
            hamster:[.12,.13,.15,.19,.10,0xd8a263,0xf2dfb9],
            bunny:[.195,.25,.30,.32,.17,0xc6b4a0,0xf1e0c9],
            capybara:[.36,.36,.63,.56,.265,0x9b714e,0x71503a],
            horse:[.39,.54,.90,1.24,.24,0xa35c38,0x432c24],
            squirrel:[.125,.17,.23,.25,.105,0xae6543,0xf0d5b3]
        };
        const [wide,deep,long,height,headSize,coat,mark]=profiles[species],{body}=pet;
        const horse=species==='horse',dog=species==='dog',cat=species==='cat',bunny=species==='bunny';
        this.oval(body,coat,0,height,0,wide,deep,long);
        this.oval(body,mark,0,height-.13,long*.12,wide*.77,deep*.79,long*.74);
        const head=this.pivot(body,0,height+(horse?.48:headSize*.70),long*.78+(horse?.18:0));
        pet.head=head;
        if(horse){
            const neck=this.oval(body,coat,0,1.51,.65,.275,.70,.29);neck.rotation.x=.51;
            this.oval(body,mark,0,1.67,.43,.14,.48,.16).rotation.x=.51;
        }
        this.oval(head,coat,0,0,0,headSize,headSize*(horse?1.28:.86),headSize*(horse?1.60:1.04));
        const snout=headSize*(horse?1.35:species==='capybara'?1.08:.82);
        this.oval(head,mark,0,-headSize*.28,snout,headSize*.77,headSize*.57,headSize*.58);
        if(horse||species==='capybara'){
            for(const side of [-1,1])this.oval(head,0x362820,side*headSize*.36,-headSize*.22,snout+headSize*.51,.035,.026,.018);
        } else this.oval(head,cat||bunny?0x854c4a:0x292420,0,-headSize*.085,snout+headSize*.52,headSize*.28,headSize*.17,.022);
        this.eyes(head,headSize*.68,headSize*.22,headSize*.68,headSize*.15);
        for(const side of [-1,1]){
            if(dog){
                const ear=this.oval(head,mark,side*headSize*.86,-headSize*.16,-.02,.091,.21,.082);ear.rotation.z=side*.26;
            }else if(cat||horse||species==='squirrel'){
                const height=cat?.206:horse?.24:.13;
                this.shape(head,this.cone,coat,side*headSize*.65,headSize*.76,.005,headSize*.38,height,headSize*.35).rotation.z=-side*.14;
                this.oval(head,0xd39184,side*headSize*.65,headSize*.77,headSize*.22,headSize*.19,height*.29,headSize*.088);
            }else{
                const length=bunny?.27:headSize*.56;
                const ear=this.oval(head,coat,side*headSize*.66,headSize*.73+length*.59,-.025,headSize*.34,length,headSize*.24);
                ear.rotation.z=-side*.14;
                this.oval(ear,0xd99d91,0,.17,.77,.51,.70,.23);
            }
            if(cat||species==='hamster'||bunny)for(let i=0;i<3;i++){
                this.box(head,0xeadac4,side*(headSize*.70+.032),-headSize*.23+i*.017,snout+.039,headSize*.61,.005,.007)
                    .rotation.z=side*(i-1)*.16;
            }
            for(const front of [-1,1]){
                const hip=this.pivot(body,side*wide*.73,height-deep*.37,front*long*.58);
                const reach=height-deep*.37;
                this.oval(hip,coat,0,-reach*.24,0,wide*.30,reach*.55,wide*.34);
                this.oval(hip,horse?mark:coat,0,-reach*.70,.025,wide*.19,reach*.34,wide*.22);
                this.oval(hip,mark,0,-reach+.031,.055,wide*.24,.045,wide*(bunny?.53:.39));
                pet.legs.push({pivot:hip,phase:side*front});
            }
        }
        pet.tail=this.pivot(body,0,height+.05,-long*.81);
        if(cat||dog||horse||species==='squirrel'){
            const length=species==='squirrel'?.42:horse?.63:cat?.37:.32;
            this.oval(pet.tail,horse?mark:coat,0,horse?-.21:length*.63,-length*.41,
                species==='squirrel'?.14:horse?.067:.047,length*.76,species==='squirrel'?.15:.047).rotation.x=horse?.26:-.48;
            if(species==='squirrel')this.oval(pet.tail,mark,0,length*1.38,-.08,.12,.17,.088).rotation.x=.36;
        }else this.oval(pet.tail,bunny?0xf1e6d3:coat,0,-.02,-.04,.07,.072,.075);
        if(dog||cat)this.tube(head,dog?0x9d342c:0x3e7b6d,0,-headSize*.66,-headSize*.51,headSize*.76,.049).rotation.x=Math.PI/2;
        if(horse){
            this.oval(body,0x4c725f,0,1.66,-.05,.46,.12,.57);
            this.oval(body,0x6e4431,0,1.77,-.11,.40,.111,.39);
            this.oval(body,0x8a5a42,0,1.86,-.4,.31,.133,.086);
            this.oval(head,mark,0,headSize*.9,headSize*.28,.102,.087,.14);
            for(const side of [-1,1]){
                this.box(body,0x493527,side*.397,1.48,-.08,.043,.44,.066);
                this.oval(body,0xbb9b60,side*.42,1.25,-.08,.079,.082,.095);
            }
        }
    }

    bird(pet,species) {
        const parrot=species==='parrot',chicken=species==='chicken',size=parrot?.30:chicken?.295:.177;
        const plumage=parrot?0xb83a36:chicken?0xe3d0ae:0x8aa83b,accent=parrot?0x345b96:chicken?0xb77944:0xe3ca49,{body}=pet;
        this.oval(body,plumage,0,size*1.57,0,size*.64,size*.94,size*1.06);
        this.oval(body,accent,0,size*.98,-size*.74,size*.31,size*.21,size*(chicken?.78:1.24)).rotation.x=chicken?-.5:-.13;
        const head=this.pivot(body,0,size*2.31,size*.49);
        this.oval(head,parrot?0xdf5943:accent,0,0,0,size*.53,size*.56,size*.52);
        if(parrot)for(const side of [-1,1])this.oval(head,0xeedab6,side*size*.37,.006,size*.21,size*.16,size*.24,size*.23);
        this.eyes(head,size*.36,size*.08,size*.32,size*.11);
        const beak=this.shape(head,this.cone,chicken?0xc9813b:0xd6b66d,0,-size*.16,size*.60,size*.23,size*.37,size*.23);
        beak.rotation.x=Math.PI*.63;
        if(chicken)for(let i=0;i<4;i++)this.oval(head,0xaf322b,0,size*(.49+i*.06),size*(.36-i*.17),.045,.095,.049);
        for(const side of [-1,1]){
            const wing=this.pivot(body,side*size*.50,size*1.79,-size*.06);
            this.oval(wing,accent,side*size*.20,-size*.22,-size*.25,size*.31,size*.56,size*.53);
            for(let i=0;i<3;i++)this.oval(wing,parrot?0xe1ab40:plumage,side*size*.23,-size*(.27+i*.11),-size*(.32+i*.14),
                size*.27,size*.19,size*.55).rotation.x=-.32;
            pet.wings.push({pivot:wing,side});
            const foot=this.pivot(body,side*size*.25,size*.83,0);
            this.tube(foot,0xad784b,0,-size*.35,0,.021,size*.73);
            for(let i=-1;i<=1;i++)this.oval(foot,0xba8652,i*.022,-size*.73,.038,.013,.017,.067);
            pet.legs.push({pivot:foot,phase:side});
        }
    }

    turtle(pet) {
        const {body}=pet;
        this.oval(body,0x726342,0,.22,0,.33,.207,.42);
        this.oval(body,0x51613d,0,.12,0,.307,.10,.44);
        for(let i=0;i<7;i++){
            const angle=i/7*Math.PI*2;
            this.oval(body,i%2?0x938055:0x87734b,Math.cos(angle)*.184,.354,Math.sin(angle)*.23,.09,.039,.112);
        }
        const head=this.pivot(body,0,.167,.44);
        this.oval(head,0x638451,0,0,.069,.105,.088,.142);
        this.eyes(head,.074,.024,.147,.020);
        for(const side of [-1,1])for(const end of [-1,1]){
            const joint=this.pivot(body,side*.235,.116,end*.251);
            this.oval(joint,0x65814f,side*.075,-.028,.027,.15,.055,.078).rotation.y=side*end*.33;
            pet.legs.push({pivot:joint,phase:side*end});
        }
    }

    snake(pet) {
        const {body}=pet;
        const segments=Array.from({length:13},(_,i)=>{
            const radius=.094*(1-i/19);
            return this.oval(body,i%3===1?0x7b562d:0xa48445,0,radius,-i*.093,radius,radius,radius*1.23);
        });
        pet.spine=segments;
        const head=this.pivot(body,0,.116,.084);
        this.oval(head,0xb39b63,0,0,0,.108,.069,.138);
        this.eyes(head,.074,.028,.068,.018);
        pet.head=head;
    }

    animate(pet,dt,moving,{flying=false,swimming=false,working=false}={}) {
        const step=pet.phase+=dt*(moving?9.4:2.2);
        for(const {pivot,phase} of pet.legs)pivot.rotation.x=moving?Math.sin(step+phase*Math.PI*.5)*(swimming?.91:.58):0;
        for(const {pivot,side} of pet.wings)pivot.rotation.z=side*(flying?.20+Math.sin(step*1.9)*1.13:.04);
        if(pet.tail)pet.tail.rotation.y=Math.sin(step)*.31;
        if(pet.spine)for(const [i,segment] of pet.spine.entries())
            segment.position.x=Math.sin(step*.65-i*.58)*(moving?.12:.069)*i/12;
        if(pet.head)pet.head.rotation.x=working?.29+Math.sin(step*1.4)*.09:Math.sin(step*.25)*.077;
        pet.body.position.y=swimming?.026*Math.sin(step):moving&&!flying?.023*Math.cos(step*2):.008*Math.sin(step);
    }

    bowl(parent,x,y,z,color=0xdfb16c) {
        const dish=this.pivot(parent,x,y,z);
        this.tube(dish,color,0,.057,0,.18,.114);
        this.tube(dish,0x655345,0,.119,0,.129,.021);
        const meal=this.oval(dish,0xba833f,0,.135,0,.115,.027,.115);meal.visible=false;
        return {root:dish,meal};
    }

    kit(species,spec) {
        const root=new THREE.Group(),{w,d}=spec;
        let petY=0,bowl=this.bowl(root,w*.31,0,d*.31,spec.color);
        const waterBowl=this.bowl(root,w*.31,0,-d*.30,0x91b8ba);
        waterBowl.meal.material=this.material(0x72bacb);waterBowl.meal.visible=true;
        if(['dog','cat'].includes(species)){
            this.oval(root,spec.color,0,.072,0,w*.48,.092,d*.46);
            this.oval(root,0xefe4c8,0,.113,0,w*.39,.087,d*.36);
            if(species==='cat'){
                this.tube(root,0xa68753,-w*.43,.22,-d*.34,.059,.41);
                for(let y=.06;y<.43;y+=.031)this.tube(root,0xb69b62,-w*.43,y,-d*.34,.062,.016);
            }
            return {root,bowl,petY};
        }
        if(species==='parrot'){
            this.box(root,0x614a36,0,.043,0,w,.086,d);
            this.tube(root,0x8a674b,0,.73,0,.066,1.35);
            this.tube(root,0xbb9665,0,1.39,0,.061,1.06).rotation.z=Math.PI/2;
            bowl.root.position.set(w*.38,1.25,0);
            waterBowl.root.position.set(-w*.38,1.25,0);
            return {root,bowl,petY:1.45};
        }
        if(['hamster','snake','turtle','parakeet','squirrel'].includes(species)){
            petY=.67;
            this.box(root,0x5e5144,0,.31,0,w*.92,.62,d*.89);
            this.box(root,spec.color,0,.635,0,w,.073,d);
            this.box(root,0xc4a374,0,.676,0,w*.94,.029,d*.95);
            bowl.root.position.y=waterBowl.root.position.y=.70;
            if(['hamster','snake','turtle'].includes(species)){
                const wall=species==='snake'?.92:.67,rim=.685+wall;
                for(const side of [-1,1]){
                    this.box(root,this.glass,side*w*.498,.68+wall/2,0,.025,wall,d);
                    this.box(root,this.glass,0,.68+wall/2,side*d*.498,w,wall,.024);
                    this.box(root,0x414f50,side*w*.498,rim,0,.035,.041,d);
                    this.box(root,0x414f50,0,rim,side*d*.498,w,.041,.035);
                }
            } else {
                const ceiling=species==='parakeet'?1.66:1.82;
                for(const side of [-1,1]){
                    for(let i=0;i<=9;i++)this.tube(root,0x424c51,w*(i/9-.5),(.68+ceiling)/2,side*d/2,.014,ceiling-.68);
                    for(let i=1;i<8;i++)this.tube(root,0x424c51,side*w/2,(.68+ceiling)/2,d*(i/8-.5),.014,ceiling-.68);
                }
                this.box(root,spec.color,0,ceiling,0,w+.05,.06,d+.05);
                this.tube(root,0xad8151,0,1.23,0,.044,w*.95).rotation.z=Math.PI/2;
                bowl.root.position.set(w*.34,species==='parakeet'?1.16:.73,d*.23);
                if(species==='parakeet')waterBowl.root.position.y=1.16;
                petY=species==='squirrel'?.71:1.29;
            }
            if(species==='hamster'){
                const wheel=new THREE.Mesh(new THREE.TorusGeometry(.27,.029,7,24),this.material(0xa36153));
                wheel.position.set(-w*.30,.99,-d*.20);root.add(wheel);
                this.box(root,0x826249,-w*.30,.80,-d*.30,.40,.047,.14);
                this.oval(root,0xb8795d,w*.28,.78,-d*.24,.20,.16,.17);
                this.oval(root,0x493526,w*.28,.735,-d*.111,.10,.082,.014);
                return {root,bowl,petY,wheel};
            }
            if(species==='turtle'){
                this.box(root,this.water,-w*.234,.82,0,w*.50,.25,d*.94);
                this.oval(root,0xa49b79,w*.24,.765,-d*.16,w*.22,.19,d*.42);
                this.oval(root,0x8f896e,w*.14,.756,d*.08,w*.16,.089,d*.33);
                this.tube(root,0x4c504e,w*.39,1.36,-d*.38,.026,1.25);
                this.oval(root,0xe2b452,w*.39,1.91,-d*.24,.14,.073,.14);
                bowl.root.position.set(w*.34,.90,d*.29);
            }
            if(species==='snake'||species==='squirrel'){
                this.tube(root,0x78614b,-w*.21,1.02,.01,.055,.77).rotation.z=.62;
                this.tube(root,0x906c4b,w*.14,.92,-d*.16,.044,.79).rotation.z=-.97;
                for(const side of [-1,1])for(let i=0;i<4;i++){
                    this.oval(root,0x688449,side*w*.37+i*.071,.82+i*.049,-d*.32,.083,.13,.045).rotation.z=.68-i*.33;
                }
                const nestY=species==='squirrel'?1.31:.72;
                this.box(root,0x8a6d49,-w*.23,nestY+.16,-d*.33,.46,.32,.38);
                this.oval(root,0x493a29,-w*.23,nestY+.16,-d*.33+.197,.119,.106,.017);
                this.box(root,0xa78459,-w*.23,nestY+.345,-d*.33,.53,.066,.44);
            }
            return {root,bowl,petY};
        }
        if(species==='hamataSmall'||species==='hamataLarge'){
            this.box(root,0x544b3c,0,.075,0,w,.15,d);
            this.box(root,0xa98a61,0,.162,0,w-.12,.032,d-.12);
            this.tube(root,0x84614a,-w*.38,.27,-d*.34,.12,.34);
            return {root,bowl,petY:.18};
        }
        this.pen(root,w,d);
        if(species==='capybara'){
            this.box(root,0x8c9d89,-w*.20,.08,-d*.05,w*.51,.15,d*.72);
            this.box(root,this.water,-w*.20,.18,-d*.05,w*.46,.085,d*.66);
            this.oval(root,0xc4ac70,w*.27,.094,-d*.26,.26,.095,.28);
        }else{
            const horse=species==='horse',h=horse?2.48:species==='chicken'?1.11:.63;
            this.box(root,0x9a7354,0,h*.5,-d*.38,w*.66,h,.102);
            for(const side of [-1,1]){
                this.box(root,0xa87d59,side*w*.33,h*.5,-d*.25,.10,h,d*.30);
                this.box(root,0x855945,side*w*.17,h+.02,-d*.25,w*.38,.11,d*.36).rotation.z=-side*.28;
            }
            this.box(root,0xd6b272,0,.057,-d*.24,w*.60,.11,d*.26);
            if(species==='chicken')this.box(root,0x8f6b4b,0,.18,-d*.03,.47,.074,.66).rotation.x=.35;
            if(horse){
                this.box(root,0x6e5138,w*.29,.35,d*.20,.49,.61,1.05);
                this.box(root,this.water,w*.29,.666,d*.20,.38,.025,.88);
            }
        }
        return {root,bowl,petY};
    }

    pen(root,w,d) {
        const color=0xa28760;
        for(const x of [-w/2,0,w/2])for(const z of [-d/2,d/2])this.box(root,0x6c5849,x,.36,z,.085,.72,.085);
        for(const y of [.27,.52]){
            this.box(root,color,0,y,-d/2,w,.059,.061);
            for(const side of [-1,1]){
                this.box(root,color,side*w/2,y,0,.061,.059,d);
                this.box(root,color,side*w*.38,y,d/2,w*.24,.059,.061);
            }
        }
    }
}
