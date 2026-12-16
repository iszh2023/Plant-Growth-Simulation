// Reference-led geometry (not billboard plants):
// NParks Miranda: https://www.nparks.gov.sg/florafaunaweb/flora/7/3/7316
// St Gaya: https://www.californiacarnivores.com/products/nepenthes-x-st-gaya-potted
// Purpurea: https://plants.ces.ncsu.edu/plants/sarracenia-purpurea/
// Butterwort: https://www.rhs.org.uk/plants/160410/pinguicula/details
class BotanicalModels {
    constructor(garden) {
        this.g=garden;
        const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:0.5,side:THREE.DoubleSide,...extra});
        this.leafTexture=this.foliageTexture();
        this.leaf=mat(0x5c8544,{map:this.leafTexture,roughness:0.43});
        this.youngLeaf=mat(0x89a95a,{map:this.leafTexture});
        this.vein=mat(0x93a76b);this.inside=mat(0x7c984c,{roughness:0.37});
        this.vineMaterial=mat(0xffffff,{vertexColors:true,roughness:.74});
        this.butter= new THREE.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,
            roughness:0.31,clearcoat:0.55,clearcoatRoughness:0.16,side:THREE.DoubleSide});
        this.dew= new THREE.MeshPhysicalMaterial({color:0xc5d6b5,roughness:0.10,
            clearcoat:1,metalness:0.08});
        this.styles={};
        for(const species of ['gaya','miranda','nepenthes','purpurea']) {
            this.styles[species]={body:mat(0xffffff,{map:this.skinTexture(species),roughness:0.44}),
                rim:mat(0xffffff,{map:this.rimTexture(species),roughness:0.27}),
                interior:mat(species==='purpurea'?0x8b7651:0x91ae51,{roughness:0.46})};
        }
        this.styles.purpurea.youngBody=mat(0xffffff,{map:this.skinTexture('purpurea-young'),roughness:.46});
        this.petal=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:0.68,side:THREE.DoubleSide});
        this.sepal=mat(0xffffff,{vertexColors:true});this.style=mat(0x89934f);this.purple=mat(0x9b5dc0);
    }

    random(seed) { return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}; }

    foliageTexture() {
        const c=document.createElement('canvas');c.width=256;c.height=512;
        const x=c.getContext('2d'),r=this.random(781);
        x.fillStyle='#d7dfb8';x.fillRect(0,0,256,512);
        for(let i=0;i<7000;i++){x.fillStyle=`rgba(${r()<.5?'64,91,38':'247,242,207'},.055)`;x.fillRect(r()*256,r()*512,1,2);}
        x.strokeStyle='rgba(231,234,187,.65)';x.lineWidth=2.2;x.beginPath();x.moveTo(128,0);x.lineTo(128,512);x.stroke();
        x.strokeStyle='rgba(88,119,59,.22)';x.lineWidth=.8;
        for(let y=14;y<510;y+=26)for(const side of [-1,1]){x.beginPath();x.moveTo(128,y);x.quadraticCurveTo(128+side*55,y+3,128+side*126,y+38);x.stroke();}
        return new THREE.CanvasTexture(c);
    }

    skinTexture(species) {
        const c=document.createElement('canvas');c.width=512;c.height=1024;
        const x=c.getContext('2d'),r=this.random(species==='gaya'?791:species==='miranda'?1729:905);
        const purpurea=species.startsWith('purpurea'),young=species==='purpurea-young';
        const gradient=x.createLinearGradient(0,0,0,1024);
        gradient.addColorStop(0,purpurea?(young?'#b5b477':'#a96e6b'):'#d1d58c');
        gradient.addColorStop(.5,species==='gaya'?'#c6c77e':purpurea?(young?'#a2a767':'#904959'):'#c1ca7c');
        gradient.addColorStop(1,purpurea?'#72845a':'#859c55');x.fillStyle=gradient;x.fillRect(0,0,512,1024);
        if(purpurea) {
            // Irregular, branching vascular nets, not a repeated checkerboard.
            const columns=27,rows=32,nodes=[];
            for(let j=0;j<=rows;j++) {
                const row=[];for(let i=0;i<=columns;i++)row.push({x:i*512/columns+(r()-.5)*14,y:j*1024/rows+(r()-.5)*23});nodes.push(row);
            }
            for(let j=0;j<rows;j++)for(let i=0;i<columns;i++) {
                const a=nodes[j][i],b=nodes[j+1][i],c=nodes[j+(i%2)][i+1];
                x.strokeStyle=young?'rgba(103,34,59,.76)':'rgba(84,24,47,.62)';x.lineWidth=i%3===0?2:1.15;
                x.beginPath();x.moveTo(a.x,a.y);x.quadraticCurveTo(a.x+(r()-.5)*9,(a.y+b.y)/2,b.x,b.y);x.stroke();
                x.lineWidth=.9;x.beginPath();x.moveTo(a.x,a.y);x.quadraticCurveTo((a.x+c.x)/2,(a.y+c.y)/2+(r()-.5)*12,c.x,c.y);x.stroke();
                if(r()<.35){x.beginPath();x.moveTo((a.x+b.x)/2,(a.y+b.y)/2);x.lineTo(c.x,c.y);x.stroke();}
            }
        } else {
            // Broken, uneven blotches, rather than identical polka dots.
            for(let i=0;i<(species==='miranda'?1500:930);i++) {
                const px=r()*512,py=r()*1024,w=species==='gaya'?2+r()*8:1+r()*3.5,h=w*(1.1+r()*2.1);
                x.fillStyle=`rgba(${species==='gaya'?'132,33,46':'140,41,47'},${.35+r()*.5})`;
                x.beginPath();
                for(let p=0;p<9;p++){const a=p/9*Math.PI*2,s=.65+r()*.5;const xx=px+Math.cos(a)*w*s,yy=py+Math.sin(a)*h*s;p?x.lineTo(xx,yy):x.moveTo(xx,yy);}
                x.closePath();x.fill();
            }
            x.strokeStyle='rgba(126,101,57,.14)';x.lineWidth=1;
            for(let i=0;i<38;i++){x.beginPath();x.moveTo(i*14,0);x.bezierCurveTo(i*14-7,270,i*14+8,720,i*14,1024);x.stroke();}
        }
        return new THREE.CanvasTexture(c);
    }

    rimTexture(species) {
        const c=document.createElement('canvas');c.width=512;c.height=64;
        const x=c.getContext('2d');x.fillStyle=species==='purpurea'?'#9c905c':'#a83a42';x.fillRect(0,0,512,64);
        for(let i=0;i<80;i++) {
            x.fillStyle=species==='purpurea'?'rgba(115,49,52,.4)':i%3===0?'rgba(226,177,99,.66)':'rgba(69,16,32,.7)';
            x.fillRect(i*6.4,0,species==='purpurea'?.85:i%3===0?1.4:2.5,64);
        }
        return new THREE.CanvasTexture(c);
    }

    blade(parent,length,width,{arch=.08,droop=0,material=this.leaf,rounded=false}={}) {
        const vertices=[],uv=[],indices=[];
        for(let i=0;i<=24;i++) {
            const t=i/24,w=Math.pow(Math.sin(Math.PI*t),rounded?.55:.85)*width*(rounded?.6+.5*t:1);
            for(let j=0;j<=8;j++) {
                const s=j/4-1,edge=Math.pow(Math.abs(s),4);
                vertices.push(s*w,Math.sin(Math.PI*t)*arch-droop*t*t+edge*.012*Math.sin(Math.PI*t),t*length);
                uv.push(j/8,t);
            }
        }
        for(let i=0;i<24;i++)for(let j=0;j<8;j++){const a=i*9+j;indices.push(a,a+9,a+1,a+1,a+9,a+10);}
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
        return this.g.mesh(geometry,material,parent);
    }

    butterwortLeaf(index,lengthOverride=null) {
        const root=new THREE.Group();root.rotation.y=index*2.399963;
        const length=lengthOverride===null?(index<9?.45+.075*Math.sin(index*1.9):.31-(index-9)*.042):lengthOverride;
        const points=[],colors=[],indices=[],rows=24,columns=12;
        for(const underside of [false,true])for(let i=0;i<=rows;i++) {
            const t=i/rows,width=Math.pow(Math.sin(Math.PI*t),.58)*length*.34*(.58+.62*t);
            for(let j=0;j<=columns;j++) {
                const s=j/columns*2-1,edge=Math.pow(Math.abs(s),5);
                const y=.017+Math.sin(Math.PI*t)*.025+t*t*.018+edge*.018*Math.sin(Math.PI*t)-(underside?.012*Math.sin(Math.PI*t):0);
                points.push(s*width,y,t*length);
                const green=new THREE.Color(index>9?0x9cbd6b:0x8dab60),pink=new THREE.Color(0xb58b88);
                green.lerp(pink,edge*.32*Math.sin(Math.PI*t));if(underside)green.multiplyScalar(.84);
                colors.push(green.r,green.g,green.b);
            }
        }
        const layer=(rows+1)*(columns+1);
        for(let side=0;side<2;side++)for(let i=0;i<rows;i++)for(let j=0;j<columns;j++) {
            const a=side*layer+i*(columns+1)+j,b=a+columns+1;
            if(side)indices.push(a,a+1,b,a+1,b+1,b);else indices.push(a,b,a+1,a+1,b,b+1);
        }
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
        geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();
        this.g.mesh(geometry,this.butter,root);
        const random=this.random(index*127+413);
        for(let d=0;d<18;d++) {
            const t=.18+random()*.67,s=(random()-.5)*1.4;
            const width=Math.pow(Math.sin(Math.PI*t),.58)*length*.34*(.58+.62*t);
            this.g.mesh(new THREE.SphereGeometry(.0018+random()*.0009,5,3),this.dew,root,
                s*width,.019+Math.sin(Math.PI*t)*.025+t*t*.018+Math.pow(Math.abs(s),5)*.018*Math.sin(Math.PI*t),t*length);
        }
        root.position.y=index>=9?.025+(index-9)*.008:0;
        root.userData.feedingPoint=new THREE.Vector3(0,.059,length*.55);
        root.userData.leafLength=length;this.g.batchMeshes(root);return root;
    }

    butterwort() {
        const plant=new THREE.Group();plant.name='botanical-pinguicula-rosette';
        for(let i=0;i<13;i++)plant.add(this.butterwortLeaf(i));
        return plant;
    }

    pitcher(parent,x,y,z,scale,species,upper=false) {
        const root=new THREE.Group();root.name='anatomical-'+species+'-pitcher';root.position.set(x,y,z);root.scale.setScalar(scale);
        const purpurea=species==='purpurea',miranda=species==='miranda';
        const profile=(purpurea?[[.025,0],[.08,.12],[.14,.31],[.19,.49],[.19,.68],[.165,.83]]:
            upper?(miranda?[[.023,0],[.065,.10],[.09,.29],[.12,.58],[.15,.82],[.18,.94]]:
                [[.022,0],[.055,.10],[.075,.30],[.10,.53],[.13,.72],[.16,.81]]):
            miranda?[[.035,0],[.10,.06],[.17,.26],[.175,.49],[.14,.70],[.145,.85],[.185,.94]]:
                [[.035,0],[.105,.05],[.185,.20],[.205,.35],[.16,.55],[.125,.69],[.16,.81]])
            .map(([r,h])=>new THREE.Vector2(r,h));
        const top=profile[profile.length-1].y,radius=profile[profile.length-1].x,style=this.styles[species];
        const bend=purpurea?.42:0;
        const bendGeometry=geometry=>{
            if(!bend)return geometry;const p=geometry.attributes.position;
            for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)+bend*Math.sin(THREE.MathUtils.clamp(p.getY(i)/top,0,1)*Math.PI/2));
            p.needsUpdate=true;geometry.computeVertexNormals();return geometry;
        };
        const shell=profile.concat([new THREE.Vector2(radius-.014,top),new THREE.Vector2(radius-.018,top-.09)]);
        const bodyMaterial=purpurea&&scale<=.78?style.youngBody:style.body;
        const body=this.g.mesh(bendGeometry(new THREE.LatheGeometry(shell,48)),bodyMaterial,root);body.scale.z=.92;
        const inner=profile.map(p=>new THREE.Vector2(Math.max(.015,p.x-.018),p.y));
        const inside=this.g.mesh(bendGeometry(new THREE.LatheGeometry(inner,40)),style.interior,root);inside.scale.z=.92;
        const vertices=[],uv=[],indices=[],flare=miranda?1.40:purpurea?1.04:1.23;
        for(let a=0;a<=80;a++)for(let j=0;j<=8;j++) {
            const theta=a/80*Math.PI*2,t=j/8,r=radius*(.87+(flare-.87)*t),back=(1-Math.cos(theta))*.5;
            const ridge=Math.cos(theta*80)*(purpurea?.0008:.0022);
            vertices.push(Math.sin(theta)*r,top+Math.sin(Math.PI*t)*(purpurea?.008:.025)+back*(purpurea?.01:.032)+ridge,(bend+Math.cos(theta)*r)*.92);
            uv.push(a/80,t);
        }
        for(let a=0;a<80;a++)for(let j=0;j<8;j++){const k=a*9+j;indices.push(k,k+9,k+1,k+1,k+9,k+10);}
        const rimGeometry=new THREE.BufferGeometry();rimGeometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
        rimGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));rimGeometry.setIndex(indices);rimGeometry.computeVertexNormals();
        this.g.mesh(rimGeometry,style.rim,root).name='fluted-striped-peristome';
        const lid=new THREE.Group();lid.position.set(0,top+.015,(bend-radius*.9)*.92);root.add(lid);
        const hood=purpurea?this.purpureaHood(lid,radius,style.youngBody):this.blade(lid,radius*2.18,radius*.98,
            {material:style.body,arch:.025,rounded:true});
        if(purpurea) {
            // The hood stands upright and does NOT roof over this rain-catching trap.
            lid.rotation.x=-1.48;
        } else lid.rotation.x=-1.15;
        const dark=this.g.mesh(new THREE.CircleGeometry(radius*.7,32),new THREE.MeshBasicMaterial({color:0x1b2519,side:THREE.DoubleSide}),root,0,top*.16,0);
        dark.rotation.x=-Math.PI/2;
        const liquid=this.g.mesh(new THREE.CircleGeometry(1,32),this.g.materials.nectar,root,0,top*(purpurea?.42:.28),0);
        liquid.position.z=bend*Math.sin(liquid.position.y/top*Math.PI/2)*.92;dark.position.z=bend*.24;
        liquid.rotation.x=-Math.PI/2;liquid.scale.setScalar(radius*.65);
        const seal=this.g.mesh(new THREE.SphereGeometry(radius,20,10),style.body,root,0,top,bend*.92);seal.scale.y=.12;seal.visible=false;
        // Thin anterior wings, with a fringe on the tropical traps.
        for(const side of purpurea?[1]:upper?[]:[-1,1]) {
            const wing=[],wi=[],wingUV=[];
            for(let i=0;i<profile.length;i++) {
                const p=profile[i],width=purpurea?.10*Math.sin(i/(profile.length-1)*Math.PI):.018;
                const center=bend*Math.sin(p.y/top*Math.PI/2)*.92;
                if(purpurea)wing.push(0,p.y,center+p.x*.92,0,p.y,center+p.x*.92+width);
                else wing.push(side*.035,p.y,center+p.x*.90,side*(.035+width),p.y,center+p.x*.90+width*.7);
                wingUV.push(.45,p.y/top,.55,p.y/top);
                if(i<profile.length-1){const k=i*2;wi.push(k,k+2,k+1,k+1,k+2,k+3);}
            }
            const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(wing,3));
            wg.setAttribute('uv',new THREE.Float32BufferAttribute(wingUV,2));wg.setIndex(wi);wg.computeVertexNormals();
            this.g.mesh(wg,purpurea?style.youngBody:bodyMaterial,root);
            if(!purpurea)for(let i=1;i<10;i++) {
                const h=i*top*.07,r=profile.reduce((best,p)=>Math.abs(p.y-h)<Math.abs(best.y-h)?p:best,profile[0]).x;
                this.g.beam(root,new THREE.Vector3(side*.053,h,r*.92),new THREE.Vector3(side*.069,h-.012,r*.92+.025),.0028,style.rim);
            }
        }
        root.growthParts={lid,liquid,seal,top,radius,profile,bend:bend*.92,openAngle:purpurea?1.48:1.15};
        root.userData.pitcherVariety=species;parent.add(root);return root;
    }

    nepenthesOrgan(species,index) {
        const root=new THREE.Group(),big=species==='miranda',factor=big?1.4:1,upper=index>=8;
        root.rotation.y=index*2.399963;root.position.y=.30+index*(big?.34:.27);
        const length=(.62+.24*(1-Math.exp(-index/9)))*factor;
        const leafPivot=new THREE.Group();root.add(leafPivot);
        const blade=this.blade(leafPivot,length,.18*factor,{arch:.12*factor,droop:.18*factor});
        const vein=[];
        for(let s=0;s<=16;s++){const t=s/16;vein.push(new THREE.Vector3(0,Math.sin(Math.PI*t)*.12*factor-.18*factor*t*t+.003,t*length));}
        this.g.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vein),24,.004*factor,4),this.vein,leafPivot);
        const scale=(big?.74:species==='hamata'?.38:species==='nepenthes'?.45:.42)*(.82+.28*(1-Math.exp(-index/10))),pitcherZ=length+(upper?.38:.20)*factor;
        const top=species==='hamata'?(upper?.99:.85):big?.94:.81,pitcherY=Math.max(.055-root.position.y,-top*scale-.22*factor);
        // The tendril joins the pitcher BASE, not the rim. Lower pitchers face the
        // supporting leaf. See https://pmc.ncbi.nlm.nih.gov/articles/PMC2778386/
        const end=new THREE.Vector3(0,pitcherY+.04*scale,pitcherZ-.04*scale);
        const points=[new THREE.Vector3(0,-.18*factor,length),new THREE.Vector3(.04*factor,-.26*factor,length+.14*factor)];
        if(upper)for(let i=0;i<=18;i++) {
            const t=i/18,a=t*Math.PI*3.3;
            points.push(new THREE.Vector3(Math.sin(a)*.065*factor,-.27*factor-t*.10,length+.20*factor+Math.cos(a)*.065*factor+t*.12));
        }
        points.push(new THREE.Vector3(.07*factor,end.y-.10*factor,pitcherZ-.16*factor),end);
        const tendril=this.g.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),upper?50:24,.007*factor,5),this.vein,root);
        const pitcher=species==='hamata'?this.g.pitcher(root,0,pitcherY,pitcherZ,scale,false,species,upper):this.pitcher(root,0,pitcherY,pitcherZ,scale,species,upper);
        pitcher.rotation.y=upper?0:Math.PI;pitcher.userData.pitcherType=upper?'upper':'lower';
        root.growthParts={leafPivot,blade,tendril,pitcher,scale,length,factor,
            bladeRest:blade.geometry.attributes.position.array.slice(),
            tendrilRest:tendril.geometry.attributes.position.array.slice(),
            pitcherBaseY:pitcherY,lastDeformAt:0};return root;
    }

    developOrgan(parts,progress,now,visible,force=false) {
        const opening=THREE.MathUtils.smoothstep(progress,.10,.60);
        if(parts.youngMaterial) {
            parts.youngMaterial.color.lerpColors(this.youngLeaf.color,this.leaf.color,opening);
            if(opening===1){parts.blade.material=this.leaf;parts.youngMaterial.dispose();parts.youngMaterial=null;}
        }
        if(!force&&(!visible||now-parts.lastDeformAt<250))return;
        parts.lastDeformAt=now;
        const folded=(1-opening)*1.42,p=parts.blade.geometry.attributes.position;
        for(let i=0;i<p.count;i++) {
            const k=i*3,x=parts.bladeRest[k];
            p.setXYZ(i,x*Math.cos(folded),parts.bladeRest[k+1]+Math.abs(x)*Math.sin(folded),parts.bladeRest[k+2]);
        }
        p.needsUpdate=true;parts.blade.geometry.computeVertexNormals();
        // Keep the growing tendril attached to the actual moving leaf tip and trap,
        // including juvenile pitchers resting on the soil instead of below it.
        parts.leafPivot.updateMatrix();
        const start=new THREE.Vector3(0,-.18*parts.factor,parts.length);
        const delta=start.clone().applyMatrix4(parts.leafPivot.matrix).sub(start);
        const endDelta=parts.pitcher.position.y-parts.pitcherBaseY+.04*(parts.pitcher.scale.y-parts.scale);
        const endDeltaZ=-.04*(parts.pitcher.scale.z-parts.scale);
        const tp=parts.tendril.geometry.attributes.position,uv=parts.tendril.geometry.attributes.uv;
        for(let i=0;i<tp.count;i++) {
            const k=i*3,t=uv.getX(i),a=(1-t)*(1-t),b=t*t;
            tp.setXYZ(i,parts.tendrilRest[k]+delta.x*a,
                parts.tendrilRest[k+1]+delta.y*a+endDelta*b,parts.tendrilRest[k+2]+delta.z*a+endDeltaZ*b);
        }
        tp.needsUpdate=true;parts.tendril.geometry.computeVertexNormals();parts.tendril.geometry.computeBoundingSphere();
    }

    nepenthes(species) {
        const plant=new THREE.Group();plant.name='botanical-nepenthes-'+species;
        const big=species==='miranda';
        const stemHeight=big?2.30:1.75;
        const points=[];
        for(let i=0;i<=10;i++){const t=i/10;points.push(new THREE.Vector3(Math.sin(t*Math.PI*2)*.023,(t-.5)*stemHeight,Math.sin(t*Math.PI)*.018));}
        const stemGeometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),40,big?.026:.018,8),colors=[];
        const position=stemGeometry.attributes.position;
        for(let i=0;i<position.count;i++) {
            const t=THREE.MathUtils.clamp(position.getY(i)/stemHeight+.5,0,1);
            const color=new THREE.Color(0x756b4d).lerp(new THREE.Color(0x547a43),THREE.MathUtils.smoothstep(t,0,.45));colors.push(color.r,color.g,color.b);
        }
        stemGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
        plant.vineStem=this.g.mesh(stemGeometry,this.vineMaterial,plant,0,stemHeight/2,0);
        plant.vineStem.name='growing-nepenthes-main-vine';plant.vineBaseHeight=stemHeight;
        for(let i=0;i<3;i++) {
            const older=new THREE.Group();older.rotation.y=(i+5)*2.399963;older.position.y=.20+i*.17*(big?1.3:1);plant.add(older);
            this.blade(older,(.48+i*.12)*(big?1.3:1),.12*(big?1.3:1),{arch:.08,droop:.13});
        }
        for(let i=0;i<5;i++)plant.add(this.nepenthesOrgan(species,i));
        return plant;
    }

    purpureaHood(parent,radius,material) {
        const positions=[],uv=[],indices=[];
        for(let i=0;i<=20;i++)for(let j=0;j<=16;j++) {
            const t=i/20,s=j/8-1,width=radius*(.32+.88*Math.pow(Math.sin(t*Math.PI/2),.8));
            const length=radius*1.45*(.79+.21*Math.sin(Math.abs(s)*Math.PI));
            positions.push(s*width,.03*Math.sin(Math.PI*t)+s*s*t*.045,t*length);uv.push(j/32+.2,t*.65);
        }
        for(let i=0;i<20;i++)for(let j=0;j<16;j++){const a=i*17+j;indices.push(a,a+17,a+1,a+1,a+17,a+18);}
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
        return this.g.mesh(geometry,material,parent);
    }

    purpurea() {
        const plant=new THREE.Group();plant.name='sarracenia-purpurea-low-rosette';
        for(let i=0;i<7;i++) {
            const organ=new THREE.Group();organ.rotation.y=i*2.399963;organ.position.y=.035;
            plant.add(organ);
            this.pitcher(organ,0,0,.07,.75+(i%3)*.075,'purpurea');
        }
        return plant;
    }

    sarraceniaBloom(bloom) {
        const neck=new THREE.CatmullRomCurve3([new THREE.Vector3(0,-.18,0),new THREE.Vector3(0,.05,.07),new THREE.Vector3(0,-.06,.16)]);
        this.g.mesh(new THREE.TubeGeometry(neck,16,.011,6),this.g.varieties.materials.green,bloom);
        const head=new THREE.Group();head.position.set(0,-.045,.16);head.rotation.x=.25;bloom.add(head);
        const ovary=this.g.mesh(new THREE.SphereGeometry(.065,16,10),this.style,head,0,-.03,0);ovary.scale.y=.8;
        for(let i=0;i<5;i++) {
            const a=i/5*Math.PI*2,group=new THREE.Group();group.rotation.y=a;head.add(group);
            const sepal=this.blade(group,.27,.11,{arch:.035,droop:.11,rounded:true,material:this.sepal});sepal.position.y=.025;
            const sepalColors=[],sepalUV=sepal.geometry.attributes.uv;
            for(let v=0;v<sepalUV.count;v++) {
                const edge=Math.pow(Math.abs(sepalUV.getX(v)*2-1),6),color=new THREE.Color(0x885476);
                color.lerp(new THREE.Color(0x9da85d),edge*.82);sepalColors.push(color.r,color.g,color.b);
            }
            sepal.geometry.setAttribute('color',new THREE.Float32BufferAttribute(sepalColors,3));
            const positions=[],uv=[],ix=[],colors=[];
            for(let r=0;r<=16;r++)for(let c=0;c<=8;c++) {
                const t=r/16,s=c/4-1,w=.105*Math.pow(Math.sin(Math.PI*t),.62),rad=.09+.115*Math.sin(Math.PI*t)-.018*t;
                positions.push(s*w,-.035-.33*t+.025*s*s,rad-.035*s*s);uv.push(c/8,t);
                const color=new THREE.Color(0x8c8a59).lerp(new THREE.Color(0x851734),THREE.MathUtils.smoothstep(t,.02,.23));
                color.lerp(new THREE.Color(0x5d1730),Math.pow(Math.abs(s),4)*.2);colors.push(color.r,color.g,color.b);
            }
            for(let r=0;r<16;r++)for(let c=0;c<8;c++){const k=r*9+c;ix.push(k,k+9,k+1,k+1,k+9,k+10);}
            const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
            geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(ix);geometry.computeVertexNormals();
            geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
            this.g.mesh(geometry,this.petal,group);
            for(let j=0;j<3;j++)this.g.mesh(new THREE.SphereGeometry(.011,6,4),this.g.varieties.materials.pollen,group,(j-1)*.025,-.16,.08);
        }
        const v=[0,-.12,0],ix=[];
        for(let i=0;i<=80;i++){const a=i/80*Math.PI*2,r=.15+.015*Math.cos(a*5);v.push(Math.sin(a)*r,-.18,Math.cos(a)*r);if(i<80)ix.push(0,i+1,i+2);}
        const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geo.setIndex(ix);geo.computeVertexNormals();
        this.g.mesh(geo,this.style,head).name='five-lobed-umbrella-style';
        for(let i=0;i<5;i++){const a=i/5*Math.PI*2;this.g.mesh(new THREE.SphereGeometry(.009,6,5),this.style,head,Math.sin(a)*.163,-.18,Math.cos(a)*.163);}
    }

    butterwortBloom(bloom) {
        const tube=this.g.mesh(new THREE.ConeGeometry(.042,.14,20,1,true),this.purple,bloom,0,0,-.025);
        tube.rotation.x=Math.PI/2;
        const spur=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,-.08),new THREE.Vector3(0,-.035,-.18),new THREE.Vector3(.015,-.015,-.27)]);
        this.g.mesh(new THREE.TubeGeometry(spur,16,.009,6),this.purple,bloom);
        for(const [a,length,width] of [[-.65,.17,.067],[.65,.17,.067],[2.05,.20,.075],[Math.PI,.22,.085],[4.23,.20,.075]]) {
            const group=new THREE.Group();group.rotation.z=a;bloom.add(group);
            const petal=this.blade(group,length,width,{arch:.012,rounded:true,material:this.purple});
            // Turn the flat blade into the corolla's facing plane, with a gently rolled edge.
            petal.rotation.x=-Math.PI/2;petal.position.z=.04;
        }
        const throat=this.g.mesh(new THREE.CircleGeometry(.034,24),this.g.varieties.materials.throat,bloom,0,-.008,.048);
        for(let i=0;i<5;i++)this.g.beam(bloom,new THREE.Vector3((i-2)*.007,-.012,.049),
            new THREE.Vector3((i-2)*.010,-.055,.051),.0017,this.g.varieties.materials.pollen);
    }
}
