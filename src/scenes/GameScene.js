import Hamster from "../objects/Hamster.js";
import Platform from "../objects/Platform.js";
import Background, { skyClimbFor } from "../objects/Background.js";
import Snowfall from "../objects/Snowfall.js";
import { smoothTextures } from "../ui/artLayout.js";
import { addCoins } from "../economy/coins.js";
import { addJumps, getProgress, selectedLocation } from "../economy/progress.js";
import { smoothEconomyArt } from "../ui/economyArt.js";
import { loseLife } from "../lives/lives.js";
import digitsPngUrl from "../assets/font/digits.png";
import digitsXmlUrl from "../assets/font/digits.xml?url";
import perfectUrl from "../assets/font/perfect.png";
import goodUrl from "../assets/font/good.png";
import badUrl from "../assets/font/bad.png";
import missUrl from "../assets/font/miss.png";
import tooLateUrl from "../assets/font/too-late.png";
import ouchUrl from "../assets/font/ouch.png";
import jumpedOverUrl from "../assets/font/jumped-over.png";
import tapToJumpUrl from "../assets/font/tap-to-jump.png";
import {
  WIDTH,
  HEIGHT,
  CENTER_X,
  CHAR_Y,
  PLATFORM_WIDTH,
  PLATFORM_HEIGHT,
  SHRINK_START,
  SHRINK_WINDOW,
  SHRINK_MIN_GAP,
  SHRINK_SMALL,
  SHRINK_FIXED_SLOTS,
  SHRINK_LARGE,
  SHRINK_LARGE_FROM,
  NARROW_SLOW_FROM,
  NARROW_SLOW_FIRST,
  NARROW_SLOW_STEP,
  EVIL_HIT_WIDTH,
  EVIL_HIT_HEIGHT,
  HAMSTER_BODY_HALF_W,
  EVIL_SPEED_MULTIPLIER,
  EVIL_MAX_SPEED,
  lookFor,
  FALL_SPEED_X,
  CAMERA_SMOOTH_TIME,
  START_GROUND_GAP,
  DIFFICULTY_START,
  SPEED_INCREASE_PER_PLATFORM,
  MAX_SPEED_MULTIPLIER,
  PERFECT_ZONE,
  GOOD_ZONE,
  SAFE_LANDING_ZONE,
  MAX_STABILITY,
  STABILITY_START_PLATFORM,
  STABILITY_PERFECT_BONUS,
  STABILITY_GOOD_PENALTY,
  STABILITY_BAD_PENALTY,
  MAX_SWAY,
  SWAY_BEND_BLOCKS,
  BEST_SCORE_KEY,
  COINS_PER_GRADE,
  SESSIONS_KEY,
  fitCamera,
} from "../config.js";
import { tuning } from "../debug/DebugPanel.js";
import JumpTutorial, { FADER_ALPHA, TUTORIAL_HINTS } from "../tutorial/JumpTutorial.js";

const LANDING_PREP_DURATION = 100;
const LANDING_HOLD_DURATION = 100;
const BLOCK_SETTLE_DURATION = 120; // ms, a landed block tilts into the tower's bend

// The tower starts low, standing on the meadow path; the view only starts
// following it once its top climbs to CHAR_Y.
const START_DROP_BLOCKS = Math.max(
  0,
  Math.floor((HEIGHT - START_GROUND_GAP - PLATFORM_HEIGHT - CHAR_Y) / PLATFORM_HEIGHT),
);

// Popup words and score digits are drawn art (src/assets/font, built by
// scripts/build_font.py): grade -> image file.
const GRADES = {
  perfect: perfectUrl,
  good: goodUrl,
  bad: badUrl,
  miss: missUrl,
  late: tooLateUrl,
  dodged: jumpedOverUrl,
  bitten: ouchUrl,
};
// on-screen sizes match the Arial text these replaced: score 48 px, popups 24 px
const SCORE_SCALE = 0.33; // digits art is ~114 px tall
const GRADE_SCALE = 0.21; // capitals in the word art are ~98 px tall
const gradeKey = (grade) => `grade_${grade}`;

