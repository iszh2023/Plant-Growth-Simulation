// Shared escape-from-overlap logic. A moving door must never imprison the player.
class WorldCollision {
    static floorTolerance = .18;

    static boxBounds(box, radius, eyeHeight) {
        return { minX: box.min.x - radius, maxX: box.max.x + radius,
            minZ: box.min.z - radius, maxZ: box.max.z + radius,
            minY: box.min.y - 0.12 + 0.025, maxY: box.max.y + eyeHeight - 0.025 };
    }

    static doorBounds(house, radius, eyeHeight) {
        return { minX: -radius - 0.08, maxX: house.doorWidth + radius + 0.08,
            minZ: -radius - 0.18, maxZ: radius + 0.18,
            minY: -0.095, maxY: house.doorHeight + eyeHeight - 0.025 };
    }

    static inside(point, b) {
        return point.x > b.minX && point.x < b.maxX && point.z > b.minZ && point.z < b.maxZ &&
            point.y > b.minY && point.y < b.maxY;
    }

    static doorPoint(position, house) {
        const dx = position.x - house.pivot.position.x - house.x;
        const dz = position.z - house.pivot.position.z - house.z;
        const c = Math.cos(house.angle), s = Math.sin(house.angle);
        return new THREE.Vector3(c * dx - s * dz, position.y, s * dx + c * dz);
    }

    static doorOverlaps(position, house, radius, eyeHeight = 2) {
        return this.inside(this.doorPoint(position, house), this.doorBounds(house, radius, eyeHeight));
    }

    static firstBlocker(point, boxes, doors, radius, eyeHeight) {
        for (const box of boxes) {
            const bounds = this.boxBounds(box, radius, eyeHeight);
            if (this.inside(point, bounds)) return { point: point.clone(), bounds };
        }
        for (const door of doors) {
            const local = this.doorPoint(point, door), bounds = this.doorBounds(door, radius, eyeHeight);
            if (this.inside(local, bounds)) return { point: local, bounds, door };
        }
        return null;
    }

    static groundAt(position, boxes, radius, eyeHeight, floor) {
        const feet = position.y - eyeHeight;
        // A swept collision can stop just short of a solid top.
        const lowest = feet - this.floorTolerance, highest = feet + .03;
        if (floor >= highest) return floor;
        for (const box of boxes) {
            const top = box.max.y;
            if (top <= floor || top < lowest || top > highest) continue;
            if (position.x > box.min.x - radius && position.x < box.max.x + radius &&
                position.z > box.min.z - radius && position.z < box.max.z + radius) floor = top;
        }
        return floor;
    }

    static resolveMovement(previous, position, boxes, doors, radius, eyeHeight) {
        const movement = position.clone().sub(previous);
        const resolved = this.recover(previous, boxes, doors, radius, eyeHeight);
        const steps = Math.max(1, Math.ceil(movement.length() / 0.16));
        const step = movement.divideScalar(steps);
        const blocked = { x: false, y: false, z: false };
        for (let i = 0; i < steps; i++) {
            for (const axis of ['x', 'z', 'y']) {
                if (!step[axis]) continue;
                const old = resolved[axis];
                resolved[axis] += step[axis];
                if (this.firstBlocker(resolved, boxes, doors, radius, eyeHeight)) {
                    resolved[axis] = old;
                    blocked[axis] = true;
                }
            }
        }
        position.copy(resolved);
        return blocked;
    }

    static recover(position, boxes, doors = [], radius = 0.38, eyeHeight = 2) {
        const origin = position.clone(), queue = [origin], visited = new Set();
        // Search nearest separating faces, including combinations at door/wall corners.
        for (let attempt = 0; queue.length && attempt < 80; attempt++) {
            queue.sort((a, b) => a.distanceToSquared(origin) - b.distanceToSquared(origin));
            const candidate = queue.shift();
            const key = [candidate.x, candidate.y, candidate.z].map(v => v.toFixed(3)).join(':');
            if (visited.has(key)) continue;
            visited.add(key);
            const block = this.firstBlocker(candidate, boxes, doors, radius, eyeHeight);
            if (!block) return candidate;
            for (const axis of ['x', 'z', 'y']) {
                const letter = axis.toUpperCase();
                for (const [edge, epsilon] of [['min', -0.003], ['max', 0.003]]) {
                    const next = block.point.clone(); next[axis] = block.bounds[edge + letter] + epsilon;
                    if (block.door) {
                        const c = Math.cos(block.door.angle), s = Math.sin(block.door.angle);
                        const x = c * next.x + s * next.z, z = -s * next.x + c * next.z;
                        next.x = x + block.door.x + block.door.pivot.position.x;
                        next.z = z + block.door.z + block.door.pivot.position.z;
                    }
                    if (next.distanceToSquared(origin) < 64) queue.push(next);
                }
            }
        }
        return origin;
    }
}
