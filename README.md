# Karakoram Snow Rally

### [Play it in your browser](https://thedevharis.github.io/karakoram-snow-rally/)

A snow rally game that runs in the browser, built with [Three.js](https://threejs.org) and AI. Race a truck-art 4x4 against three rivals over 3 km of snow and a frozen lake, and switch each of the 12 graphics techniques on or off while you drive.

Made by **Muhammad Haris**: [thedevharis.com](https://thedevharis.com) · [LinkedIn](https://www.linkedin.com/in/thedevharis/) · [Instagram](https://www.instagram.com/thedevharis/) · [Fiverr](https://www.fiverr.com/thedevharis)

| All 12 techniques off | All 12 techniques on |
|---|---|
| ![The game with flat colours and cone trees](docs/before.jpg) | ![The same game with snow, low sun and long shadows](docs/after.jpg) |

## Play it on your computer

You need [Node.js](https://nodejs.org) 20.19 or newer.

```bash
git clone https://github.com/thedevharis/karakoram-snow-rally.git
cd karakoram-snow-rally
npm install
npm run dev
```

Then open http://127.0.0.1:3250.

| Key | What it does |
|---|---|
| W A S D or arrow keys | Drive |
| Space | Brake |
| G | Open the graphics panel |
| M | Mute |

On a phone, use the buttons on the screen.

## The 12 prompts

These prompts work with any AI coding tool on a Three.js scene. Start with a plain scene that has a road, a car and some trees. Then paste the prompts one at a time, and check the picture after each one before you go on.

**Starting prompt**
> Build a Three.js chase-camera driving scene: a winding road through a snowy valley, a boxy 4x4, cone-shaped trees and simple rocks. Use plain flat colours. Put each later visual effect behind its own on/off value from 0 to 1 so I can compare before and after.

1. **Procedural noise**
> Replace the flat ground colour with layered noise at three scales. Use it to vary the snow colour, shape the snowbanks, mark tyre ruts on the road, expose rock on steep slopes, and put patchy snow low down on the car. Swap the cone trees for pines made of snow-covered branch cards.

2. **Normal maps**
> Generate a tileable normal map in code for tyre ruts with a chevron tread, and a second one for snow grain. Blend both into the ground normals. Fade them out between 60 and 170 metres so the distance doesn't shimmer.

3. **Roughness maps**
> Give each surface its own roughness: loose snow 0.92, packed ruts about 0.35, lake ice about 0.1, tyres 0.85, car paint 0.28. Where snow sits on the paint, make it rough again.

4. **Ambient occlusion**
> Add screen-space ambient occlusion from the depth buffer with a radius of about 0.9 metres, then blur it without crossing depth edges. Darken the inside of the trees and add a soft contact shadow under each car. Keep it subtle on snow.

5. **HDR sky light**
> Write a sky shader with a low golden sun, warm horizon, deep blue top and noise clouds, using brightness values above 1. Turn it into an environment map and light the whole scene with it. Put the sun ahead of the car, about 9 degrees above the horizon.

6. **Soft shadows**
> Add a shadow-casting sun with a 2048 shadow map that follows the car and is soft at the edges. Snap it to whole steps so shadows don't crawl. Long tree shadows should fall across the road.

7. **Planar reflections**
> Add a frozen lake. Render the scene again from a camera mirrored below the ice, and show that image on the ice. Make it stronger at shallow angles, bend it slightly with noise, and hide it where snow has drifted.

8. **Subsurface scattering**
> Make snow glow when the sun is behind it: a warm orange where I look towards the sun, a faint blue at the edges of snowbanks. Reduce it in shadow. Add tiny sparkles close to the camera.

9. **Snow particles**
> Make the tyres throw powder. Give it soft noisy edges, gravity and drag, and let it glow when the sun is behind it. Throw more when the car slides. Add light snowfall around the camera.

10. **Volumetric light**
> Add sunbeams by blurring the bright sky outwards from the sun and letting trees and mountains block it. Add faint cone-shaped beams to the headlights. Don't wash out the picture.

11. **Motion blur**
> Work out each pixel's movement from the depth buffer and the last camera position, then blur along it. Keep the cars sharp so only the world streaks past.

12. **Colour grading**
> Finish with filmic tone mapping, slightly cool shadows, warm highlights, more contrast, a light bloom, a soft vignette and a little film grain. The snow must keep its detail.

## What is in the code

| File | What it does |
|---|---|
| `src/world.js` | Road, terrain, trees, rocks, mountains and sky |
| `src/car.js` | The 4x4, its truck art, headlight beams and snow spray |
| `src/engine.js` | Driving, rivals, camera, light, shadows and the lake reflection |
| `src/post.js` | Ambient occlusion, sunbeams, motion blur and colour grading |
| `src/main.js` | The game: menu, controls, race and sound |
| `src/reel.js` | Records a vertical video of the 12 steps (`npm run reel`, needs Google Chrome) |

The models, textures and in-game sound are all made in code. The font is [Onest](https://fonts.google.com/specimen/Onest), and the video's voice was made with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M).

## Need a website or a web app?

I build websites and software for businesses. See my work at [thedevharis.com](https://thedevharis.com) or write to hello@thedevharis.com.