export default class GameScene extends Phaser.Scene {
  constructor() {
    super("Game");
  }

  static preload(scene) {
    scene.load.bitmapFont("digits", digitsPngUrl, digitsXmlUrl);
    scene.load.image("tap_to_jump", tapToJumpUrl);
    Object.entries(GRADES).forEach(([grade, url]) =>
      scene.load.image(gradeKey(grade), url),
    );
    JumpTutorial.preload(scene);
  }

  create() {
    fitCamera(this);
    smoothTextures(this, [
      "digits",
      ...Object.values(TUTORIAL_HINTS),
      ...Object.keys(GRADES).map(gradeKey),
    ]);
    this.look = lookFor(selectedLocation()); // sky pace and platform skins
    this.sky = new Background(this);
    this.snow = this.look.snow && new Snowfall(this, this.look.snow); // over the sky, under the tower

    this.score = 0;
    this.busy = false;
    this.airborne = false;
    this.gameOver = false;
    this.stability = MAX_STABILITY;
    this.topY = CHAR_Y; // world-local y of the topmost tower block
    this.swayAmplitude = 0; // px at the top, eases toward the target set by stability
    this.swayTarget = 0;
    this.swayPhase = 0;
    this.swayOffset = 0; // target x shift of the top block, swings with the sway
    this.swayShift = 0; // actual x shift of the top block in the bent tower
    this.lastShrinkAt = -Infinity; // number of the last special platform
    this.nextShrinkAt = SHRINK_START; // the first special ones are fixed, see config

    // world scrolls down as the tower grows; tower holds landed blocks + hamster.
    // The tower stands on the meadow at the bottom of the sky picture.
    this.cameraTarget = this.cameraYFor(0);
    this.world = this.add.container(0, this.cameraTarget);
    this.climbTarget = 0;
    this.collapsed = false;
    this.jumpState = null; // set while the hamster is in the air after a tap
    this.passingEvils = []; // dodged evil platforms still sliding off-screen
    this.narrowSlots = 0; // special slots so far, to alternate narrow/evil
    this.narrowCount = 0; // narrow (not evil) platforms so far
    this.fallState = null; // set while the hamster tumbles off the tower
    this.tower = this.add.container(0, 0);
    this.world.add(this.tower);

    const startPlatform = new Platform(this, CHAR_Y, 0, CENTER_X, PLATFORM_WIDTH, this.platformSkinFor(1));
    startPlatform.baseX = CENTER_X;
    startPlatform.baseY = startPlatform.y;
    this.tower.add(startPlatform);
    this.blocks = [startPlatform]; // bottom to top

    this.hamster = new Hamster(this, CENTER_X, CHAR_Y - tuning.hamsterOffsetY);
    this.hamster.setSpriteSize(tuning.hamsterSize);
    this.tower.add(this.hamster);

    this.scoreText = this.add
      .bitmapText(WIDTH / 2, 60, "digits", "0")
      .setOrigin(0.5)
      .setLetterSpacing(-6)
      .setScale(SCORE_SCALE);

    // No lives or coins badges while playing: the game over popup shows them.
    // Progress toward the next location as of this game's start, for that popup.
    smoothEconomyArt(this);
    this.progressStart = getProgress();
    this.coinsEarned = 0;

    // The first platform, the first narrow one and the first evil one are taught:
    // the game pauses at the perfect moment (see checkTutorial) and the tap
    // resumes it — unless the player taps on that platform before the moment.
    this.tutorialsLeft = new Set(Object.keys(TUTORIAL_HINTS));
    this.tutorialKind = null; // kind waiting for the current platform's moment
    this.tutorialPaused = false;
    this.tutorial = null;

    this.spawnNextPlatform();

    this.input.on("pointerdown", this.handleTap, this);
  }

  currentSpeed() {
    const extra = Math.max(0, this.score - DIFFICULTY_START);
    const multiplier = Math.min(
      1 + extra * SPEED_INCREASE_PER_PLATFORM,
      MAX_SPEED_MULTIPLIER,
    );
    return tuning.platformSpeed * multiplier;
  }

