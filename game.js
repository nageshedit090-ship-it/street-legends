
import * as THREE from 'three';

// STREET LEGENDS - First playable prototype

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8bb8dc);
scene.fog = new THREE.Fog(0x8bb8dc, 70, 260);

const camera = new THREE.PerspectiveCamera(
  65,
  window.innerWidth / window.innerHeight,
  0.1,
  500
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.getElementById("game").prepend(renderer.domElement);

// Lighting
scene.add(new THREE.HemisphereLight(0xffffff, 0x536477, 2));

const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(-20, 40, 20);
scene.add(sun);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(300, 2000),
  new THREE.MeshStandardMaterial({ color: 0x477448 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.z = -900;
ground.position.y = -0.08;
scene.add(ground);

// Road
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(18, 2000),
  new THREE.MeshStandardMaterial({
    color: 0x30343a,
    roughness: 0.92
  })
);
road.rotation.x = -Math.PI / 2;
road.position.set(0, 0, -900);
scene.add(road);

// Road markings
const stripes = [];

for (let i = 0; i < 40; i++) {
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.025, 3),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  stripe.position.set(0, 0.02, -i * 12);
  scene.add(stripe);
  stripes.push(stripe);
}

// Simple roadside buildings
const buildings = [];

for (let i = 0; i < 35; i++) {
  for (const side of [-1, 1]) {
    const h = 8 + Math.random() * 22;
    const building = new THREE.Mesh(
      new THREE.BoxGeometry(7, h, 8),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(
          0.56 + Math.random() * 0.12,
          0.15,
          0.25 + Math.random() * 0.3
        ),
        roughness: 0.85
      })
    );

    building.position.set(
      side * (16 + Math.random() * 9),
      h / 2,
      -i * 32
    );

    scene.add(building);
    buildings.push(building);
  }
}

// Create car
const car = new THREE.Group();

const bodyMaterial = new THREE.MeshStandardMaterial({
  color: 0xe32619,
  metalness: 0.65,
  roughness: 0.27
});

const body = new THREE.Mesh(
  new THREE.BoxGeometry(2.1, 0.65, 4.2),
  bodyMaterial
);
body.position.y = 0.85;
car.add(body);

// Cabin
const cabin = new THREE.Mesh(
  new THREE.BoxGeometry(1.65, 0.75, 2.0),
  new THREE.MeshStandardMaterial({
    color: 0x152b3b,
    metalness: 0.3,
    roughness: 0.15
  })
);
cabin.position.set(0, 1.48, -0.25);
car.add(cabin);

// Wheels
const wheels = [];

for (const x of [-1.08, 1.08]) {
  for (const z of [-1.35, 1.35]) {
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.43, 0.3, 20),
      new THREE.MeshStandardMaterial({ color: 0x101010 })
    );

    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.48, z);
    car.add(wheel);
    wheels.push(wheel);
  }
}

// Headlights
for (const x of [-0.72, 0.72]) {
  const light = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.15, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  light.position.set(x, 0.9, -2.13);
  car.add(light);
}

car.position.set(0, 0, 0);
scene.add(car);

// Camera
camera.position.set(0, 5, 10);
camera.lookAt(car.position);

// Controls
const input = {
  left: false,
  right: false,
  accelerate: false,
  brake: false
};

function bindButton(id, action) {
  const button = document.getElementById(id);

  button.addEventListener("pointerdown", e => {
    e.preventDefault();
    input[action] = true;
    button.setPointerCapture(e.pointerId);
  });

  const release = () => input[action] = false;

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

bindButton("left", "left");
bindButton("right", "right");
bindButton("accelerate", "accelerate");
bindButton("brake", "brake");

// Keyboard support
window.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft" || e.key === "a") input.left = true;
  if (e.key === "ArrowRight" || e.key === "d") input.right = true;
  if (e.key === "ArrowUp" || e.key === "w") input.accelerate = true;
  if (e.key === "ArrowDown" || e.key === "s") input.brake = true;
});

window.addEventListener("keyup", e => {
  if (["ArrowLeft", "a"].includes(e.key)) input.left = false;
  if (["ArrowRight", "d"].includes(e.key)) input.right = false;
  if (["ArrowUp", "w"].includes(e.key)) input.accelerate = false;
  if (["ArrowDown", "s"].includes(e.key)) input.brake = false;
});

// Driving physics
let speed = 0;
let steering = 0;
const maxSpeed = 55;
const clock = new THREE.Clock();

const speedDisplay = document.getElementById("speed");

function updateGame(dt) {
  if (input.accelerate) {
    speed += 19 * dt;
  } else {
    speed -= 5 * dt;
  }

  if (input.brake) {
    speed -= 30 * dt;
  }

  speed = THREE.MathUtils.clamp(speed, 0, maxSpeed);

  const steeringInput =
    (input.right ? 1 : 0) - (input.left ? 1 : 0);

  steering = THREE.MathUtils.lerp(
    steering,
    steeringInput,
    Math.min(1, dt * 5)
  );

  car.position.x += steering * (speed / maxSpeed) * 10 * dt;
  car.position.x = THREE.MathUtils.clamp(car.position.x, -7, 7);

  car.rotation.y = -steering * 0.15;
  car.rotation.z = -steering * 0.045;

  // Move forward
  car.position.z -= speed * dt;

  // Wheel animation
  wheels.forEach(wheel => {
    wheel.rotation.x += speed * dt * 0.35;
  });

  // Repeat road markings
  stripes.forEach(stripe => {
    let relative = stripe.position.z - car.position.z;
    if (relative > 10) {
      stripe.position.z -= 480;
    }
    if (relative < -480) {
      stripe.position.z += 480;
    }
  });

  // Recycle buildings
  buildings.forEach(building => {
    let relative = building.position.z - car.position.z;
    if (relative > 35) building.position.z -= 1120;
    if (relative < -1100) building.position.z += 1120;
  });

  // Follow camera
  const targetCamera = new THREE.Vector3(
    car.position.x * 0.65,
    4.7,
    car.position.z + 9
  );

  camera.position.lerp(targetCamera, Math.min(1, dt * 4));

  camera.lookAt(
    car.position.x,
    car.position.y + 0.8,
    car.position.z - 5
  );

  speedDisplay.textContent =
    String(Math.round(speed * 3.6)).padStart(3, "0");
}

// Game loop
function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  updateGame(dt);

  renderer.render(scene, camera);
}

animate();

// Responsive screen
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
});

