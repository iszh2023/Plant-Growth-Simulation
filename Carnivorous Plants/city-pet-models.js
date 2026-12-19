const CITY_PET_COATS = {
    parakeet: {
        budgieGreen: {name:'Green and yellow',coat:0x8aa83b,head:0xe3ca49,wing:0xe3ca49,flight:0x8aa83b,tail:0xe3ca49,cheek:0x635799},
        skyBlue: {name:'Sky blue',coat:0x52b2db,head:0xf3f0e5,wing:0x96c7df,flight:0x344c69,tail:0x345d87,cheek:0x4e54a2},
        lutino: {name:'Lutino yellow',coat:0xf2cb45,head:0xffe58a,wing:0xf9de64,flight:0xf2aa34,tail:0xe7b63e,cheek:0xf9efc9},
        violet: {name:'Violet',coat:0x8b76bf,head:0xe8dddd,wing:0xb8abd7,flight:0x4d447c,tail:0x554780,cheek:0x6946a0},
        piedTeal: {name:'Teal pied',coat:0x4baf9d,head:0xf9eee0,wing:0xe5e7d9,flight:0x237a86,tail:0x3d6d88,cheek:0x45669d}
    },
    parrot: {
        scarlet: {name:'Scarlet',coat:0xb83a36,head:0xdf5943,wing:0x345b96,flight:0xe1ab40,tail:0x345b96,cheek:0xeedab6,beak:0xd6b66d},
        blueGold: {name:'Blue and gold',coat:0xe8a534,head:0x478c67,wing:0x26579e,flight:0x328ec2,tail:0x236696,cheek:0xefe4ca,beak:0x3d3c43},
        greenWing: {name:'Green-wing red',coat:0x9f3145,head:0xb83641,wing:0x53865f,flight:0x277e8a,tail:0x963044,cheek:0xd8bbad,beak:0xded3ba},
        hyacinth: {name:'Hyacinth blue',coat:0x3e4bb4,head:0x495fc2,wing:0x2f3c91,flight:0x6675d2,tail:0x303478,cheek:0xe7bd42,beak:0x34343d},
        sunburst: {name:'Sunburst',coat:0xf8be43,head:0xf48a38,wing:0x629c50,flight:0x479d8e,tail:0x4d8653,cheek:0xffbf67,beak:0x51444c}
    },
    hamster: {
        golden: {name:'Golden',coat:0xd8a263,mark:0xf2dfb9},
        grayDwarf: {name:'Dorsal-stripe gray',coat:0x969598,mark:0xe6e1d3,pattern:'dorsal',ink:0x534d55},
        creamBand: {name:'Cream banded',coat:0xd1a16b,mark:0xf7edd6,pattern:'belt',ink:0xf7edd6},
        chocolate: {name:'Chocolate',coat:0x694536,mark:0xc49576,feet:0xe3c7ad},
        panda: {name:'Black-and-white banded',coat:0x363137,mark:0xebe9df,pattern:'belt',ink:0xebe9df,blaze:0xebe9df}
    },
    horse: {
        chestnut: {name:'Chestnut',coat:0xa35c38,mark:0x432c24},
        bay: {name:'Dark bay',coat:0x814a31,mark:0x2e2926,feet:0x2e2926,pattern:'saddle',ink:0x66402f},
        black: {name:'Black with a white blaze',coat:0x33303a,mark:0x262329,feet:0xf0e5d2,blaze:0xf0e5d2},
        palomino: {name:'Palomino',coat:0xc18f45,mark:0xe9d4a3,feet:0xe5cb9e,blaze:0xf6e9ce},
        pinto: {name:'Chestnut pinto',coat:0xf4e6d2,mark:0x6b4334,pattern:'patches',ink:0x9e5639,feet:0xece0c8,blaze:0xf8edda}
    },
    snake: {
        goldBanded: {name:'Gold-banded',coat:0xa48445,band:0x7b562d,head:0xb39b63,belly:0xcfb583,sequence:'010'},
        corn: {name:'Red corn snake',coat:0xd58245,band:0x9f3831,head:0xe4a15b,belly:0xf0c290,sequence:'0110'},
        emerald: {name:'Emerald',coat:0x498858,band:0x509667,head:0x529766,belly:0xa3ba68,sequence:'0100',speck:0xded075},
        milk: {name:'Tricolor milk snake',coat:0xbf4941,band:0x352e33,head:0x423337,belly:0xefe0b6,sequence:'00121'},
        lavender: {name:'Lavender',coat:0xa99abd,band:0x776b92,head:0xc6b6ce,belly:0xe3d9dd,sequence:'0021'}
    },
    dog: {
        russet: {name:'Russet',coat:0xb77d4f,mark:0x754c34},
        blackTan: {name:'Black and tan',coat:0x393031,mark:0xc88952,ear:0x453638,brows:0xd9965a},
        golden: {name:'Golden cream',coat:0xe0b66e,mark:0xf4d9a4,ear:0xbc8e53},
        tricolor: {name:'Tricolor hound',coat:0xb77a45,mark:0xf1e3cb,pattern:'saddle',ink:0x3d3232,ear:0x965f3e,blaze:0xf1e3cb},
        dalmatian: {name:'Dalmatian spots',coat:0xf0ebe3,mark:0xded8ce,pattern:'spots',ink:0x3b343d,faceSpot:0x3b343d,ear:0x413842}
    },
    bunny: {
        agouti: {name:'Gray agouti',coat:0xc6b4a0,mark:0xf1e0c9},
        otter: {name:'Black otter',coat:0x373136,mark:0xc29572,tail:0x857266},
        cinnamon: {name:'Cinnamon',coat:0xb8794a,mark:0xefc99f,ear:0x96613f},
        dutch: {name:'Dutch black and white',coat:0x514957,mark:0xf6eee0,pattern:'belt',ink:0xf6eee0,blaze:0xf6eee0,feet:0xf6eee0},
        brokenBlue: {name:'Broken blue',coat:0xeae8e2,mark:0xdfddd8,pattern:'patches',ink:0x7b879c,ear:0x7b879c,faceSpot:0x929db0}
    },
    cat: {
        blueGray: {name:'Blue-gray',coat:0x4e5962,mark:0xd7c5ad},
        orangeTabby: {name:'Orange tabby',coat:0xd29053,mark:0xf5d6ae,pattern:'tabby',ink:0x975f3b,brows:0xa3603d,tail:0xbb7645},
        tuxedo: {name:'Tuxedo',coat:0x36323a,mark:0xece6df,feet:0xf3eee5,blaze:0xece6df},
        calico: {name:'Calico',coat:0xf3e7d5,mark:0xe9ddcd,pattern:'patches',ink:0x47404a,extraInk:0xc07643,faceSpot:0xc07643},
        sealPoint: {name:'Seal point',coat:0xe1c9a9,mark:0x59413c,ear:0x59413c,feet:0x59413c,tail:0x59413c}
    }
};