  // world.y with `blocks` landed: the tower stays where it stands until its top
  // reaches CHAR_Y, then the view moves up one block per block.
  cameraYFor(blocks) {
    return Math.max(blocks, START_DROP_BLOCKS) * PLATFORM_HEIGHT;
  }

  // Sky scroll with `blocks` landed: still while the view is still, so the
  // tower stays planted on the meadow.
  climbFor(blocks) {
    return skyClimbFor(Math.max(0, blocks - START_DROP_BLOCKS), this.look.skyKeyframes);
  }

  // Where the hamster's feet are: on the tower's axis at the top, which sways
  // (swayShift). Landings and hits are judged right here, where it is drawn.
  hamsterWorldX() {
    return CENTER_X + this.swayShift;
  }

  // Random special platform inside the window that starts at windowStart,
  // at least SHRINK_MIN_GAP after the previous one.
  pickShrinkAt(windowStart) {
    const min = Math.max(windowStart, this.lastShrinkAt + SHRINK_MIN_GAP);
    const max = windowStart + SHRINK_WINDOW - 1;
    return Phaser.Math.Between(min, max);
  }

  // Is the platform with the given number (1 = first one to jump on) special?
  // If so, schedules the next special one: at the start of the next window while
  // the fixed (tutorial) slots last, then anywhere in it.
  isSpecialSlot(number) {
    if (number !== this.nextShrinkAt) return false;

    this.lastShrinkAt = number;
    const windowStart =
      SHRINK_START +
      (Math.floor((number - SHRINK_START) / SHRINK_WINDOW) + 1) * SHRINK_WINDOW;
    this.nextShrinkAt =
      this.narrowSlots + 1 < SHRINK_FIXED_SLOTS ? windowStart : this.pickShrinkAt(windowStart);
    return true;
  }

  platformSkinFor(number) {
    const zones = this.look.platformSkins;
    const zone = zones.findLast(({ fromPlatform }) => number >= fromPlatform);
    return (zone ?? zones[0]).skin;
  }

  spawnNextPlatform() {
    const number = this.score + 1;
    let width = PLATFORM_WIDTH;
    let evil = false;
    let speed = this.currentSpeed();
    if (this.isSpecialSlot(number)) {
      // special slots alternate: narrow, evil, narrow, evil… (evil is always 64 px)
      evil = this.narrowSlots % 2 === 1;
      this.narrowSlots += 1;
      if (evil) {
        width = Math.round(PLATFORM_WIDTH * (1 - SHRINK_LARGE));
        speed = Math.min(speed * EVIL_SPEED_MULTIPLIER, EVIL_MAX_SPEED);
      } else {
        this.narrowCount += 1;
        const shrink = this.narrowCount >= SHRINK_LARGE_FROM ? SHRINK_LARGE : SHRINK_SMALL;
        width = Math.round(PLATFORM_WIDTH * (1 - shrink));
        if (this.narrowCount >= NARROW_SLOW_FROM) {
          // 70%, 80%, 90%, then the usual speed
          const share = NARROW_SLOW_FIRST + NARROW_SLOW_STEP * (this.narrowCount - NARROW_SLOW_FROM);
          speed *= Math.min(1, share);
        }
      }
    }
    this.nextPlatform = new Platform(
      this,
      this.topY - PLATFORM_HEIGHT,
      speed,
      null,
      width,
      evil ? "evil" : this.platformSkinFor(number),
    );
    // in the tower, just under the hamster: drawn over the blocks below it
    this.tower.addAt(this.nextPlatform, this.tower.getIndex(this.hamster));

    const kind =
      number === 1 ? "first" : evil ? "evil" : width < PLATFORM_WIDTH ? "narrow" : null;
    if (kind && this.tutorialsLeft.has(kind)) {
      this.tutorialsLeft.delete(kind); // shown or skipped, it doesn't come back
      this.tutorialKind = kind;
    }
  }

