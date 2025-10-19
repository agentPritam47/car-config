import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader";
import { EffectComposer, EffectPass, RenderPass, BloomEffect, LUT3DEffect, ToneMappingEffect, ToneMappingMode, BrightnessContrastEffect, SSAOEffect, NormalPass } from "postprocessing";
import { LUTCubeLoader } from "postprocessing";

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

// Add fog to blur distant objects (like the grid)
scene.fog = new THREE.Fog(0x000000, 5, 15);

// Camera setup
const camera = new THREE.PerspectiveCamera(
  35,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, 2.5, 4);

// Renderer setup
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping; // Use postprocessing tone mapping instead
renderer.toneMappingExposure = 1;
document.body.appendChild(renderer.domElement);

// Post-processing setup
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

// Add normal pass for SSAO
const normalPass = new NormalPass(scene, camera);
composer.addPass(normalPass);

// Load LUT texture
const lutLoader = new LUTCubeLoader();
let lutTexture = null;

// Create SSAO effect for ambient occlusion
const ssaoEffect = new SSAOEffect(camera, normalPass.texture, {
  blendFunction: 13, // MULTIPLY blend mode
  samples: 16,
  rings: 40,
  distanceThreshold: 0.6,
  distanceFalloff: 0.1,
  rangeThreshold: 0.0005,
  rangeFalloff: 0.001,
  luminanceInfluence: 0.7,
  radius: 0.15,
  scale: 1,
  bias: 0.025,
  intensity: 1.2,
  color: null,
  resolutionScale: 1
});

// Create tone mapping effect
const toneMappingEffect = new ToneMappingEffect({
  mode: ToneMappingMode.ACES_FILMIC,
  resolution: 256,
  whitePoint: 3.0,
  middleGrey: 0.4,
  minLuminance: 0.01,
  averageLuminance: 0.8,
  adaptationRate: 1.0
});

// Create bloom effect with proper settings
const bloomEffect = new BloomEffect({
  intensity: 1.3,
  luminanceThreshold: 0.2,
  luminanceSmoothing: 0,
  mipmapBlur: true,
});

// Add effects to composer (SSAO + tone mapping + bloom)
composer.addPass(new EffectPass(camera, toneMappingEffect, bloomEffect));

// Load LUT and add LUT effect when ready
lutLoader.load('/F-6800-STD.cube', (texture) => {
  const lutEffect = new LUT3DEffect(texture);
  composer.addPass(new EffectPass(camera, lutEffect));
  console.log("LUT loaded successfully!");
}, undefined, (error) => {
  console.warn("Could not load LUT file:", error);
});

// Function to update loading progress
function updateLoadingProgress() {
  const progress = ((loadingManager.hdriLoaded ? 50 : 0) + 
                   (loadingManager.modelLoaded ? 50 : 0));
  loadingManager.totalProgress = progress;
  
  const progressBar = document.getElementById('progressBar');
  const progressText = document.getElementById('progressText');
  
  if (progressBar) progressBar.style.width = progress + '%';
  if (progressText) progressText.textContent = Math.round(progress) + '%';
  
  // Check if everything is loaded
  if (loadingManager.hdriLoaded && loadingManager.modelLoaded) {
    setTimeout(() => {
      hideLoader();
    }, 500);
  }
}

// Function to hide loader and show scene
function hideLoader() {
  const loader = document.getElementById('loader');
  const canvas = document.querySelector('canvas');
  const header = document.querySelector('.header');
  const configurator = document.querySelector('.configurator');
  const instructions = document.querySelector('.instructions');
  
  // Fade out loader
  if (loader) {
    loader.classList.add('fade-out');
    setTimeout(() => {
      loader.style.display = 'none';
    }, 500);
  }
  
  // Fade in UI elements
  if (canvas) canvas.classList.add('loaded');
  if (header) header.classList.add('loaded');
  if (configurator) configurator.classList.add('loaded');
  if (instructions) instructions.classList.add('loaded');
}

// Load HDRI environment map
const rgbeLoader = new RGBELoader();
rgbeLoader.load(
  "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/brown_photostudio_02_1k.hdr",
  (texture) => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    // scene.background = texture;
    scene.environment = texture;
    
    // Mark HDRI as loaded
    loadingManager.hdriLoaded = true;
    updateLoadingProgress();
    console.log("HDRI loaded successfully!");
  },
  undefined,
  (error) => {
    console.error("Error loading HDRI:", error);
    // Still mark as loaded to not block the experience
    loadingManager.hdriLoaded = true;
    updateLoadingProgress();
  }
);

