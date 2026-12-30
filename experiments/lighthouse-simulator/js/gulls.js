import * as THREE from "three";

const { smoothstep, lerp } = THREE.MathUtils;
const speed = .119, period = 4 * Math.PI / speed;

function gullOrbit(t, i, point = new THREE.Vector3()) {
  const a = -.69 + speed * t + i * .13;
  return point.set(-14.25 + 12 * Math.sin(a), 11.3 + Math.sin(i * 2.8) * 1.3 + Math.sin(a * 3.5 + i),
    -6 - 12 * Math.cos(a) + Math.cos(i * 5.1) * .35);
}

// Match the flock's position and velocity at each end of the detour.
function excursion(i, start, end, post) {
  const first = gullOrbit(start, i), last = gullOrbit(end, i);
  const inbound = first.clone().sub(gullOrbit(start - .01, i)).multiplyScalar(8 / .03);
  const outbound = gullOrbit(end + .01, i).sub(last).multiplyScalar(7 / .03);
  const approach = new THREE.CubicBezierCurve3(first, first.clone().add(inbound),
    new THREE.Vector3(post.x - 5, 1.76 + i, 8.7 + 1.45 * i), post);
  const leave = new THREE.CubicBezierCurve3(post, new THREE.Vector3(post.x + 4, 3.4, 10),
    last.clone().sub(outbound), last);
  return { approach, leave };
}

export function createFlight(bird, pose, i) {
  const lands = i < 2;
  const land = 10 + 2.7 * i, depart = 25 + 3.2 * i;
  const post = new THREE.Vector3(i ? -6.1 : -8, 1.18 + .078, 6.64);
  const path = lands && excursion(i, land - 8, depart + 7, post);
  const dir = new THREE.Vector3();
  return time => {
    const t = time % period;
    const phase = time * 1.27 + i * 3.7;
    let rest = 0, braking = 0, launch = 0;
    if (!lands || t < land - 8 || t >= depart + 7) {
      gullOrbit(t, i, bird.position);
      gullOrbit(t + .01, i, dir).sub(bird.position).normalize();
    } else {
      rest = smoothstep(t, land - .12, land + .65) * (1 - smoothstep(t, depart - .62, depart));
      braking = smoothstep(t, land - 1.7, land) * (1 - smoothstep(t, land, land + .45));
      launch = smoothstep(t, depart - .6, depart) * (1 - smoothstep(t, depart, depart + 2.4));
      if (t < land) {
        const f = (t - land + 8) / 8;
        const progress = f + .85 * f * f * (1 - f);
        path.approach.getPoint(progress, bird.position);
        path.approach.getTangent(progress, dir);
        dir.y *= 1 - smoothstep(t, land - .55, land);
      } else if (t < depart) {
        bird.position.copy(post);
        const turn = smoothstep(t, land, land + 1.2) + smoothstep(t, depart - 1.5, depart);
        const yaw = lerp(Math.atan2(5, -2.06 - 1.45 * i), Math.atan2(4, 3.36), turn / 2);
        dir.set(Math.sin(yaw), 0, Math.cos(yaw));
      } else {
        const f = (t - depart) / 7;
        const progress = f - .72 * f * (1 - f) ** 2;
        path.leave.getPoint(progress, bird.position);
        path.leave.getTangent(progress, dir);
        dir.y *= smoothstep(t, depart, depart + .5);
      }
    }
    const glide = .29 * Math.pow(Math.max(0, Math.sin(phase)), 4);
    const strength = Math.max(glide, .49 * braking, .68 * launch);
    const stroke = time * 10.4 + i;
    pose(strength * Math.sin(stroke) + .53 * braking, rest, .42 * strength * Math.cos(stroke));
    const bank = (1 - Math.max(rest, braking, launch)) * (.22 + .14 * Math.sin(time * .85 + i));
    const nod = .13 * rest * Math.pow(Math.max(0, Math.sin(phase)), 8);
    bird.rotation.set(-.55 * dir.y - .19 * braking + nod, Math.atan2(dir.x, dir.z), bank, "YXZ");
  };
}