  // The hop is plain ballistics: it peaks jumpHeight above the tower top and
  // comes down to the next block's level after jumpDuration. Passing that level
  // it either lands on the platform, falls off past one that has already gone by
  // ("Too late!"), or — tapped before the platform arrived — drops back onto the
  // tower top and may jump again.
  handleTap() {
    if (this.busy || this.gameOver) return;
    // a tap before the tutorial's moment means the player needs no tutorial
    const tutorialJump = this.tutorialPaused;
    if (tutorialJump) this.endTutorial();
    else this.tutorialKind = null;
    this.busy = true;
    this.airborne = true;

    const up = tuning.jumpHeight;
    const down = up - PLATFORM_HEIGHT;
    const t = tuning.jumpDuration / 1000;
    const gravity = (2 * (Math.sqrt(up) + Math.sqrt(down)) ** 2) / (t * t);
    this.jumpState = {
      gravity,
      vy: -Math.sqrt(2 * gravity * up),
      standY: this.hamster.y,
      blockY: this.hamster.y - PLATFORM_HEIGHT,
      passedBlock: false,
      landPose: false,
      tutorial: tutorialJump, // always lands dead centre / clears the evil one
    };
    this.hamster.jump();
  }

  updateJump(dt) {
    const jump = this.jumpState;
    const hamster = this.hamster;
    jump.vy += jump.gravity * dt;
    hamster.y += jump.vy * dt;

    if (this.nextPlatform.evil && !jump.tutorial && this.evilHits(this.nextPlatform)) {
      this.endJump();
      this.onBitten(this.nextPlatform, jump.vy);
      return;
    }

    // brace for landing a moment before touching down
    const prep = LANDING_PREP_DURATION / 1000;
    const target = jump.passedBlock ? jump.standY : jump.blockY;
    if (!jump.landPose && jump.vy > 0 && target - hamster.y <= jump.vy * prep) {
      jump.landPose = true;
      hamster.land();
    }

    if (!jump.passedBlock && jump.vy > 0 && hamster.y >= jump.blockY) {
      jump.passedBlock = true;
      const platform = this.nextPlatform;
      if (platform.evil) return; // never landed on: the hamster comes back down to the tower
      if (jump.tutorial) platform.x = this.hamsterWorldX(); // absorbs frame-timing drift
      const offset = platform.offsetRatio(this.hamsterWorldX());

      if (offset <= SAFE_LANDING_ZONE) {
        hamster.y = jump.blockY;
        this.endJump();
        const grade =
          offset <= PERFECT_ZONE ? "perfect" : offset <= GOOD_ZONE ? "good" : "bad";
        this.onJumpSuccess(platform, grade);
      } else if (platform.pastCenter(this.hamsterWorldX())) {
        // overshot: it keeps falling right away, no pause
        this.endJump();
        this.showFeedback("late");
        this.fall(platform.direction, jump.vy);
      }
      return;
    }

    if (jump.passedBlock && hamster.y >= jump.standY) {
      // jumped before the platform came: back on the tower top, free to jump again
      hamster.y = jump.standY;
      this.endJump();
      hamster.stand();
      this.busy = false;
    }
  }

  endJump() {
    this.jumpState = null;
    this.airborne = false;
  }

  onJumpSuccess(platform, grade) {
    platform.freeze();
    // the block becomes the tower's new top, keeping its on-screen position
    // and starting flat (it tilts into the bend over BLOCK_SETTLE_DURATION)
    platform.baseX = platform.x - this.swayShift;
    platform.baseY = platform.y;
    platform.bendTan = 0;
    this.blocks.push(platform);
    this.topY = platform.y;

    this.score += 1;
    addJumps(1);
    const coins = COINS_PER_GRADE[grade] ?? 0;
    if (coins > 0) {
      addCoins(coins);
      this.coinsEarned += coins;
      this.showCoinReward(platform, coins);
    }

    if (this.score > STABILITY_START_PLATFORM) {
      if (grade === "perfect") {
        this.stability = Math.min(
          MAX_STABILITY,
          this.stability + STABILITY_PERFECT_BONUS,
        );
      } else if (grade === "good") {
        this.stability -= STABILITY_GOOD_PENALTY;
      } else {
        this.stability -= STABILITY_BAD_PENALTY;
      }
    }

    this.scoreText.setText(String(this.score));
    this.tweens.killTweensOf(this.scoreText);
    this.scoreText.setScale(SCORE_SCALE * 1.2);
    this.tweens.add({
      targets: this.scoreText,
      scale: SCORE_SCALE,
      duration: 180,
      ease: "Back.easeOut",
    });
    this.showFeedback(grade);

    if (this.stability <= 0) {
      this.stability = 0;
      this.onTowerCollapse();
      return;
    }

    this.updateSway();

    // the view and the sky glide up after the tower (see updateCamera)
    this.cameraTarget = this.cameraYFor(this.score);
    this.climbTarget = this.climbFor(this.score);

    this.time.delayedCall(LANDING_HOLD_DURATION, () => {
      this.hamster.stand();
      this.busy = false;
      this.spawnNextPlatform();
    });
  }

