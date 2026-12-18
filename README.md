# Wakebraid · 折潮竞速

**[Play in your browser · 在线开赛](https://lihuad421.github.io/Wakebraid/)**　 /　[Download the offline game](https://github.com/Lihuad421/Wakebraid/raw/refs/heads/main/index.html)　 /　[中文说明](#驾驶指南)

On lap one, you draw a racing line. On lap two, it comes back as a pair of luminous threads on the water. Follow the strip to accelerate, or cut across it and fire a surge at the intersection. The best line through the next gate may be the one you drew a minute ago.

![In-game racing footage from Solar Bay and Northlight](lap.svg)

*In-engine capture with a simulation pilot. Single player with local AI and asynchronous ghost challenges.*

## First run

Pick **Quick race**. Acceleration is automatic. Follow the blue trails of other boats for charge. Spend 35 charge to surge. Trigger it inside your own twin ribbon to tie a **knot**. Catch an opponent’s wake at the same time and the knot pays 240 points instead of 155.

| Action | Keyboard | Standard controller |
|---|---|---|
| Steer | A / D or ← / → | Left stick or D-pad |
| Carve for tighter turns and charge | Hold Shift while steering | X |
| Surge | Space, W or ↑ | A or right trigger |
| Brake | S or ↓ | B or left trigger |
| Pause | Esc or P | Menu |
| Change chase camera | C | Camera button on screen |

Touch controls appear on phones. Turn your device sideways for a wider view. **Settings → Graphics → Light** turns off the reflection pass. Turning on reduced motion limits camera roll, speed effects and spray.

### What to chase

- **World tour** spans 12 events across eight circuits. Race seven rivals, set a time, count knots, or survive a two-boat cut at the end of each nonfinal lap. Three rail or hazard hits cap your result at two stars. Six cap it at one.
- **Race lab** lets you mix directions, modes and lap counts. Enter a one-to-eight-digit route code for a repeatable open-water course. The daily run uses the UTC date and the Kestrel hull.
- **Dry dock** has four hydrofoils with different acceleration, grip, steering and surge response. Spin the platform to inspect each hull and choose one of eight liveries.
- **Replay** lets you scrub, slow down, switch between five cameras, and save a still without the HUD.

| Emerald Keys · lap two | Cinder Sound · early sprint |
|---|---|
| ![A Halberd approaching an echo in green water](shoals.svg) | ![Racing across the strait under evening light](cinder.svg) |

### Race a friend

Finish a **Time trial**, then choose **Export**. Share the resulting `.wbr` file yourself. Your friend can open **Race lab → Load a challenge**. The file contains the course, hull, steering assist and run-length encoded controls. The game reconstructs the ghost locally at 60 simulation steps per second. It calculates the target time itself.

This is a friendly challenge format. It does not authenticate who drove a run. No accounts, server or live multiplayer are involved. Progress is local to each browser and origin. The game keeps up to nine time trial ghosts and retains numerical records separately.

## 驾驶指南

第一圈先把路线跑顺。第二圈水面上会浮现自己上一圈留下的双线回声带。沿着它行驶可以获得额外速度。储能达到 35 后，在带内主动加速就能完成一次织流。同时叠上对手的蓝色尾流，还能拿到额外积分。

- **上手**　A / D 或方向键控制转向，空格加速，按住 Shift 转向可以压弯蓄能，S 制动，C 切换镜头，P 或 Esc 暂停。触屏设备建议横向游玩。
- **认路**　蓝色箭头推进，橙色跳台起飞，金环补能。穿过黄绿色门，避开红色浮标和拦流板。计时赛可以和自己的最佳幽灵艇竞速。
- **挑战**　在世界巡回赛中逐站晋级。自定义赛事支持正反向、不同对手难度和航线码。每日航线按世界时零点更换。
- **分享**　在计时赛结算页导出 `.wbr`，朋友可在「自定义赛事」导入并挑战同一条路线。文件只记录驾驶操作和比赛参数，不含账号信息。回放界面还能导出无界面截图。
- **离线运行**　下载仓库压缩包并解压，双击 `index.html` 即可。建议使用支持 WebGL 2 的现代浏览器。若本地文件的存档受浏览器限制，可使用下面的本地服务器。

## Build and test

Use Node.js 22.18+ or 24. No toolkit is needed to play the checked-in HTML.

```sh
npm ci
npm run verify
npm start
```

Open [localhost on port 4471](http://127.0.0.1:4471/). `npm run verify` runs strict TypeScript checks, simulation tests and a reproducible single-file build. The optional `npm run test:browser` runs an entire time trial, replay, download and ghost reimport in installed Chrome. For Edge set the `BROWSER` environment variable to `msedge`.

| Module | Responsibility |
|---|---|
| [courses.ts](courses.ts) | Arc-length sampling, Frenet frames, route seeds and tour schedule |
| [race.ts](race.ts) | Fixed-step motion, energy, gate crossings, pilot decisions, cut rules and echo recording |
| [relay.ts](relay.ts) | Bounded input tape validation, replay reconstruction and time deltas |
| [shipyard.ts](shipyard.ts), [forge.ts](forge.ts) | Section lofting, hydrofoils, intakes, turbines, cockpit and paintwork |
| [ocean.ts](ocean.ts), [surfaces.ts](surfaces.ts) | Reflected camera pass, water, sky and procedural facades |
| [coast.ts](coast.ts), [landmarks.ts](landmarks.ts), [viewport.ts](viewport.ts) | Scenery, camera rig, wake ribbons and instanced spray |
| [synth.ts](synth.ts) | Original Web Audio engine, effects, drums and layered score |
| [main.ts](main.ts), [menus.ts](menus.ts), [hud.ts](hud.ts), [logbook.ts](logbook.ts) | Game states, bilingual interface, instrumentation and local storage |

Changes to the driving model should update the challenge format version if they change replay outcomes. The steering model is an arcade approximation along a course frame. It does not simulate open-ocean fluid dynamics.

## Credits and license

The game code, procedural models, course layouts, music and project artwork are released under [MIT](LICENSE). The title illustration was generated for this project with OpenAI's built-in image tool. [Art notes and prompt](art-notes.md). The racing imagery here comes from the game itself.

The build bundles Three.js, Exo 2 and JetBrains Mono. Their licenses are included in [THIRD-PARTY.txt](THIRD-PARTY.txt) and in the offline build.
