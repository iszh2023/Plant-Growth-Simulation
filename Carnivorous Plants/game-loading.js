const GameLoading = {
    current: null,
    deadlineKey: 'cp_loading_deadline',

    async run(task, deadline = Date.now() + 30000) {
        if (this.current) return false;
        const overlay = document.getElementById('game-loading');
        const loading = {
            deadline,
            error: null,
            reloading: false,
            check() {
                if (this.error) throw this.error;
                if (Date.now() >= this.deadline) throw new Error('Game loading timed out');
            },
            async checkpoint() {
                this.check();
                await new Promise(resolve => setTimeout(resolve, 0));
                this.check();
            }
        };
        this.current = loading;
        const priorFocus = document.activeElement;
        const screens = document.querySelectorAll('body > .screen:not([inert]), #load-game-dialog:not([inert])');
        for (const screen of screens) screen.inert = true;
        overlay.hidden = false;
        overlay.focus();
        overlay.classList.remove('load-failed');
        const failure = overlay.querySelector('.game-load-failure');
        failure.hidden = true;
        const menu = overlay.querySelector('button');
        menu.onclick = () => {
            sessionStorage.removeItem('cp_pending_collection');
            sessionStorage.removeItem(this.deadlineKey);
            location.reload();
        };

        let timer;
        try {
            const timeout = new Promise((_, reject) => {
                timer = setTimeout(() => reject(new Error('Game loading timed out')), Math.max(0, deadline - Date.now()));
            });
            return await Promise.race([timeout, (async () => {
                // Let the browser paint before starting the synchronous scene-building work.
                loading.check();
                await new Promise(resolve => setTimeout(resolve, 32));
                loading.check();
                return task(loading);
            })()]);
        } catch (error) {
            loading.error = error;
            console.error('Game load failed:', error);
            overlay.classList.add('load-failed');
            failure.hidden = false;
            menu.focus();
            return false;
        } finally {
            clearTimeout(timer);
            if (!loading.error && !loading.reloading) {
                this.current = null;
                overlay.hidden = true;
                for (const screen of screens) screen.inert = false;
                if (priorFocus?.getClientRects().length) priorFocus.focus();
            }
        }
    }
};