  // Lower stability → wider, faster sway.
  updateSway() {
    this.swayTarget =
      ((MAX_STABILITY - this.stability) / MAX_STABILITY) * MAX_SWAY;
  }

  // The tower bends from a fixed base like a chain: each of the top
  // SWAY_BEND_BLOCKS blocks tilts a little more than the one below it and sits
  // right on that block's top face, so blocks never slide over each other.
  // The tilts add up to swayOffset at the top; lower blocks stay still and flat.
  // The bend runs along the tower's axis (CENTER_X at the base); a block that sits
  // off the axis turns with it like part of one rigid piece, rising on one side
  // and dropping on the other, instead of spinning about its own middle.
  applySway(delta) {
    this.swayAmplitude +=
      (this.swayTarget - this.swayAmplitude) * Math.min(1, delta / 300);

    // stronger sway also swings faster: 1100 ms → 600 ms per side
    const halfPeriod = 1100 - (this.swayAmplitude / MAX_SWAY) * 500;
    this.swayPhase += (delta / halfPeriod) * Math.PI;
    this.swayOffset = Math.sin(this.swayPhase) * this.swayAmplitude;

    const topIndex = this.blocks.length - 1;
    const bendBlocks = Math.min(topIndex, SWAY_BEND_BLOCKS);
    const pivot = topIndex - bendBlocks; // highest block that stays still
    const settle = Math.min(1, delta / BLOCK_SETTLE_DURATION);
    // a short tower bends less, so no block ever tilts more than in a full-height
    // bend (the top block's tilt goes as (2n-1)/n² for n bending blocks)
    const tiltShare = (n) => (n > 0 ? (2 * n - 1) / (n * n) : 0);
    const reach = bendBlocks > 0 ? Math.min(1, tiltShare(SWAY_BEND_BLOCKS) / tiltShare(bendBlocks)) : 0;
    const offset = this.swayOffset * reach;

    let shift = 0;
    this.blocks.forEach((block, i) => {
      // tilt as a slope (dx per block height); odd steps 1, 3, 5… sum to n², so
      // the top lands exactly on swayOffset and the bend reads as a smooth curve
      const j = i - pivot;
      const target =
        j > 0
          ? (offset * (2 * j - 1)) /
            (bendBlocks * bendBlocks * PLATFORM_HEIGHT)
          : 0;
      block.bendTan = (block.bendTan ?? 0) + (target - (block.bendTan ?? 0)) * settle;

      if (i > 0) shift += PLATFORM_HEIGHT * block.bendTan; // the axis, stacked along the tilt
      const angle = Math.atan(block.bendTan);
      const off = block.baseX - CENTER_X; // where the block sits across the axis
      block.x = CENTER_X + shift + off * Math.cos(angle);
      block.y = block.baseY + off * Math.sin(angle);
      block.rotation = angle;
    });
    this.swayShift = shift;

    // the hamster stands on the top block and leans with it
    const topTan = this.blocks[topIndex].bendTan;
    this.hamster.x = CENTER_X + shift + tuning.hamsterOffsetY * topTan;
    this.hamster.rotation = Math.atan(topTan);
  }