// Orbit controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.minDistance = 2;
controls.maxDistance = 20;
controls.enableRotate = true;
controls.minPolarAngle = Math.PI / 2.1;
controls.maxPolarAngle = Math.PI / 2.1;

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(5, 10, 5);
directionalLight.castShadow = true;
directionalLight.shadow.camera.near = 0.1;
directionalLight.shadow.camera.far = 50;
directionalLight.shadow.camera.left = -10;
directionalLight.shadow.camera.right = 10;
directionalLight.shadow.camera.top = 10;
directionalLight.shadow.camera.bottom = -10;
directionalLight.shadow.mapSize.width = 2048;
directionalLight.shadow.mapSize.height = 2048;
scene.add(directionalLight);

// Additional fill light
const fillLight = new THREE.DirectionalLight(0x8899ff, 0.3);
fillLight.position.set(-5, 5, -5);
scene.add(fillLight);

// Create ring light setup
function createRingLight() {
  const ringGroup = new THREE.Group();
  
  // Ring light parameters
  const radius = 6;
  const lightCount = 12;
  const lightIntensity = 0.8;
  const lightColor = 0xffffff;
  
  for (let i = 0; i < lightCount; i++) {
    const angle = (i / lightCount) * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    
    // Create point light
    const light = new THREE.PointLight(lightColor, lightIntensity, 15);
    light.position.set(x, 4, z);
    light.castShadow = false; // Disable shadows for ring lights to avoid conflicts
    
    // Create visible light source (optional glowing sphere)
    const lightGeometry = new THREE.SphereGeometry(.1, .1, .1);
    const lightMaterial = new THREE.MeshStandardMaterial({
      color: lightColor,
      emissive: lightColor,
      emissiveIntensity: 5.0,
      // metalness: 0.9,
      roughness: 0.1,
      envMapIntensity: 1.5,
      side: THREE.DoubleSide,
    });
    const lightMesh = new THREE.Mesh(lightGeometry, lightMaterial);
    lightMesh.position.copy(light.position);
    
    ringGroup.add(light);
    ringGroup.add(lightMesh);
  }
  
  return ringGroup;
}

// Add ring light to scene
const ringLight = createRingLight();
scene.add(ringLight);


// Create ring geometry for ground effect
const ringGeometry = new THREE.RingGeometry(0.9, 1, 4, 1);
const ringMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xffffff,
  emissiveIntensity: 2.0,
  roughness: 0,
  metalness: 0,
  side: THREE.DoubleSide,
});
const ringMesh = new THREE.Mesh(ringGeometry, ringMaterial);
ringMesh.scale.set(2, 2, 2);
ringMesh.rotation.x = -Math.PI / 2;
ringMesh.position.y = -0.79; // Slightly above the grid
scene.add(ringMesh);


// Create grid under the car
const gridHelper = new THREE.GridHelper(20, 20, "#333", "#333");
gridHelper.position.y = -0.8;
scene.add(gridHelper);

