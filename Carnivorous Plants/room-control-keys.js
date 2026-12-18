const RoomControlKeys = new Set([
    'KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight',
    'Space','ShiftLeft','ShiftRight','CapsLock','KeyC','KeyV',
    'KeyE','KeyF','KeyG','KeyH','KeyK','KeyQ','KeyR','KeyT','KeyY','KeyZ','Escape'
]);

if (typeof module !== 'undefined') module.exports = RoomControlKeys;