  showFeedback(grade) {
    const y = this.topY + this.cameraTarget - 110;
    const popup = this.add.image(CENTER_X, y, gradeKey(grade));
    const scale = GRADE_SCALE; // one scale for all, so descenders don't shrink a word

    // pop in, then float up and fade
    popup.setScale(scale * 0.4);
    this.tweens.add({
      targets: popup,
      scale,
      duration: 160,
      ease: "Back.easeOut",
    });
    this.tweens.add({
      targets: popup,
      y: y - 40,
      alpha: 0,
      delay: 250,
      duration: 650,
      ease: "Sine.easeIn",
      onComplete: () => popup.destroy(),
    });
  }

  // "+1"/"+2" with a coin rises off the right of the landed platform and fades.
  showCoinReward(platform, coins) {
    const x = Math.min(platform.x + this.world.x + platform.width / 2 + 6, WIDTH - 64);
    const y = this.topY + this.cameraTarget - 4;
    const reward = this.add.image(x, y, `eco_reward_${coins}`).setOrigin(0, 0.5);
    const scale = 26 / reward.height;
    reward.setScale(scale * 0.5);
    this.tweens.add({ targets: reward, scale, duration: 140, ease: "Back.easeOut" });
    this.tweens.add({
      targets: reward,
      y: y - 26,
      alpha: 0,
      delay: 120,
      duration: 700,
      ease: "Sine.easeIn",
      onComplete: () => reward.destroy(),
    });
  }

  onTowerCollapse() {
    this.gameOver = true;
    this.collapsed = true;
    this.cameras.main.shake(400, 0.015);
    this.tweens.add({
      targets: this.world,
      y: this.world.y + HEIGHT,
      angle: Phaser.Math.Between(-8, 8),
      duration: 900,
      ease: "Cubic.easeIn",
    });
    this.time.delayedCall(1000, () => this.finishGame());
  }

  // Evil platform: does it touch the hamster? Only its core hurts (EVIL_HIT_*),
  // and only while the hamster's feet are lower than that core's top.
  evilHits(platform) {
    const standY = this.topY - tuning.hamsterOffsetY;
    const reach = (platform.width / 2) * EVIL_HIT_WIDTH + HAMSTER_BODY_HALF_W;
    return (
      Math.abs(platform.x - this.hamsterWorldX()) <= reach &&
      standY - this.hamster.y < platform.artHeight * EVIL_HIT_HEIGHT
    );
  }

  // The evil platform has slid past a hamster standing on the tower: dodged.
  // It keeps going off-screen while the next platform flies in.
  onEvilDodged(platform) {
    this.showFeedback("dodged");
    this.passingEvils.push(platform);
    this.spawnNextPlatform();
  }

  // Touched the evil platform: knocked off the tower.
  onBitten(platform, vy) {
    this.busy = true;
    this.showFeedback("bitten");
    this.fall(platform.direction, vy);
  }

  // Didn't tap in time: the platform hits the hamster and knocks it off the tower.
  onKnockedOff(platform) {
    this.busy = true;
    this.showFeedback("late");
    this.fall(platform.direction, -180); // a little hop as it gets hit
  }

  // Tumbles off the tower from wherever it is, keeping its vertical speed.
  fall(direction, vy) {
    this.gameOver = true;
    this.fallState = {
      vx: direction * FALL_SPEED_X,
      vy,
      spin: direction * 320, // deg/s
      gravity: 2600,
      done: false,
    };
  }

  updateFall(dt) {
    const fall = this.fallState;
    const hamster = this.hamster;
    fall.vy += fall.gravity * dt;
    hamster.x += fall.vx * dt;
    hamster.y += fall.vy * dt;
    hamster.angle += fall.spin * dt;

    if (!fall.done && hamster.y + this.world.y > HEIGHT + 80) {
      fall.done = true;
      this.time.delayedCall(150, () => this.finishGame());
    }
  }

