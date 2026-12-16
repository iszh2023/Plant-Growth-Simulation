class FoodModels {
    constructor(){
        this.materials=new Map();
        this.sphere=new THREE.SphereGeometry(1,14,10);
        this.cube=new THREE.BoxGeometry(1,1,1);
        this.disc=new THREE.CylinderGeometry(1,1,1,24);
        this.cup=new THREE.CylinderGeometry(1,.77,1,22);
        this.openCup=new THREE.LatheGeometry([[0,-.5],[.770,-.5],[1,.49],[.965,.5],[.748,-.44],[0,-.44]]
            .map(([x,y])=>new THREE.Vector2(x,y)),28);
        this.cone=new THREE.ConeGeometry(.061,.168,20);
        this.ring=new THREE.TorusGeometry(.107,.048,11,28);
        this.glaze=new THREE.TorusGeometry(.107,.042,11,28);
        const triangle=new THREE.Shape();
        triangle.moveTo(-.15,-.115);triangle.lineTo(.15,-.115);triangle.lineTo(-.15,.115);triangle.closePath();
        this.sandwich=new THREE.ExtrudeGeometry(triangle,{depth:1,bevelEnabled:false});
        const pretzel=[[-.155,.028],[-.09,.13],[.033,.12],[.088,.02],[.056,-.068],[-.004,-.034],[-.081,.073],
            [-.043,.142],[.095,.15],[.159,.065],[.137,-.046],[.044,-.102],[-.07,-.1],[-.155,.028]].map(([x,z])=>new THREE.Vector3(x,.047,z));
        this.pretzel=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pretzel),66,.026,9);
    }

    material(color,opacity=1){
        const key=color+':'+opacity;
        if(!this.materials.has(key))
            this.materials.set(key,new THREE.MeshStandardMaterial({color,roughness:opacity===1?.61:.26,
                transparent:opacity<1,opacity,depthWrite:opacity===1}));
        return this.materials.get(key);
    }

    part(root,geo,color,x,y,z,w,h,d,opacity=1){
        const mesh=new THREE.Mesh(geo,this.material(color,opacity));
        mesh.position.set(x,y,z);mesh.scale.set(w,h,d);root.add(mesh);return mesh;
    }

    make(label,type){
        const root=new THREE.Group(),name=label.toLowerCase();
        root.name=label;
        if(type==='drink')this.drink(root,name);
        else if(name.includes('donut'))this.donut(root,name.includes('chocolate'));
        else if(name.includes('ice cream'))this.iceCream(root,name.includes('strawberry'));
        else if(name==='sandwich')this.sandwichModel(root);
        else if(name==='apple'){
            this.part(root,this.sphere,0xb63733,0,.115,0,.112,.107,.110);
            this.part(root,this.sphere,0xdb6e4a,.04,.124,.013,.077,.093,.083);
            this.part(root,this.cube,0x513323,0,.223,0,.018,.061,.018).rotation.z=-.22;
            this.part(root,this.sphere,0x6a963e,.046,.245,0,.058,.017,.026).rotation.z=.25;
        }else if(name.includes('pretzel')){
            this.part(root,this.pretzel,0xaf662e,0,0,0,1,1,1);
            for(let i=0;i<=16;i++){
                const a=i/16*Math.PI*1.85+.30;
                this.part(root,this.cube,0xf8e9d4,Math.cos(a)*.139,.073,Math.sin(a)*.111+.019,.012,.008,.012).rotation.y=i;
            }
        }else if(name==='churro'){
            for(let i=0;i<9;i++){
                const a=i/9*Math.PI*2;
                this.part(root,this.disc,i%2?0xc88143:0xe2a965,Math.cos(a)*.027,.16,Math.sin(a)*.027,.013,.31,.013);
            }
            this.part(root,this.disc,0xb87234,0,.16,0,.031,.31,.031);
            for(let i=0;i<20;i++)this.part(root,this.cube,0xf8dfa9,Math.cos(i*1.91)*.036,.035+i*.013,Math.sin(i*1.91)*.036,.008,.009,.009);
        }else if(name==='cookie'){
            this.part(root,this.disc,0xb5753d,0,.025,0,.133,.051,.122);
            this.part(root,this.sphere,0xd6a15d,0,.044,0,.130,.026,.119);
            for(let i=0;i<11;i++){
                const r=.026+.027*(i%4),a=i*2.39;
                this.part(root,this.sphere,0x643820,Math.cos(a)*r,.067-(i%4)*.004,Math.sin(a)*r,.019,.009,.015);
            }
        }else this.meal(root,name);
        return root;
    }

    drink(root,name){
        const p=this.part.bind(this,root),g=this.cup;
        const coffee=name.includes('coffee'),iced=name.includes('iced')||name==='spring water'||name==='lemonade'||name==='orange juice';
        const ceramic=['cappuccino','decaf','mocha'].includes(name);
        const clear=iced||name==='milk tea'||name==='frappuccino';
        const colors={'iced coffee':0xb27b4f,'mocha':0x583827,'frappuccino':0xa97c65,'cappuccino':0xcf9f71,
            'decaf':0x472e23,'milk tea':0xdbac83,'iced water':0x91cce3,'spring water':0xb4e9f2,
            'lemonade':0xf2d26c,'orange juice':0xf39736,'chocolate shake':0x95705b};
        const liquid=colors[name]??0xdfbc87;
        const radius=ceramic?.105:name==='spring water'?.062:.08;
        const height=ceramic?.114:name==='spring water'?.238:.222;
        const base=ceramic?.023:0;
        if(ceramic){
            const porcelain=name==='decaf'?0x647d8d:name==='mocha'?0x933e3c:0xf5e8d2;
            p(this.disc,porcelain,0,.010,0,.145,.02,.145);
            p(this.glaze,porcelain,radius,.076,0,name==='decaf'?.38:.45,.45,.45);
            p(this.openCup,porcelain,0,base+height/2,0,radius,height,radius);
        }else{
            p(this.openCup,clear?0xc9e4ef:0xf7e7d4,0,height/2,0,radius,height,radius,clear?.33:1);
            if(!clear)p(g,name==='frappuccino'?0x7f6747:0x704c42,0,.093,0,radius*.953,.081,radius*.953);
        }
        p(g,liquid,0,base+height*.54,0,radius*.91,height*.82,radius*.91,clear?.74:1);
        if(name==='cappuccino'||name==='mocha'){
            p(this.disc,name==='mocha'?0xdab49d:0xf4dfbe,0,base+height*.96,0,radius*.85,.010,radius*.85);
            for(let i=0;i<7;i++){
                const a=i*2.399,r=.018+(i%3)*.015;
                p(this.sphere,name==='mocha'?0x67331d:0xeab78a,Math.cos(a)*r,base+height*.96+.008,Math.sin(a)*r,.014,.005,.011);
            }
        }
        if(name==='spring water'){
            p(g,0xc1e7f4,0,height+.017,0,.034,.044,.034,.63);
            p(this.disc,0x397fa9,0,height+.045,0,.039,.023,.039);
            p(g,0x8ed3c5,0,height*.46,0,radius*1.02,.047,radius*1.02,.81);
        }else if(iced){
            if(name!=='orange juice')for(let i=0;i<4;i++){
                const a=i*1.78;
                p(this.cube,coffee?0xdce9e2:0xe1f8fb,Math.cos(a)*radius*.47,height*.78+(i%2)*.027,
                    Math.sin(a)*radius*.48,.043,.037,.038,.69).rotation.set(.31,i*.87,.19*i);
            }
            if(name==='lemonade'||name==='orange juice'){
                p(this.disc,name==='lemonade'?0xffe888:0xffae53,radius*.86,height+.012,0,.043,.013,.043).rotation.z=1.24;
            }
            p(this.disc,name==='iced water'?0x69acbd:0xefe1c9,-.023,height+.042,-.018,.008,.163,.008).rotation.z=.13;
        }else if(name==='milk tea'){
            for(let i=0;i<9;i++){
                const a=i*2.4;
                p(this.sphere,0x3d2632,Math.sin(a)*.047,.028+(i%2)*.018,Math.cos(a)*.047,.015,.015,.015);
            }
            p(this.disc,0x765864,.02,.25,0,.011,.19,.011).rotation.z=-.12;
        }else if(!ceramic){
            for(let i=0;i<4;i++)p(this.sphere,name==='chocolate shake'?0xc89e81:0xffecd5,
                -.014+i*.008,height+.01+i*.018,0,.063-i*.01,.03,.057-i*.01);
            p(this.disc,0xa94343,.042,.267,0,.007,.16,.007).rotation.z=-.34;
            if(name==='chocolate shake')p(this.sphere,0xa32e4c,.011,height+.09,0,.023,.021,.022);
        }
    }

    donut(root,chocolate){
        const base=this.part(root,this.ring,0xce9253,0,.046,0,1,1,.93);base.rotation.x=Math.PI/2;
        const topping=this.part(root,this.glaze,chocolate?0x603326:0xf1c78e,0,.064,0,1,1,.93);topping.rotation.x=Math.PI/2;
        for(let i=0;i<(chocolate?17:10);i++){
            const angle=i*2.39,r=.090+(i%3)*.013;
            const sprinkle=this.part(root,this.cube,chocolate?[0xf3a456,0xc65a7f,0xf4e0ae][i%3]:0xf5d8aa,
                Math.cos(angle)*r,.101,Math.sin(angle)*r*.94,.019,.007,.007);
            sprinkle.rotation.y=i*.87;
        }
    }

    iceCream(root,strawberry){
        this.part(root,this.cone,0xc99351,0,.098,0,1,1,1).rotation.x=Math.PI;
        const color=strawberry?0xe88ea5:0xffe9b7;
        this.part(root,this.sphere,color,0,.218,0,.087,.091,.083);
        for(let i=0;i<7;i++){
            const a=i*2.39;
            this.part(root,this.sphere,color,Math.cos(a)*.061,.183,Math.sin(a)*.056,.029,.021,.029);
        }
        if(strawberry)for(let i=0;i<9;i++){
            const a=i*2.39;
            this.part(root,this.sphere,0xba526f,Math.cos(a)*.076,.21+i%3*.022,Math.sin(a)*.069,.009,.010,.009);
        }
    }

    sandwichModel(root){
        for(const [color,y,height] of [[0xc18c52,.01,.037],[0xf1ddaa,.015,.039],[0x709449,.057,.018],
            [0xc75142,.077,.014],[0xf5c15d,.096,.012],[0xecd6a2,.115,.037],[0xc89155,.145,.013]]){
            const layer=this.part(root,this.sandwich,color,0,y,0,1,1,height);
            layer.rotation.x=-Math.PI/2;
        }
    }

    meal(root,name){
        const p=this.part.bind(this,root);
        const plate=name.includes('bento')?this.cube:this.disc;
        p(plate,0xf1e4ce,0,.030,0,plate===this.cube?.34:.184,.041,plate===this.cube?.254:.173);
        if(name.includes('fondant')){
            p(this.disc,0x543328,-.052,.100,0,.080,.133,.080);
            p(this.sphere,0x351f1b,-.052,.167,0,.072,.025,.068);
            p(this.sphere,0xffebbe,.086,.085,.03,.059,.054,.053);
            return;
        }
        if(name.includes('lobster')){
            p(this.sphere,0xc6492e,-.02,.095,-.02,.076,.055,.107);
            for(const side of [-1,1])p(this.sphere,0xe66b41,side*.094,.097,.015,.045,.033,.065).rotation.y=side*.4;
            p(this.sphere,0xdac093,.089,.083,-.071,.066,.032,.039);
            return;
        }
        const rice=name.includes('paella')?0xe5ab38:name.includes('risotto')?0xd9bc94:0xf1dfb5;
        for(let i=0;i<33;i++){
            const a=i*2.39,r=.118*Math.sqrt(i/33);
            p(this.sphere,rice,Math.cos(a)*r,.072+Math.sin(i*4)*.009,Math.sin(a)*r*.78,.024,.016,.015);
        }
        if(name.includes('salmon')){
            const fillet=p(this.sphere,0xdb815b,-.03,.105,0,.094,.029,.048);
            fillet.rotation.y=.31;
            for(let i=0;i<5;i++)p(this.cube,0xf5b184,-.088+i*.023,.128,.025-i*.007,.008,.007,.064).rotation.y=.49;
        }else if(name.includes('risotto')){
            for(let i=0;i<5;i++)p(this.sphere,0x8f6b51,Math.cos(i*2.39)*.081,.105,Math.sin(i*2.39)*.080,.025,.015,.019);
        }else if(name.includes('paella')){
            for(let i=0;i<5;i++){
                const piece=p(this.glaze,0xe38255,Math.cos(i*2.39)*.08,.103,Math.sin(i*2.39)*.083,.29,.29,.29);
                piece.rotation.x=Math.PI/2;
            }
        }else{
            p(this.sphere,0xa5693b,-.035,.097,0,.087,.033,.051);
            p(this.sphere,0xcf9455,.084,.082,.058,.050,.024,.045);
        }
        for(let i=0;i<5;i++)p(this.sphere,i%2?0x67934a:0xa4a952,.114+Math.sin(i*2.39)*.026,.085,-.035+i*.014,.022,.014,.017);
    }
}
