// World data lives in IndexedDB. Keep the menu on a separate, small index.
class CollectionStore {
    static open() {
        if(!this.database)this.database=new Promise((resolve,reject)=>{
            const request=indexedDB.open('city-life-collections',1);
            request.onupgradeneeded=()=>{
                request.result.createObjectStore('collections',{keyPath:'slotIndex'});
                request.result.createObjectStore('headers',{keyPath:'slotIndex'});
            };
            request.onsuccess=()=>resolve(request.result);
            request.onerror=()=>reject(request.error);
            request.onblocked=()=>reject(Error('The collection database is busy in another tab.'));
        }).catch(()=>null);
        return this.database;
    }

    static local(key) {
        try {return localStorage.getItem(key);} catch {return null;}
    }

    static header(data,slotIndex=data.slotIndex) {
        return {slotIndex,collectionId:data.collectionId,collectionName:data.collectionName,money:data.money??0,
            gameDay:data.gameDay??1,lastSaved:data.lastSaved??0,totalSpecies:data.totalSpecies??0,
            plantCount:data.plantCount??data.plants?.length??0};
    }

    static legacyHeader(raw,slotIndex) {
        if(!raw)return null;
        // Older saves append the world after the menu fields. Avoid parsing its plant records on the menu.
        const world=raw.indexOf(',"nurseryState":');
        try {
            const data=JSON.parse(world>=0?raw.slice(0,world)+'}':raw);
            if(world>=0){
                const count=raw.slice(-80).match(/,"plantCount":(\d+)}$/);
                if(count)data.plantCount=Number(count[1]);
            }
            return this.header(data,slotIndex);
        } catch {
            return this.header({collectionName:'Collection '+(slotIndex+1)},slotIndex);
        }
    }

    static request(db,store,operation) {
        return new Promise((resolve,reject)=>{
            const transaction=db.transaction(store,'readonly');
            const request=operation(transaction.objectStore(store));
            request.onsuccess=()=>resolve(request.result);
            request.onerror=()=>reject(request.error);
        });
    }

    static async list(maxSlots) {
        const db=await this.open();
        const headers=db?await this.request(db,'headers',store=>store.getAll()).catch(()=>[]):[];
        const bySlot=new Map(headers.map(header=>[header.slotIndex,header]));
        for(let slot=0;slot<maxSlots;slot++){
            const header=bySlot.get(slot);
            const local=this.legacyHeader(this.local('cp_save_'+slot),slot);
            const recovery=this.legacyHeader(this.local('cp_recovery_'+slot),slot);
            const latest=[header,local,recovery].filter(Boolean).sort((a,b)=>b.lastSaved-a.lastSaved)[0];
            if(latest)bySlot.set(slot,latest);
        }
        return bySlot;
    }

    static async read(slot) {
        const db=await this.open();
        let readError=null;
        const saved=db?await this.request(db,'collections',store=>store.get(slot)).catch(error=>{readError=error;return null;}):null;
        const raw=this.local('cp_save_'+slot);
        const recovery=this.local('cp_recovery_'+slot);
        const older=this.legacyHeader(raw,slot),checkpoint=this.legacyHeader(recovery,slot);
        const candidates=[
            {stamp:saved?.lastSaved??-1,load:()=>saved},
            {stamp:checkpoint?.lastSaved??-1,load:()=>JSON.parse(recovery)},
            {stamp:older?.lastSaved??-1,load:()=>JSON.parse(raw)}
        ].sort((a,b)=>b.stamp-a.stamp);
        for(const candidate of candidates){
            if(candidate.stamp<0)break;
            try {
                const data=candidate.load();
                if(!data)continue;
                data.slotIndex=slot;
                data.collectionId??='legacy-'+slot+'-'+data.lastSaved;
                return data;
            } catch { /* An unreadable recovery copy cannot hide a readable collection. */ }
        }
        if(readError)throw readError;
        if(raw||recovery)throw Error('No readable collection data for slot '+slot);
        return null;
    }

    static writeDatabase(db,data,replace,legacy) {
        return new Promise((resolve,reject)=>{
            const tx=db.transaction(['headers','collections'],'readwrite');
            const headers=tx.objectStore('headers');
            const request=headers.get(data.slotIndex);
            let failure=null;
            request.onsuccess=()=>{
                const current=request.result;
                if(!replace&&(current?current.collectionId!==data.collectionId||current.lastSaved>data.lastSaved:!legacy)){
                    failure=new DOMException('This collection changed in another tab.','ConstraintError');
                    tx.abort();return;
                }
                try {
                    headers.put(this.header(data));
                    tx.objectStore('collections').put(data);
                } catch(error) {
                    failure=error;tx.abort();
                }
            };
            tx.oncomplete=()=>resolve();
            tx.onabort=()=>reject(failure||tx.error||Error('Save interrupted'));
        });
    }

    static async write(data,{replace=false}={}) {
        const key='cp_save_'+data.slotIndex,recoveryKey='cp_recovery_'+data.slotIndex,db=await this.open();
        const old=this.local(key),recovery=this.local(recoveryKey);
        let failure=null;
        if(db){
            try {
                await this.writeDatabase(db,data,replace,Boolean(old||recovery));
            } catch(error) {
                if(error.name==='ConstraintError')throw error;
                failure=error;
            }
            if(!failure){
                // Remove only the copies present before the database transaction committed.
                try {
                    if(old&&this.local(key)===old&&(replace||this.legacyHeader(old,data.slotIndex).lastSaved<=data.lastSaved))
                        localStorage.removeItem(key);
                    if(recovery&&this.local(recoveryKey)===recovery&&this.legacyHeader(recovery,data.slotIndex).lastSaved<=data.lastSaved)
                        localStorage.removeItem(recoveryKey);
                } catch { /* The new database record is already durable. */ }
                return;
            }
        }
        if(!db&&!old&&!recovery&&!replace)throw Error('Collection storage is unavailable.');
        try {localStorage.setItem(key,JSON.stringify(data));}
        catch(error){throw failure||error;}
    }

    static recover(data){
        try {localStorage.setItem('cp_recovery_'+data.slotIndex,JSON.stringify(data));}
        catch { /* The periodic database save remains available. */ }
    }

    static async remove(slot) {
        const db=await this.open();
        if(db)await new Promise((resolve,reject)=>{
            const tx=db.transaction(['headers','collections'],'readwrite');
            tx.objectStore('headers').delete(slot);
            tx.objectStore('collections').delete(slot);
            tx.oncomplete=resolve;
            tx.onabort=()=>reject(tx.error);
        });
        localStorage.removeItem('cp_save_'+slot);
        localStorage.removeItem('cp_recovery_'+slot);
    }

    static setLast(slot) {
        try {localStorage.setItem('cp_last_collection',String(slot));} catch { /* The collection itself is stored separately. */ }
    }
}