  // Eases the view and the sky toward their targets every frame, so the
  // camera moves smoothly even when blocks land in quick succession.
  updateCamera(delta) {
    const k = 1 - Math.exp(-delta / CAMERA_SMOOTH_TIME);
    this.world.y += (this.cameraTarget - this.world.y) * k;
    if (Math.abs(this.cameraTarget - this.world.y) < 0.05) this.world.y = this.cameraTarget;
    const climb = this.sky.climb + (this.climbTarget - this.sky.climb) * k;
    this.sky.setClimb(Math.abs(this.climbTarget - climb) < 0.05 ? this.climbTarget : climb);
    this.snow?.setSkyTop(this.sky.topRowFor(this.sky.climb));
  }

  finishGame() {
    loseLife();

    const sessions = Number(localStorage.getItem(SESSIONS_KEY) || 0) + 1;
    localStorage.setItem(SESSIONS_KEY, String(sessions));

    const best = Number(localStorage.getItem(BEST_SCORE_KEY) || 0);
    const isNewBest = this.score > best;
    if (isNewBest) {
      localStorage.setItem(BEST_SCORE_KEY, String(this.score));
    }

    this.scene.launch("Result", {
      score: this.score,
      best: isNewBest ? this.score : best,
      isNewBest,
      progressBefore: this.progressStart,
      coinsEarned: this.coinsEarned,
    });
  }

  // Seconds from the tap to the top of the hop, where the hamster is highest.
  jumpPeakTime() {
    const up = Math.sqrt(tuning.jumpHeight);
    const down = Math.sqrt(tuning.jumpHeight - PLATFORM_HEIGHT);
    return (tuning.jumpDuration / 1000) * (up / (up + down));
  }

  // Pauses the game at the perfect moment to tap: a platform exactly one jump
  // away from the tower centre (a tap lands it dead centre), an evil one exactly
  // one rise away (it passes right under the top of the hop).
  checkTutorial() {
    const platform = this.nextPlatform;
    const time = platform.evil ? this.jumpPeakTime() : tuning.jumpDuration / 1000;
    const lead = platform.speed * time;
    const target = this.hamsterWorldX();
    const toCenter = (target - platform.x) * platform.direction;
    if (toCenter > lead) return false;

    platform.x = target - platform.direction * lead;
    this.tutorialPaused = true;
    this.scoreText.setAlpha(1 - FADER_ALPHA); // dimmed like everything under the fader
    this.tutorial = new JumpTutorial(this, {
      hint: TUTORIAL_HINTS[this.tutorialKind],
      container: this.tower,
      lifted: [platform, this.hamster],
      screenOffsetY: this.world.y,
    });
    return true;
  }

  endTutorial() {
    this.tutorialPaused = false;
    this.tutorialKind = null;
    this.tutorial.destroy();
    this.tutorial = null;
    this.scoreText.setAlpha(1);
  }

  update(time, delta) {
    if (!this.nextPlatform) return;
    if (this.tutorialPaused) return; // frozen until the tap
    const dt = Math.min(delta, 50) / 1000; // a stalled tab doesn't teleport the hamster
    this.nextPlatform.update(delta);
    this.passingEvils = this.passingEvils.filter((evil) => {
      evil.update(delta);
      if (Math.abs(evil.x - CENTER_X) < WIDTH) return true;
      evil.destroy();
      return false;
    });
    if (!this.collapsed) this.updateCamera(delta);

    if (this.fallState) {
      this.updateFall(dt);
      return;
    }
    if (this.gameOver) return; // the collapse animates on its own
    this.applySway(delta);

    if (this.jumpState) {
      this.updateJump(dt);
      return;
    }
    if (this.airborne || !this.nextPlatform.moving) return;
    if (this.tutorialKind && this.checkTutorial()) return;

    const platform = this.nextPlatform;
    if (platform.evil) {
      if (this.evilHits(platform)) {
        this.onBitten(platform, -180); // a little hop as it gets hit
      } else if (
        platform.pastCenter(this.hamsterWorldX()) &&
        Math.abs(platform.x - this.hamsterWorldX()) > platform.width / 2 + HAMSTER_BODY_HALF_W
      ) {
        this.onEvilDodged(platform);
      }
      return;
    }

    if (
      this.nextPlatform.touches(
        this.hamsterWorldX(),
        tuning.hamsterHitboxW / 2,
      )
    ) {
      this.onKnockedOff(this.nextPlatform);
    }
  }
}