// Stamps are placed in sphere UV coordinates, so the markings wrap with the fur.
const PET_COAT_MARKS = {
    saddle: [[.50,.10,.62,.33,0],[.04,.23,.21,.25,-.16],[.83,.22,.19,.23,.21]],
    dorsal: [[.50,.023,.6,.063,0]],
    spots: [[.05,.29,.038,.058,.4],[.12,.41,.031,.048,-.8],[.22,.25,.052,.047,0],
        [.35,.35,.047,.079,.5],[.45,.24,.025,.051,0],[.49,.47,.062,.068,-.5],
        [.60,.31,.053,.045,.7],[.72,.21,.026,.056,.4],[.81,.40,.050,.047,-.62],[.95,.43,.026,.064,.16]],
    patches: [[.085,.33,.109,.19,.37],[.34,.40,.095,.147,-.32],[.54,.24,.098,.16,.18],
        [.71,.34,.107,.12,-.47],[.91,.22,.09,.11,.5],[.76,.53,.059,.082,.1]],
    tabby: [[.02,.23,.031,.20,-.28],[.13,.20,.028,.14,-.42],[.34,.20,.031,.16,.37],[.44,.24,.036,.22,.28],
        [.54,.26,.033,.19,-.34],[.65,.20,.029,.14,-.35],[.85,.22,.038,.17,.38],[.95,.20,.029,.17,.27]]
};

