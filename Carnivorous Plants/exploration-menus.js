// Both panels live inside the fullscreen element, not beside the canvas.
class ExplorationMenus {
    constructor({display,controls,difficulty,destinations,teleport,stopMovement}) {
        this.controls=controls;this.teleport=teleport;this.stopMovement=stopMovement;
        this.help=document.createElement('section');
        this.help.className='exploration-help';
        this.help.hidden=true;
        this.help.setAttribute('role','dialog');
        this.help.setAttribute('aria-modal','true');
        this.help.setAttribute('aria-label','Game help');
        this.help.innerHTML=`
            <header class="field-guide-header">
                <h2>Field guide <kbd>H</kbd></h2>
                <button type="button" class="field-guide-index">Contents</button>
                <button type="button" class="exploration-close" aria-label="Close help">×</button>
            </header>
            <div class="field-guide-reader" role="region" aria-label="Field guide chapters" tabindex="0">
                <nav class="field-guide-contents" aria-label="Field guide contents" tabindex="-1">
                    <h3>Contents</h3>
                    <ul>${FIELD_GUIDE_CHAPTERS.map(({id,title})=>`<li><a href="#guide-${id}">${title}</a></li>`).join('')}</ul>
                </nav>
                ${FIELD_GUIDE_CHAPTERS.map(({id,title,body})=>`
                    <section class="field-guide-chapter" aria-labelledby="guide-${id}">
                        <h2 id="guide-${id}" tabindex="-1">${title}</h2>
                        ${body}
                    </section>
                `).join('')}
            </div>`;
        this.helpReader=this.help.querySelector('.field-guide-reader');
        this.helpContents=this.help.querySelector('.field-guide-contents');
        this.help.querySelector('.difficulty-summary').textContent=difficulty.label+' difficulty · growth '+difficulty.growth+'× · plant shop prices '+difficulty.purchase+'× · Hamata seedling loss risk '+Math.round(difficulty.hamataRisk*100)+'% · small/large beetles roughly every '+difficulty.smallBugSeconds+'/'+difficulty.bigBugSeconds+' seconds.';
        this.help.querySelector('.exploration-close').onclick=()=>this.toggleHelp(false,true);
        this.help.querySelector('.field-guide-index').onclick=()=>{
            this.helpReader.scrollTop=0;
            this.helpContents.focus({preventScroll:true});
        };
        this.helpContents.addEventListener('click',event=>{
            const link=event.target.closest('a');
            if(!link)return;
            event.preventDefault();
            const chapter=this.help.querySelector(link.hash);
            this.helpReader.scrollTop+=chapter.getBoundingClientRect().top-this.helpReader.getBoundingClientRect().top-14;
            chapter.focus({preventScroll:true});
        });
        this.modal=document.createElement('div');this.modal.className='exploration-modal';this.modal.hidden=true;
        this.modal.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="travel-heading" class="exploration-travel"><button class="exploration-close" aria-label="Close travel menu">×</button><h2 id="travel-heading">Travel · T</h2><p>Choose a safe arrival point. Bring only plants you have paid for.</p><div class="travel-destinations"></div><p class="travel-feedback" role="status"></p></section>';
        this.modal.querySelector('.exploration-close').onclick=()=>this.closeTravel(true);
        this.modal.addEventListener('click',event=>{if(event.target===this.modal)this.closeTravel(true);});
        for(const destination of destinations) {
            const button=document.createElement('button');button.type='button';button.dataset.destination=destination.id;
            const title=document.createElement('strong'),description=document.createElement('span');title.textContent=destination.name;description.textContent=destination.description;
            button.append(title,description);
            button.onclick=()=>this.travelTo(destination.id);
            this.modal.querySelector('.travel-destinations').append(button);
        }
        display.append(this.help,this.modal);
        display.querySelector('#game-travel-btn').onclick=()=>this.openTravel();
        document.addEventListener('keydown',event=>{
            if(!window.activeNurseryGame||window.activeNurseryGame.paused||/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))return;
            if(event.metaKey||event.ctrlKey||event.altKey)return;
            if(!this.help.hidden){
                event.stopImmediatePropagation();
                if(event.code==='KeyH'||event.code==='KeyT'||event.code==='Escape'){
                    event.preventDefault();
                    if(event.repeat)return;
                    if(event.code==='KeyT')this.openTravel();
                    else this.toggleHelp(false,event.code==='KeyH');
                } else if(event.code==='Tab')this.wrapHelpFocus(event);
                return;
            }
            if(event.code==='KeyY'){
                const useTool=!this.blocking&&this.watering?.tool&&!this.watering.city.neighborhood.driving.driving;
                if(!useTool&&this.trunk?.handleKey(event))return;
            }
            if(event.code==='KeyZ'&&!event.repeat&&!this.blocking&&(this.encounters?.stow()||this.airport?.stowSuitcase())){
                event.preventDefault();event.stopImmediatePropagation();return;
            }
            if(event.code==='KeyH'||event.code==='KeyT') {
                event.preventDefault();event.stopImmediatePropagation();if(event.repeat)return;
                if(event.code==='KeyH')this.toggleHelp(true);
                else if(this.modal.hidden)this.openTravel();
                else this.closeTravel(true);
            } else if(!this.modal.hidden&&event.code==='Escape') {
                event.preventDefault();event.stopImmediatePropagation();this.closeTravel(false);
            } else if(!this.modal.hidden&&event.code==='Tab') {
                const buttons=[...this.modal.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);
                event.preventDefault();buttons[(i+(event.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
            }
        },true);
    }
    get blocking(){return !this.help.hidden||!this.modal.hidden||Boolean(this.storage?.open)||Boolean(this.shop?.open)||Boolean(this.homeShop?.open)||Boolean(this.trunk?.open)||Boolean(this.garage?.open)||Boolean(this.park?.open)||Boolean(this.admin?.open)||Boolean(this.food?.open)||Boolean(this.keyring?.open)||Boolean(this.airport?.open)||Boolean(this.multiplayer?.open)||Boolean(this.pets?.open);}

    toggleHelp(show,relock=false) {
        const isOpen=!this.help.hidden;
        if(show===isOpen)return;
        if(show){
            this.helpWasLocked=this.controls.isLocked;
            this.closeOtherPanels();
            if(!this.modal.hidden)this.closeTravel(false);
            this.stopMovement();
            this.controls.unlock();
            this.help.hidden=false;
            this.helpReader.focus({preventScroll:true});
        } else {
            this.help.hidden=true;
            if(this.help.contains(document.activeElement))document.activeElement.blur();
            if(relock&&this.helpWasLocked&&!window.activeNurseryGame?.paused)this.controls.lock();
        }
    }

    wrapHelpFocus(event){
        const items=[...this.help.querySelectorAll('button, a, [tabindex="0"]')];
        const index=items.indexOf(document.activeElement),last=items.length-1;
        if(index===-1||(event.shiftKey?index===0:index===last)){
            event.preventDefault();
            items[event.shiftKey?last:0].focus();
        }
    }

    closeOtherPanels() {
        this.storage?.close(false);this.shop?.close(false);this.homeShop?.close(false);this.trunk?.close(false);this.garage?.close(false);this.park?.close(false);this.admin?.close(false);
        this.food?.close(false);this.keyring?.close(false);this.airport?.close(false);this.multiplayer?.close(false);
        this.pets?.close(false);
    }
    travelTo(id,relock=true) {
        const error=this.teleport(id);
        if(error){
            if(this.modal.hidden)this.openTravel();
            this.modal.querySelector('.travel-feedback').textContent=error;
        } else this.closeTravel(relock);
    }
    openTravel() {
        this.closeOtherPanels();
        this.admin?.setDragMode(null);
        this.toggleHelp(false);this.stopMovement();this.controls.unlock();this.modal.hidden=false;
        this.modal.querySelector('.travel-feedback').textContent='';this.modal.querySelector('.travel-destinations button').focus();
    }
    closeTravel(relock=false) {
        this.modal.hidden=true;this.stopMovement();document.activeElement?.blur();
        if(relock&&!window.activeNurseryGame?.paused)this.controls.lock();
    }
    hide(){this.toggleHelp(false);this.modal.hidden=true;this.closeOtherPanels();}
}
