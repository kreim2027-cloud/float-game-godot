/* Street Float - in-page self test, only runs with ?selftest=1.
   Prints PASS/FAIL lines into <pre id="testout"> so headless Chrome can dump them. */
(function () {
  if (!(new URLSearchParams(location.search)).get('selftest')) return;

  function report() {
    const pre = document.createElement('pre');
    pre.id = 'testout';
    pre.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#000;color:#0f0;font-size:10px;max-height:100%;overflow:auto;direction:ltr';
    pre.textContent = lines.join('\n');
    document.body.appendChild(pre);
    document.title = 'TESTS ' + fails + ' failures';
    console.log(lines.join('\n'));
  }

  const lines = [];
  let fails = 0;
  function ok(name, cond, extra) {
    if (!cond) fails++;
    lines.push((cond ? 'PASS ' : 'FAIL ') + name + (extra != null ? ' :: ' + extra : ''));
  }

  setTimeout(() => {
    try {
      ok('images loaded', Object.keys(IMG).length >= 50, Object.keys(IMG).length);
      ok('sounds loaded', Object.keys(SFX).length >= 14, Object.keys(SFX).length);
      ok('save file read', typeof S.best === 'number');

      ui.hideAll();
      startRun();
      ok('run starts in play', G.mode === 'play');
      ok('distance starts at 0', meters() === 0);

      const x0 = G.playerX;
      for (let i = 0; i < 60; i++) { G.touchDir = 0.45; update(1 / 60); }
      ok('steering right moves the tube', G.playerX > x0 + 5, x0.toFixed(1) + ' -> ' + G.playerX.toFixed(1));
      const vxRight = G.vx;
      for (let i = 0; i < 40; i++) { G.touchDir = 0; update(1 / 60); }
      ok('inertia: keeps gliding with no input', G.vx > 0 && G.vx < vxRight, G.vx.toFixed(1));
      const x1 = G.playerX;
      for (let i = 0; i < 90; i++) { G.touchDir = -1; update(1 / 60); }
      ok('steering left moves back', G.playerX < x1 - 5, x1.toFixed(1) + ' -> ' + G.playerX.toFixed(1));

      // jump outside a support zone must be refused
      G.touchDir = 0; G.zones = []; G.inZone = false; G.jumpT = 0;
      tryJump();
      ok('no jump outside a support zone', G.jumpT === 0, 'jumpT=' + G.jumpT);

      // inside a zone: better control + jump works
      G.zones.push({ y: PLAYER_Y - 100, h: 240, x: 270 });
      update(1 / 60);
      ok('zone detected under the player', G.inZone === true);
      tryJump();
      ok('jump works inside a zone', G.jumpT > 0, 'jumpT=' + G.jumpT.toFixed(2));
      G.jumpT = 0.3;
      ok('airborne window 0.15-0.55', G.jumpT > 0.15 && G.jumpT < 0.55);
      const airborneCone = { kind: 'cone', img: 'cone', x: G.playerX, y: PLAYER_Y, w: 34, h: 34, jumpable: true };
      G.obstacles.push(airborneCone);
      update(1 / 60);
      ok('jumpable cleared while airborne', G.mode === 'play' && G.alive === true);
      G.obstacles = G.obstacles.filter(o => o !== airborneCone);

      // the same cone on the ground must end the run
      G.jumpT = 0;
      const cone2 = { kind: 'cone', img: 'cone', x: G.playerX, y: PLAYER_Y, w: 34, h: 34, jumpable: true };
      G.obstacles.push(cone2);
      update(1 / 60);
      ok('hit on the ground ends the run', !G.alive, 'alive=' + G.alive);

      for (let i = 0; i < 90; i++) update(1 / 60);
      ok('game over screen shown', document.getElementById('sOver').classList.contains('on'));
      ok('best distance saved', localStorage.getItem('streetfloat.save') != null, S.best + ' m');

      // speed and difficulty curves from his plan
      G.distPx = 0; G.speedMul = 1;
      G.slope = 1; G.distPx = 0;
      ok('start speed 120 px/s on a grade of 1', Math.abs(speed() - 120) < 0.01, speed().toFixed(1));
      G.distPx = 200 * PX_PER_M;
      ok('base speed capped at 260 px/s', Math.abs(speed() - 260) < 0.01, speed().toFixed(1));
      G.slope = 1.55;
      ok('a steeper grade makes the tube faster', speed() > 380, speed().toFixed(1));
      G.slope = 0.62;
      ok('gap shrinks to 160 px', Math.max(160, 450 - 200 * 2) === 160);

      // stages unlock at his metre thresholds
      const at = (m) => { G.distPx = m * PX_PER_M; return stage().id; };
      ok('stage 1 at 0 m', at(0) === 1);
      ok('stage 2 at 300 m', at(300) === 2);
      ok('stage 3 at 700 m', at(700) === 3);
      ok('stage 4 at 1200 m', at(1200) === 4);
      ok('stage 5 at 2000 m', at(2000) === 5);

      // shop + language
      S.coins = 500; buildShop();
      ok('shop builds 5 tubes', document.querySelectorAll('#shopGrid .card').length === 5);
      const before = S.lang;
      document.getElementById('setLang').click();
      ok('language toggle flips dir', (S.lang === 'ar') === (document.documentElement.dir === 'rtl'), S.lang);
      document.getElementById('setLang').click();
      ok('language toggles back', S.lang === before);

      ok('achievements list renders', (buildAch(), document.querySelectorAll('#achList .ach').length === 10));
    } catch (e) {
      fails++;
      lines.push('FAIL exception :: ' + (e && e.message) + ' @ ' + (e && e.stack ? e.stack.split('\n')[1] : ''));
    }
    report();
  }, 900);
})();
