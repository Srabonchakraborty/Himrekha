Himrekha (হিমরেখা) is a 3D alpine skiing game by EWU Innovators that runs in a web browser, with nothing to install. Players pick a mountain, a ride and a time of day, then race five rivals through the gates to a frozen lake at the bottom.

### Key Features

- Four mountains: Himrekha, Everest, Matterhorn and Fuji
- Five rides that handle differently: skis, snowboard, snow bike, sled and snowmobile
- Three kinds of light: Sunlight, Day and neon Night
- Races against five computer rivals
- A character you shape yourself or build from your own photo
- Photo processing on the player’s own device, with no upload
- Player-made profile, outfits, pets and awards
- Tricks, jumps and a Flow boost
- Original music for every kind of light
- Touch controls for phones and keyboard controls for computers
- Offline play once installed
- Live races with friends, chat and shared rankings in the online version

### System Architecture

The game code is plain JavaScript in 15 modules. It calculates every movement itself, then hands the scene to three.js, which draws it on the graphics card through WebGL.

**Player Input → Ride Physics → Race Logic → 3D Scene → Lighting & Effects → Screen**

#### Main Modules

| Module | Functionality |
| --- | --- |
| Race | Runs the physics, gates, computer rivals, timing and camera |
| World | Builds the sky, snow, forest, lift, village and lake |
| Skier | Shapes the body, poses it on each ride and moves the clothes |
| Photo | Finds a face in a photo and fits it onto the character |
| Picture | Adds reflections, fog, glow and colour to every frame |
| Profile and vault | Keeps each player’s own profile, outfits, pets and awards |

### Algorithms & Techniques

- Signed Distance Fields for sculpting the skier and pets
- Inverse Kinematics (IK) for body poses on each ride
- Verlet Integration for scarves and capes
- 68-Point Facial Landmark Detection for photo characters
- Thin Plate Spline Fitting to wrap a photo onto the 3D face
- Water Droplet and Thermal Erosion for natural mountain shapes
- Screen-Space Reflections on wet snow
- Volumetric Fog, Bloom and Colour Grading
- Automatic Quality Control for slower devices

### Technology Stack

| Category | Technologies |
| --- | --- |
| Programming Language | JavaScript (ES modules), no framework |
| 3D Graphics | three.js, WebGL, GLSL shaders |
| Interface | HTML, CSS |
| Face Detection | face-api, MediaPipe face model |
| Mountain Generation | Python, NumPy, SciPy, OpenCV, C |
| Music | Python, FFmpeg |
| Online Play | Claude artifacts |
| Android App | Java, WebView |
| Testing | Playwright |
| AI Assistance | Claude by Anthropic |

### Game World

- 4 mountains, modelled by hand on the real peaks
- A 2.7 km race on every mountain, with about 40 gates
- 5 rides, from skis to a snowmobile
- 7 outfits, including Kantha Stitch and Snowline Wanderer
- 4 pets: a husky, a fox, a snow leopard and a penguin
- 11 awards to earn
- 4 original pieces of music

### Technologies Used

`JavaScript` `three.js` `WebGL` `GLSL` `HTML` `CSS` `Python` `NumPy` `C` `Java` `face-api` `Playwright`

### Project Objective

To show that a detailed 3D game can run from a simple web link, without a game engine or a large download. The project brings computer graphics, physics simulation, sound and on-device face detection together in one playable game.

### Play the Game

- **Play online:** [Himrekha, live version](https://claude.ai/artifact/PPZDuVLKQYBh8CUxNe9iBk)
- **Platforms:** Web browser on computer and phone, Android app
- **Players:** Solo against five rivals, or live with friends
- **Team:** EWU Innovators
- **Institution:** East West University
- **Category:** 3D Browser Game