class CityPetModels {
    constructor(models) {
        this.models=models;
        this.palette=new Map();
        this.coatMaterials=new Map();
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

    coatId(species,id) {
        const coats=CITY_PET_COATS[species];
        if(coats)return Object.hasOwn(coats,id)?id:Object.keys(coats)[0];
    }

    randomCoat(species) {
        const coats=CITY_PET_COATS[species];
        if(coats){
            const ids=Object.keys(coats);
            return ids[Math.floor(Math.random()*ids.length)];
        }
    }

    coatMaterial(look) {
        if(!look.pattern)return look.coat;
        if(this.coatMaterials.has(look))return this.coatMaterials.get(look);
        const canvas=document.createElement('canvas');
        canvas.width=256;canvas.height=128;
        const ctx=canvas.getContext('2d');
        const hex=color=>'#'+color.toString(16).padStart(6,'0');
        ctx.scale(canvas.width,canvas.height);
        ctx.fillStyle=hex(look.coat);ctx.fillRect(0,0,1,1);
        ctx.fillStyle=hex(look.ink);
        if(look.pattern==='belt'){
            // Follow the sides of the barrel while bending around its dorsal seam.
            for(const seam of [0,.5,1]){
                ctx.beginPath();ctx.moveTo(seam-.12,0);
                ctx.bezierCurveTo(seam-.09,.23,seam-.066,.36,seam-.066,.5);
                ctx.bezierCurveTo(seam-.066,.67,seam-.11,.84,seam-.13,1);
                ctx.lineTo(seam+.12,1);
                ctx.bezierCurveTo(seam+.09,.79,seam+.071,.67,seam+.071,.5);
                ctx.bezierCurveTo(seam+.071,.31,seam+.09,.18,seam+.13,0);
                ctx.fill();
            }
        }else{
            for(const [i,[x,y,width,height,angle]] of PET_COAT_MARKS[look.pattern].entries()){
                ctx.fillStyle=hex(i%2&&look.extraInk!==undefined?look.extraInk:look.ink);
                for(const shift of [-1,0,1]){
                    ctx.beginPath();
                    ctx.ellipse(x+shift,y,width,height,angle,0,Math.PI*2);
                    ctx.fill();
                }
            }
        }
        const material=new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(canvas),roughness:.78});
        this.coatMaterials.set(look,material);
        return material;
    }

    make(species,id) {
        const coatId=this.coatId(species,id),look=CITY_PET_COATS[species]?.[coatId];
        const root=new THREE.Group(),body=this.pivot(root,0,0,0);
        const pet={root,body,legs:[],wings:[],phase:0,coatId};
        if(['parakeet','parrot','chicken'].includes(species))this.bird(pet,species,look);
        else if(species==='snake')this.snake(pet,look);
        else if(species==='turtle')this.turtle(pet);
        else this.mammal(pet,species,look);
        return pet;
    }

    mammal(pet,species,look) {
        const profiles={
            dog:[.27,.42,.52,.56,.23],
            cat:[.20,.26,.43,.43,.17],
            hamster:[.12,.13,.15,.19,.10],
            bunny:[.195,.25,.30,.32,.17],
            capybara:[.36,.36,.63,.56,.265,0x9b714e,0x71503a],
            horse:[.39,.54,.90,1.24,.24],
            squirrel:[.125,.17,.23,.25,.105,0xae6543,0xf0d5b3]
        };
        const [wide,deep,long,height,headSize,base,accent]=profiles[species],{body}=pet;
        const coat=look?.coat??base,mark=look?.mark??accent,feet=look?.feet??mark;
        const horse=species==='horse',dog=species==='dog',cat=species==='cat',bunny=species==='bunny';
        this.oval(body,look?this.coatMaterial(look):coat,0,height,0,wide,deep,long);
        this.oval(body,mark,0,height-.13,long*.12,wide*.77,deep*.79,long*.74);
        const head=this.pivot(body,0,height+(horse?.48:headSize*.70),long*.78+(horse?.18:0));
        pet.head=head;
        if(horse){
            const neck=this.oval(body,coat,0,1.51,.65,.275,.70,.29);neck.rotation.x=.51;
            this.oval(body,mark,0,1.67,.43,.14,.48,.16).rotation.x=.51;
        }
        this.oval(head,coat,0,0,0,headSize,headSize*(horse?1.28:.86),headSize*(horse?1.60:1.04));
        if(look?.blaze)this.oval(head,look.blaze,0,headSize*.39,headSize*(horse?1.42:.91),
            headSize*.22,headSize*.62,headSize*.18).rotation.x=-.31;
        if(look?.faceSpot)this.oval(head,look.faceSpot,headSize*.58,headSize*.15,headSize*.69,
            headSize*.40,headSize*.39,headSize*.22).rotation.y=.50;
        const snout=headSize*(horse?1.35:species==='capybara'?1.08:.82);
        this.oval(head,mark,0,-headSize*.28,snout,headSize*.77,headSize*.57,headSize*.58);
        if(horse||species==='capybara'){
            for(const side of [-1,1])this.oval(head,0x362820,side*headSize*.36,-headSize*.22,snout+headSize*.51,.035,.026,.018);
        } else this.oval(head,cat||bunny?0x854c4a:0x292420,0,-headSize*.085,snout+headSize*.52,headSize*.28,headSize*.17,.022);
        this.eyes(head,headSize*.68,headSize*.22,headSize*.68,headSize*.15);
        for(const side of [-1,1]){
            if(look?.brows)this.oval(head,look.brows,side*headSize*.68,headSize*.46,headSize*.67,
                headSize*.19,headSize*.095,headSize*.12);
            if(dog){
                const ear=this.oval(head,look?.ear??mark,side*headSize*.86,-headSize*.16,-.02,.091,.21,.082);ear.rotation.z=side*.26;
            }else if(cat||horse||species==='squirrel'){
                const height=cat?.206:horse?.24:.13;
                this.shape(head,this.cone,look?.ear??coat,side*headSize*.65,headSize*.76,.005,headSize*.38,height,headSize*.35).rotation.z=-side*.14;
                this.oval(head,0xd39184,side*headSize*.65,headSize*.77,headSize*.22,headSize*.19,height*.29,headSize*.088);
            }else{
                const length=bunny?.27:headSize*.56;
                const ear=this.oval(head,look?.ear??coat,side*headSize*.66,headSize*.73+length*.59,-.025,headSize*.34,length,headSize*.24);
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
                this.oval(hip,horse?feet:coat,0,-reach*.70,.025,wide*.19,reach*.34,wide*.22);
                this.oval(hip,feet,0,-reach+.031,.055,wide*.24,.045,wide*(bunny?.53:.39));
                pet.legs.push({pivot:hip,phase:side*front});
            }
        }
        pet.tail=this.pivot(body,0,height+.05,-long*.81);
        if(cat||dog||horse||species==='squirrel'){
            const length=species==='squirrel'?.42:horse?.63:cat?.37:.32;
            this.oval(pet.tail,look?.tail??(horse?mark:coat),0,horse?-.21:length*.63,-length*.41,
                species==='squirrel'?.14:horse?.067:.047,length*.76,species==='squirrel'?.15:.047).rotation.x=horse?.26:-.48;
            if(species==='squirrel')this.oval(pet.tail,mark,0,length*1.38,-.08,.12,.17,.088).rotation.x=.36;
        }else this.oval(pet.tail,look?.tail??(bunny?0xf1e6d3:coat),0,-.02,-.04,.07,.072,.075);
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

    bird(pet,species,look) {
        const parrot=species==='parrot',chicken=species==='chicken',size=parrot?.30:chicken?.295:.177;
        const {coat:plumage=0xe3d0ae,wing:accent=0xb77944,head:mask=accent,flight=plumage,tail=accent,cheek,
            beak:bill=chicken?0xc9813b:0xd6b66d}=look??{};
        const {body}=pet;
        this.oval(body,plumage,0,size*1.57,0,size*.64,size*.94,size*1.06);
        this.oval(body,tail,0,size*.98,-size*.74,size*.31,size*.21,size*(chicken?.78:1.24)).rotation.x=chicken?-.5:-.13;
        const head=this.pivot(body,0,size*2.31,size*.49);
        this.oval(head,mask,0,0,0,size*.53,size*.56,size*.52);
        if(parrot)for(const side of [-1,1])this.oval(head,cheek,side*size*.37,.006,size*.21,size*.16,size*.24,size*.23);
        if(species==='parakeet')for(const side of [-1,1]){
            this.oval(head,cheek,side*size*.40,-size*.18,size*.25,size*.13,size*.12,size*.18);
            this.oval(head,flight,side*size*.24,-size*.31,size*.34,size*.049,size*.055,size*.045);
        }
        this.eyes(head,size*.36,size*.08,size*.32,size*.11);
        const beak=this.shape(head,this.cone,bill,0,-size*.16,size*.60,size*.23,size*.37,size*.23);
        beak.rotation.x=Math.PI*.63;
        if(chicken)for(let i=0;i<4;i++)this.oval(head,0xaf322b,0,size*(.49+i*.06),size*(.36-i*.17),.045,.095,.049);
        for(const side of [-1,1]){
            const wing=this.pivot(body,side*size*.50,size*1.79,-size*.06);
            this.oval(wing,accent,side*size*.20,-size*.22,-size*.25,size*.31,size*.56,size*.53);
            for(let i=0;i<3;i++)this.oval(wing,flight,side*size*.23,-size*(.27+i*.11),-size*(.32+i*.14),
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

    snake(pet,look) {
        const {body}=pet;
        const palette=[look.coat,look.band,look.belly];
        const segments=Array.from({length:13},(_,i)=>{
            const radius=.094*(1-i/19);
            const segment=this.oval(body,palette[look.sequence[i%look.sequence.length]],0,radius,-i*.093,radius,radius,radius*1.23);
            if(look.speck&&i%2===0){
                this.oval(segment,look.speck,-.56,.71,.17,.18,.17,.24);
                this.oval(segment,look.speck,.43,.84,-.12,.15,.14,.22);
            }
            return segment;
        });
        pet.spine=segments;
        const head=this.pivot(body,0,.116,.084);
        this.oval(head,look.head,0,0,0,.108,.069,.138);
        this.oval(head,look.belly,0,-.031,.065,.096,.036,.094);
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
