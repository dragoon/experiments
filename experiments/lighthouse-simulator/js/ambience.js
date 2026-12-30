import * as THREE from "three";
import { waterHeight } from "./waves.js?v=33";

const loops = ["surf", "wind", "rain", "breakers"];
const cues = ["thunder", "seagull", "pier", "horn"];

export function createAmbience(state, u, { camera, scene }) {
  const toggle = document.getElementById("sound-toggle");
  const volume = document.getElementById("volume");
  if (!window.AudioContext) {
    toggle.hidden = volume.parentElement.hidden = true;
    return () => {};
  }

  const buffers = {}, levels = {};
  const active = new Set();
  const pier = new THREE.Vector3(-5.2, 0, 7.66);
  const channel = new THREE.Vector3(-16, 0, -14);
  const gull = scene.getObjectByName("Pier gull 1");
  const direction = new THREE.Vector3();
  let ctx, master, surfFilter, surfRate, loading, suspendTimer;
  let enabled = false, playing = false;
  let nextGull = 0, nextCreak = 0, nextHorn = 0, lastFlash = 0, nextMix = 0;

  async function load(name) {
    if (buffers[name]) return;
    const url = new URL(`../audio/${name}.mp3`, import.meta.url);
    if (name === "surf") url.search = "v=42";
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load ${name}`);
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    buffers[name] = buffer;
    if (!loops.includes(name)) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const level = levels[name] = ctx.createGain();
    level.gain.value = 0;
    if (name === "surf") {
      surfRate = source.playbackRate;
      surfFilter = ctx.createBiquadFilter();
      surfFilter.type = "lowpass";
      surfFilter.Q.value = -3;
      surfFilter.frequency.value = 3100;
      source.connect(surfFilter).connect(level);
    } else {
      source.connect(level);
    }
    level.connect(master);
    source.start();
    nextMix = 0;
  }

  function sync() {
    if (!ctx) return;
    playing = enabled && !state.paused && !document.hidden;
    clearTimeout(suspendTimer);
    if (playing) {
      ctx.resume().catch(failed);
      nextMix = 0;
    } else {
      // Fade before suspending so both the loop positions and thunder delay freeze.
      suspendTimer = setTimeout(() => ctx.suspend(), 140);
    }
    master.gain.setTargetAtTime(playing ? Number(volume.value) / 100 : 0, ctx.currentTime, .022);
  }

  function failed(error) {
    console.warn("Ambient sound unavailable", error);
    setEnabled(false);
    toggle.title = "Retry ambient sound";
    toggle.setAttribute("aria-label", toggle.title);
  }

  function setEnabled(on) {
    enabled = on;
    toggle.title = enabled ? "Mute ambient sound" : "Turn on ambient sound";
    toggle.setAttribute("aria-label", "Ambient sound");
    toggle.setAttribute("aria-pressed", String(enabled));
    if (enabled) {
      if (!Number(volume.value)) volume.value = 65;
      if (!ctx) {
        try {
          ctx = new AudioContext();
          master = ctx.createGain();
          master.gain.value = 0;
          master.connect(ctx.destination);
        } catch (error) {
          failed(error);
          return;
        }
      }
      nextGull = state.time + 3;
      nextCreak = state.time + 7;
      nextHorn = state.time + 2;
      // Unlock from the click even when the scene is paused.
      if (state.paused) ctx.resume().catch(failed);
      if (!loading) {
        loading = Promise.allSettled([...loops, ...cues].map(load)).then(results => {
          loading = null;
          const failure = results.find(r => r.status === "rejected");
          if (failure) failed(failure.reason);
        });
      }
    } else {
      for (const source of active) source.stop(ctx.currentTime + .12);
      active.clear();
    }
    sync();
  }

  toggle.onclick = () => setEnabled(!enabled);
  volume.oninput = () => {
    const on = Number(volume.value) > 0;
    if (enabled !== on) setEnabled(on);
    else sync();
  };
  document.addEventListener("visibilitychange", sync);

  function pan(position, distant = false) {
    // Project onto the listener's right axis as the camera orbits.
    const bearing = distant ? position : position.clone().sub(camera.position).normalize();
    return .82 * direction.setFromMatrixColumn(camera.matrixWorld, 0).dot(bearing);
  }

  function play(name, level, balance, delay = 0) {
    if (!buffers[name]) return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain(), stereo = ctx.createStereoPanner();
    source.buffer = buffers[name];
    source.playbackRate.value = .92 + Math.random() * .16;
    gain.gain.value = level;
    stereo.pan.value = balance;
    source.connect(gain).connect(stereo).connect(master);
    source.onended = () => active.delete(source);
    active.add(source);
    source.start(ctx.currentTime + delay);
  }

  function mix(name, level, fade = .48) {
    levels[name]?.gain.setTargetAtTime(level, ctx.currentTime, fade);
  }

  return () => {
    const { time } = state;
    const flash = u.flash.value;
    const strike = flash > lastFlash + .1;
    lastFlash = flash;
    if (playing !== (enabled && !state.paused && !document.hidden)) sync();
    if (!playing) return;

    const storm = u.storm.value, rain = u.rain.value, snow = u.snow.value;
    if (time >= nextMix) {
      // The broad wash carries farther than the high splash detail at the waterline.
      const distance = Math.min(camera.position.distanceTo(pier), camera.position.length() - 5);
      const near = 1 - THREE.MathUtils.smoothstep(distance, 3, 24);
      const shelter = Math.max(snow, THREE.MathUtils.smoothstep(u.fog.value, .67, 1));
      const cutoff = (2900 + 10500 * near) * (1 - .48 * shelter);
      surfFilter?.frequency.setTargetAtTime(cutoff, ctx.currentTime, .35);
      surfRate?.setTargetAtTime(.88 + .36 * u.swell.value, ctx.currentTime, .9);

      // Follow the swell beside the jetty and the exposed rocks across the cove.
      const jetty = waterHeight(pier.x, pier.z, time, 1, storm);
      const rocks = waterHeight(3, 6, time, 1, storm);
      const wash = THREE.MathUtils.smoothstep(.6 * jetty + .4 * rocks, -.45, .85);
      const level = .94 - .26 * u.night.value - .28 * snow - .34 * storm;
      mix("surf", level * (.6 + .36 * near) * (.8 + .52 * wash), .18);
      mix("wind", .14 + .18 * rain + .34 * snow + .38 * storm);
      mix("rain", .99 * rain);
      mix("breakers", (.13 + .68 * storm + .2 * rain) * (.72 + .62 * wash), .25);
      nextMix = time + .1;
    }
    if (strike) play("thunder", 1.13, pan(u.flashPosition.value, true), 1.2 + Math.random() * 1.4);
    if (time >= nextGull && gull.material.visible) {
      play("seagull", .19 * (1 - .72 * rain), pan(gull.position));
      nextGull = time + 21 + Math.random() * 22;
    }
    if (time >= nextCreak) {
      play("pier", .36 + .22 * storm, pan(pier));
      nextCreak = time + 15 + Math.random() * 25;
    }
    if (u.fog.value < .82) nextHorn = time + 2;
    else if (time >= nextHorn) {
      play("horn", .32, pan(channel));
      nextHorn = time + 42 + Math.random() * 26;
    }
  };
}