// Contact shadow (soft shadow under the car)
function createContactShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  // Create radial gradient for soft shadow
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, "rgba(0, 0, 0, 0.5)");
  gradient.addColorStop(0.5, "rgba(0, 0, 0, 0.2)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

const contactShadowTexture = createContactShadow();
const shadowGeometry = new THREE.PlaneGeometry(4, 4);
const shadowMaterial = new THREE.MeshBasicMaterial({
  map: contactShadowTexture,
  transparent: true,
  opacity: 0.6,
  depthWrite: false,
});
const contactShadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
contactShadow.rotation.x = -Math.PI / 2;
contactShadow.position.y = -0.8; // Just above the ground
scene.add(contactShadow);

// Load the 3D model
const loader = new GLTFLoader();

// Setup Draco decoder for compressed models
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath(
  "https://www.gstatic.com/draco/versioned/decoders/1.5.6/"
);
loader.setDRACOLoader(dracoLoader);

let model;
let carBodyParts = []; // Array to store all car body parts

// Loading state
let loadingManager = {
  hdriLoaded: false,
  modelLoaded: false,
  totalProgress: 0
};

// We'll use onBeforeCompile to inject our code into MeshStandardMaterial
// This way we get full PBR lighting while adding our custom sweep effect

// Animation state for color transitions
const colorTransitions = [];
let isTransitioning = false; // Flag to track if animation is in progress

// Background color transition state
let bgTransition = {
  current: new THREE.Color(0x000000),
  target: new THREE.Color(0x000000),
  progress: 1.0
};

// Function to animate color transition
function animateColorTransition() {
  let hasActiveTransitions = false;
  
  colorTransitions.forEach((transition, index) => {
    if (transition.progress < 1.0) {
      hasActiveTransitions = true;
      transition.progress += 0.005; // Slower for visible sweep effect
      if (transition.progress >= 1.0) {
        transition.progress = 1.0;
        // Update current color to target
        transition.material.userData.currentColor.copy(
          transition.material.userData.targetColor
        );
      }

      // Update shader uniforms if shader is compiled
      if (transition.material.userData.shader) {
        transition.material.userData.shader.uniforms.transitionProgress.value =
          transition.progress;
      }
    }
  });
  
  // Animate background color transition
  if (bgTransition.progress < 1.0) {
    hasActiveTransitions = true;
    bgTransition.progress += 0.008; // Slightly faster than car color
    
    if (bgTransition.progress >= 1.0) {
      bgTransition.progress = 1.0;
      bgTransition.current.copy(bgTransition.target);
    }
    
    // Apply eased interpolation
    const easedProgress = easeInOutCubic(bgTransition.progress);
    const currentBgColor = new THREE.Color().lerpColors(
      bgTransition.current,
      bgTransition.target,
      easedProgress
    );
    
    scene.background.copy(currentBgColor);
    scene.fog.color.copy(currentBgColor);
  }
  
  // Update global transition state
  isTransitioning = hasActiveTransitions;
}

// Easing function for smooth transitions
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Function to change car color with transition
function changeCarColor(color) {
  // Prevent color change if animation is in progress
  if (isTransitioning) {
    console.log("Color change blocked - animation in progress");
    return;
  }
  
  if (carBodyParts.length > 0) {
    const newColor = new THREE.Color(color);

    // Set up background color transition
    bgTransition.current.copy(scene.background);
    const bgColor = new THREE.Color(color);
    bgColor.multiplyScalar(0.15); // Make it 15% brightness for subtle effect
    bgTransition.target.copy(bgColor);
    bgTransition.progress = 0.0;

    // Clear previous transitions
    colorTransitions.length = 0;

    carBodyParts.forEach((part) => {
      // Set the target color in userData
      part.material.userData.targetColor.copy(newColor);

      // Start transition animation
      colorTransitions.push({
        material: part.material,
        progress: 0.0,
      });
    });

    // Set transitioning flag
    isTransitioning = true;

    console.log(
      "Color transitioning to:",
      color,
      "- Applied to",
      carBodyParts.length,
      "parts"
    );
  } else {
    console.warn("No car body parts found yet");
  }
}

// Make it globally accessible for UI buttons
window.changeCarColor = changeCarColor;

loader.load(
  "/911-transformed.glb",
  (gltf) => {
    model = gltf.scene;

    // Traverse and find specific parts
    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;

        // Log all mesh names to console for debugging
        console.log("Found mesh:", child.name);

        // Find all car body parts that start with "boot"
        // You can adjust this condition based on your model's naming convention
        if (
          child.name.startsWith("boot") &&
          child.name !== "boot004_0" &&
          child.name !== "boot010_0" &&
          child.name !== "boot_0"
        ) {
          console.log("Found car body part:", child.name);

          // Calculate bounding box for Z-axis range
          child.geometry.computeBoundingBox();
          const bbox = child.geometry.boundingBox;

          // Use MeshStandardMaterial for proper PBR rendering
          const initialColor = new THREE.Color(0x000000); // Black

          const material = new THREE.MeshStandardMaterial({
            color: initialColor,
            metalness: 1,
            roughness: 0,
            envMapIntensity: 1.5,
            side: THREE.DoubleSide,
          });

          // Prevent shader from being cached/recompiled
          material.customProgramCacheKey = () => {
            return "carColorSweep";
          };

          // Store custom data for transitions
          material.userData = {
            currentColor: initialColor.clone(),
            targetColor: initialColor.clone(),
            transitionProgress: 1.0,
            minZ: bbox.min.z,
            maxZ: bbox.max.z,
          };

          // Inject custom shader code for sweep effect
          material.onBeforeCompile = (shader) => {
            // Add custom uniforms
            shader.uniforms.currentColor = {
              value: material.userData.currentColor,
            };
            shader.uniforms.targetColor = {
              value: material.userData.targetColor,
            };
            shader.uniforms.transitionProgress = { value: 1.0 };
            shader.uniforms.minZ = { value: material.userData.minZ };
            shader.uniforms.maxZ = { value: material.userData.maxZ };
            shader.uniforms.time = { value: 0.0 };

            // Add varying for world position
            shader.vertexShader = shader.vertexShader.replace(
              "#include <common>",
              `#include <common>
              varying vec3 vWorldPosition;`
            );

            shader.vertexShader = shader.vertexShader.replace(
              "#include <worldpos_vertex>",
              `#include <worldpos_vertex>
              vWorldPosition = worldPosition.xyz;`
            );

            // Modify fragment shader to apply sweep color effect
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <common>",
              `#include <common>
              varying vec3 vWorldPosition;
              uniform vec3 currentColor;
              uniform vec3 targetColor;
              uniform float transitionProgress;
              uniform float minZ;
              uniform float maxZ;
              uniform float time;
              
              // Simple noise function
              float random(vec2 st) {
                return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
              }
              
              float noise(vec2 st) {
                vec2 i = floor(st);
                vec2 f = fract(st);
                
                float a = random(i);
                float b = random(i + vec2(1.0, 0.0));
                float c = random(i + vec2(0.0, 1.0));
                float d = random(i + vec2(1.0, 1.0));
                
                vec2 u = f * f * (3.0 - 2.0 * f);
                
                return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
              }`
            );

            // Apply color sweep before final output
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <color_fragment>",
              `#include <color_fragment>
              
              // Calculate normalized position along Z axis (front to back)
              float normalizedZ = (maxZ - vWorldPosition.z) / (maxZ - minZ);
              
              // Add noise to the sweep line
              float noiseValue = noise(vWorldPosition.xz * 50.0 + time * 0.1) * 1.0;
              float noisyZ = normalizedZ + noiseValue;
              
              // Create sweep effect from front to back with steps
              float sweepPosition = transitionProgress * 3.5 - 0.5;
              float sweepWidth = 0.3;
              
              // Calculate how much this fragment should transition
              float localProgress = smoothstep(sweepPosition - sweepWidth, sweepPosition, noisyZ);
              
              // Create stepped effect
              float steps = 10.0;
              localProgress = floor(localProgress * steps) / steps;
              
              // Interpolate between current and target color
              vec3 sweepColor = mix(targetColor, currentColor, localProgress);
              
              // Apply to diffuse color
              diffuseColor.rgb = sweepColor;`
            );

            // Store shader reference for updates
            material.userData.shader = shader;
          };

          child.material = material;

          // Add to the array
          carBodyParts.push(child);
        }
      }
    });

    // Center and scale the model
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    // Center the model
    model.position.x = -center.x;
    model.position.y = -box.min.y - 1; // Place on ground
    model.position.z = -center.z;

    model.scale.set(0.7, 0.7, 0.7);

    scene.add(model);
    
    // Mark model as loaded
    loadingManager.modelLoaded = true;
    updateLoadingProgress();
    
    console.log("Model loaded successfully!");
    console.log("Found", carBodyParts.length, "body parts to color");
    console.log("Shader-based color transitions enabled!");
  },
  (progress) => {
    const modelProgress = ((progress.loaded / progress.total) * 50);
    const totalProgress = (loadingManager.hdriLoaded ? 50 : 0) + modelProgress;
    
    const progressBar = document.getElementById('progressBar');
    const progressText = document.getElementById('progressText');
    
    if (progressBar) progressBar.style.width = totalProgress + '%';
    if (progressText) progressText.textContent = Math.round(totalProgress) + '%';
    
    console.log(
      `Loading: ${((progress.loaded / progress.total) * 100).toFixed(2)}%`
    );
  },
  (error) => {
    console.error("Error loading model:", error);
    // Still mark as loaded to not block the experience
    loadingManager.modelLoaded = true;
    updateLoadingProgress();
  }
);

// Handle window resize
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// Animation loop
function animate() {
  requestAnimationFrame(animate);

  // Update controls
  controls.update();

  // Animate color transitions
  animateColorTransition();

  // Update time uniform for noise animation
  const time = performance.now() * 0.001;
  carBodyParts.forEach((part) => {
    if (part.material.userData.shader) {
      part.material.userData.shader.uniforms.time.value = time;
    }
  });

  // Animate ring light rotation
  if (ringLight) {
    ringLight.rotation.y += 0.001;
  }

  // Optional: rotate model slowly
  if (model) {
    // model.rotation.y += 0.005;
  }

  composer.render();
}

animate();
