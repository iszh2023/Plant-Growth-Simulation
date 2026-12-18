# City Life Sim

## Play locally

From the `Carnivorous Plants` directory, use Node.js 22 or 24:

```sh
npm ci
npm start
```

Open [City Life Sim](http://localhost:3000/). Start the game or load a collection, then open **Multiplayer** or press **J**. Enter a player name and create a room. Copy its invite link or send the room code to your friends. Turn on **List this room publicly** to make the room appear under **Live servers** on the main menu. Players can join a listed room there by entering their name and clicking **Join**. To test locally, open the invite in a second browser profile or private window.

Rooms share player movement, car collisions, bat hits, glass breakage, furniture movement, and the day/night view. Press `/` or `\` to chat. Messages appear in the room banner and over the speaker. Each player has their own plants, items, and planting spots in Your Nursery and the backup greenhouse. Elsewhere, other players can see what you plant or set down, with your name above it. They can jump onto those items, and the current owner can pick them up. With empty hands, look at your placed item and press **X** to give it to a nearby player. The item stays in place and the name changes to the recipient. To give a held item, look at the recipient and press **X**. Each player drives their own car and controls their own belongings. NPCs, traffic, and solo collection progress run locally. Rooms and their shared placements last for up to ten minutes after the last player leaves and reset if the server restarts.

Existing local installations with `serve_local.py` can still use that launcher on port 5500 for solo play. Browser collections are saved separately for each site and port.

The room host can choose a player from **Control player** in the admin controls. The game follows that player's camera while the host uses the movement, mouse look, and gameplay keys. Press **X** to return to your own view. **World time** accepts a time with AM or PM and updates the clock for the room. The chosen jump height stays active after the admin controls close.

## Deploy to Render

Use the repository’s [Render Blueprint](../render.yaml) with the branch that contains the multiplayer build. For a manual **Web Service**, use these settings.

| Setting | Value |
| --- | --- |
| Runtime | Node |
| Root Directory | `Carnivorous Plants` |
| Build Command | `npm ci --omit=dev` |
| Start Command | `npm start` |
| Health Check Path | `/healthz` |
| Instance Type | Free |

The server binds to `0.0.0.0` and uses Render’s `PORT`. Share the service’s `onrender.com` URL to play across networks. A Free service can take about a minute to wake after 15 minutes without traffic. [Render Web Services](https://render.com/docs/web-services) and [Free instance limits](https://render.com/docs/free).

Run the room and networking checks with `npm test`.

The backup greenhouse is down the marked stairs at the back of the main greenhouse. **G** inside Market Street Auto opens the vehicle customizer. Ask for repairs at the **E** counter after parking in the bay. Take **T** to **Lantern Pier** for the rides and ticket booth. Buy food at the supermarket or from pier vendors, and press **K** to open the keyring.

## 🎮 Game Features

### 💰 **Auto-Earning System**
- **Money:** Earn $0.01 every 0.1 seconds automatically!
- **Coins:** Earn 1 coin every 10 seconds for special services

### 🏪 **9 Specialized Stores**
1. **🏦 Bank** - Deposit/withdraw money, manage finances
2. **🌿 Plant Store** - Buy carnivorous plants + plant expert advice (10 coins)
3. **🪰 Fly Attractor Store** - UV lights, traps, live food for plants
4. **🏡 Land Expansion** - Buy more greenhouse plots (price increases)
5. **🚨 Emergency Store** - Fire extinguishers, first aid, emergency phone
6. **🔌 Electronics Store** - Smart thermostats, humidifiers, LED lights
7. **👨‍🔬 Advice Center** - Expert plant consultation (10 coins)
8. **🛠️ Equipment Store** - Tools and maintenance supplies
9. **🌱 Garden Center** - Pots, soil, fertilizers

### ✨ **Roblox-Style Teleportation**
- **Glowing teleport pads** in front of every store
- **Central teleport hub** on main street
- **Instant travel** to any location
- **Particle effects** when teleporting

### 🔥 **Realistic World Systems**
- **Real physics** - Objects fall, bounce, interact realistically
- **Fire hazards** - Electrical outlets can start fires
- **Weather system** - Rain, day/night cycles affect plants
- **Emergency systems** - Use phones to call 911, fire extinguishers work
- **Electrical safety** - Water + electricity = danger!

## 🎮 Controls

- **WASD or Arrow Keys** - Move around
- **Mouse** - Look around
- **Space** - Jump (realistic physics)
- **E** - Interact with stores, equipment, teleport pads
- **G** - Grab objects, use phone, fire extinguisher
- **D** - Disable tutorial
- **Click** - Enter mouse look mode
- **Escape** - Exit mouse look

## 🌱 Getting Started

1. **Start in your empty greenhouse** with tutorial active
2. **Walk outside** to the main street with 9 stores
3. **Visit plant store** to buy your first carnivorous plant
4. **Talk to Dr. Green** in plant store for advice (10 coins)
5. **Buy equipment** from electronics store (thermostats, humidifiers)
6. **Get safety equipment** from emergency store
7. **Use teleport pads** for quick travel between locations
8. **Expand your operation** by buying more land

## 🏦 Economy System

- **Auto-earn** $0.01 every 0.1 seconds
- **Coins** for special services (1 every 10 seconds)
- **Bank** to store your money safely
- **Increasing prices** for land expansion
- **Plant expert advice** costs 10 coins

## 🔥 Safety Features

- **Electrical fire system** - Overloaded outlets spark and catch fire
- **Fire extinguishers** - Grab and use to put out fires
- **Emergency phone** - Call 911 in emergencies
- **Weather warnings** - Get alerts for plant care

## 🌿 Plant Care

- **Realistic species** with specific care requirements
- **Health monitoring** - Plants show visual health status
- **Expert diagnosis** available for 10 coins
- **Environmental controls** - Temperature, humidity, lighting
- **Feeding systems** - Buy flies and insects from fly store

## 🎯 Objectives

1. Build a thriving carnivorous plant collection
2. Master the economic system
3. Expand your greenhouse operation
4. Keep plants healthy with proper care
5. Handle emergencies safely
6. Explore all 9 specialized stores

---

**Enjoy your realistic carnivorous plant paradise!** 🌿✨
