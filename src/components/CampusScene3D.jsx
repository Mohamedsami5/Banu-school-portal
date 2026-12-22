import React, { useEffect, useRef, useState } from "react";

function createLimestoneTexture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#c9bfb0";
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const a = Math.random() * 0.08;
    const light = Math.random() > 0.5;
    ctx.fillStyle = light ? `rgba(255,248,236,${a})` : `rgba(80,68,54,${a})`;
    ctx.fillRect(x, y, 2 + Math.random() * 3, 1 + Math.random() * 2);
  }

  ctx.strokeStyle = "rgba(85,72,58,0.12)";
  ctx.lineWidth = 1;
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  return tex;
}

function createPavingTexture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#222938";
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(255,255,255,0.045)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,220,175,0.03)" : "rgba(0,0,0,0.08)";
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

function createBokehTexture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,232,188,0.95)");
  grad.addColorStop(0.35, "rgba(235,178,96,0.45)");
  grad.addColorStop(1, "rgba(235,178,96,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function createSkyMaterial(THREE, variant) {
  const isHero = variant === "hero";
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(isHero ? "#0e1a32" : "#091122") },
      uMid: { value: new THREE.Color(isHero ? "#25395b" : "#182844") },
      uHorizon: { value: new THREE.Color(isHero ? "#c9834b" : "#9e633b") },
      uSunDir: { value: new THREE.Vector3(0.45, 0.16, -0.88).normalize() },
      uSunColor: { value: new THREE.Color("#ffd089") },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.22, 0.85, h));
        float sunAmt = max(dot(normalize(vWorldDir), uSunDir), 0.0);
        col += uSunColor * pow(sunAmt, 14.0) * 0.48;
        col += uSunColor * pow(sunAmt, 140.0) * 0.85;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export default function CampusScene3D({ variant = "login", scrollProgressRef = null, className = "" }) {
  const hostRef = useRef(null);
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return undefined;

    let cancelled = false;
    let rafId = 0;
    let isVisible = true;
    let isTabActive = !document.hidden;
    let renderer = null;
    let scene = null;
    let observer = null;
    const disposables = [];

    const track = (obj) => {
      if (obj) disposables.push(obj);
      return obj;
    };

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobile =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(max-width: 768px)").matches;

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const onPointerMove = (e) => {
      if (isMobile) return;
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointer.tx = nx;
      pointer.ty = ny;
    };

    const onVisibility = () => {
      isTabActive = !document.hidden;
    };

    import("three")
      .then((THREE) => {
        if (cancelled || !hostRef.current) return;

        // Check WebGL availability cleanly
        const testCanvas = document.createElement("canvas");
        const gl =
          testCanvas.getContext("webgl2") ||
          testCanvas.getContext("webgl") ||
          testCanvas.getContext("experimental-webgl");
        if (!gl) return;

        const width = Math.max(container.clientWidth, 1);
        const height = Math.max(container.clientHeight, 1);

        renderer = new THREE.WebGLRenderer({
          antialias: !isMobile,
          alpha: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1 : 1.5));
        renderer.setSize(width, height);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = variant === "hero" ? 1.12 : 1.02;
        if (!isMobile) {
          renderer.shadowMap.enabled = true;
          renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        }
        renderer.domElement.style.display = "block";
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        container.appendChild(renderer.domElement);

        scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(variant === "hero" ? "#1c2a44" : "#121d33", 0.022);

        const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 160);
        const basePos =
          variant === "hero"
            ? { x: -2.4, y: 3.4, z: 22.8 }
            : { x: -3.2, y: 3.2, z: 21.4 };
        const lookAtTarget =
          variant === "hero"
            ? new THREE.Vector3(1.8, 3.0, -3.0)
            : new THREE.Vector3(1.5, 3.1, -3.0);
        camera.position.set(basePos.x, basePos.y, basePos.z);
        camera.lookAt(lookAtTarget);

        // Sky dome
        const skyGeo = track(new THREE.SphereGeometry(95, 24, 16));
        const skyMat = track(createSkyMaterial(THREE, variant));
        scene.add(new THREE.Mesh(skyGeo, skyMat));

        // Lights — golden hour key + twilight hemisphere + warm rim
        const hemi = new THREE.HemisphereLight("#6a8cc0", "#2d2420", 0.85);
        scene.add(hemi);

        const sunLight = new THREE.DirectionalLight("#ffd18f", 2.1);
        sunLight.position.set(22, 12, -16);
        if (!isMobile) {
          sunLight.castShadow = true;
          sunLight.shadow.mapSize.width = 1024;
          sunLight.shadow.mapSize.height = 1024;
          sunLight.shadow.camera.near = 2;
          sunLight.shadow.camera.far = 70;
          sunLight.shadow.camera.left = -22;
          sunLight.shadow.camera.right = 22;
          sunLight.shadow.camera.top = 18;
          sunLight.shadow.camera.bottom = -10;
          sunLight.shadow.bias = -0.0005;
        }
        scene.add(sunLight);

        const fillLight = new THREE.DirectionalLight("#5c85c2", 0.65);
        fillLight.position.set(-16, 8, 14);
        scene.add(fillLight);

        // Shared procedural textures & PBR materials
        const limestoneTex = track(createLimestoneTexture(THREE));
        const pavingTex = track(createPavingTexture(THREE));
        const bokehTex = track(createBokehTexture(THREE));

        const limestoneMat = track(
          new THREE.MeshStandardMaterial({
            map: limestoneTex,
            color: "#d4c8b5",
            roughness: 0.78,
            metalness: 0.04,
          })
        );
        const warmTrimMat = track(
          new THREE.MeshStandardMaterial({
            color: "#a89882",
            roughness: 0.72,
            metalness: 0.06,
          })
        );
        const bronzeMat = track(
          new THREE.MeshStandardMaterial({
            color: "#2c2827",
            roughness: 0.38,
            metalness: 0.72,
          })
        );
        const woodMat = track(
          new THREE.MeshStandardMaterial({
            color: "#5f3e26",
            roughness: 0.68,
            metalness: 0.08,
          })
        );
        const glassMat = track(
          new THREE.MeshStandardMaterial({
            color: "#223452",
            roughness: 0.16,
            metalness: 0.65,
            transparent: true,
            opacity: 0.34,
          })
        );
        const warmWindowMats = [
          track(
            new THREE.MeshStandardMaterial({
              color: "#ffd08a",
              emissive: "#f5a542",
              emissiveIntensity: 1.85,
              roughness: 0.28,
            })
          ),
          track(
            new THREE.MeshStandardMaterial({
              color: "#f2b261",
              emissive: "#e08c2e",
              emissiveIntensity: 1.32,
              roughness: 0.32,
            })
          ),
          track(
            new THREE.MeshStandardMaterial({
              color: "#ffe0a8",
              emissive: "#f5b858",
              emissiveIntensity: 1.6,
              roughness: 0.26,
            })
          ),
        ];

        // Ground plaza
        const ground = new THREE.Mesh(
          track(new THREE.PlaneGeometry(140, 140)),
          track(
            new THREE.MeshStandardMaterial({
              map: pavingTex,
              color: "#2c3445",
              roughness: 0.62,
              metalness: 0.18,
            })
          )
        );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        scene.add(ground);

        // Reflecting courtyard water basin (foreground right-center)
        const poolBorder = new THREE.Mesh(
          track(new THREE.BoxGeometry(10.8, 0.22, 6.2)),
          warmTrimMat
        );
        poolBorder.position.set(2.0, 0.08, 6.6);
        poolBorder.receiveShadow = true;
        scene.add(poolBorder);

        const waterMat = track(
          new THREE.MeshStandardMaterial({
            color: "#16243b",
            emissive: "#2f1e14",
            emissiveIntensity: 0.18,
            roughness: 0.08,
            metalness: 0.92,
          })
        );
        const water = new THREE.Mesh(track(new THREE.PlaneGeometry(10.1, 5.5)), waterMat);
        water.rotation.x = -Math.PI / 2;
        water.position.set(2.0, 0.21, 6.6);
        scene.add(water);

        // Subtle warm water reflection strips aligned beneath glowing wings
        const reflectStripMat = track(
          new THREE.MeshBasicMaterial({
            color: "#f2b05a",
            transparent: true,
            opacity: 0.16,
            depthWrite: false,
          })
        );
        [-2.1, -0.4, 1.3, 3.0, 4.7].forEach((rx, idx) => {
          const strip = new THREE.Mesh(
            track(new THREE.PlaneGeometry(0.9 + (idx % 2) * 0.2, 4.6)),
            reflectStripMat
          );
          strip.rotation.x = -Math.PI / 2;
          strip.position.set(rx, 0.22, 6.6);
          scene.add(strip);
        });

        // Campus architectural group (positioned right-of-center for cinematic composition)
        const campus = new THREE.Group();
        campus.position.set(3.2, 0, -3.2);
        campus.rotation.y = -0.28;
        scene.add(campus);

        // Stepped terrace plinth
        const plinth1 = new THREE.Mesh(track(new THREE.BoxGeometry(20, 0.45, 11)), warmTrimMat);
        plinth1.position.set(0, 0.22, 0.6);
        plinth1.receiveShadow = true;
        campus.add(plinth1);

        const plinth2 = new THREE.Mesh(track(new THREE.BoxGeometry(18.6, 0.35, 9.6)), limestoneMat);
        plinth2.position.set(0, 0.6, 0.2);
        plinth2.receiveShadow = true;
        campus.add(plinth2);

        // Main Academic Block (2-storey contemporary wing)
        const mainCore = new THREE.Mesh(track(new THREE.BoxGeometry(14.8, 6.4, 6.4)), limestoneMat);
        mainCore.position.set(0, 3.95, -0.6);
        mainCore.castShadow = true;
        mainCore.receiveShadow = true;
        campus.add(mainCore);

        // Roof overhangs + parapet
        const midLedge = new THREE.Mesh(track(new THREE.BoxGeometry(16.0, 0.32, 7.6)), warmTrimMat);
        midLedge.position.set(0, 4.05, -0.2);
        midLedge.castShadow = true;
        campus.add(midLedge);

        const roofSlab = new THREE.Mesh(track(new THREE.BoxGeometry(17.2, 0.48, 8.6)), warmTrimMat);
        roofSlab.position.set(0, 7.35, 0.0);
        roofSlab.castShadow = true;
        campus.add(roofSlab);

        const roofSoffit = new THREE.Mesh(track(new THREE.BoxGeometry(16.6, 0.12, 8.0)), woodMat);
        roofSoffit.position.set(0, 7.08, 0.0);
        campus.add(roofSoffit);

        // Architectural colonnade pillars along front facade
        const pillarGeo = track(new THREE.BoxGeometry(0.42, 6.5, 0.56));
        for (let i = -3; i <= 3; i++) {
          const pillar = new THREE.Mesh(pillarGeo, limestoneMat);
          pillar.position.set(i * 2.25, 3.95, 2.75);
          pillar.castShadow = true;
          pillar.receiveShadow = true;
          campus.add(pillar);
        }

        // Recessed glazed bays + glowing warm study rooms (2 floors × 6 bays)
        const bayBackingGeo = track(new THREE.PlaneGeometry(1.72, 2.35));
        const bayGlassGeo = track(new THREE.PlaneGeometry(1.86, 2.5));
        const mullionGeo = track(new THREE.BoxGeometry(0.08, 2.5, 0.12));

        for (let floor = 0; floor < 2; floor++) {
          const wy = floor === 0 ? 2.25 : 5.55;
          for (let col = 0; col < 6; col++) {
            const wx = -5.62 + col * 2.25;
            const litPattern = (floor * 3 + col) % 5 !== 0;

            const backing = new THREE.Mesh(
              bayBackingGeo,
              litPattern ? warmWindowMats[(floor + col) % warmWindowMats.length] : bronzeMat
            );
            backing.position.set(wx, wy, 2.63);
            campus.add(backing);

            const pane = new THREE.Mesh(bayGlassGeo, glassMat);
            pane.position.set(wx, wy, 2.68);
            campus.add(pane);

            const mullion = new THREE.Mesh(mullionGeo, bronzeMat);
            mullion.position.set(wx, wy, 2.7);
            campus.add(mullion);
          }
        }

        // Side Library Atrium Wing (right)
        const wing = new THREE.Mesh(track(new THREE.BoxGeometry(6.2, 4.6, 8.2)), limestoneMat);
        wing.position.set(10.2, 2.95, 1.4);
        wing.castShadow = true;
        wing.receiveShadow = true;
        campus.add(wing);

        const wingRoof = new THREE.Mesh(track(new THREE.BoxGeometry(7.0, 0.4, 9.0)), warmTrimMat);
        wingRoof.position.set(10.2, 5.4, 1.4);
        wingRoof.castShadow = true;
        campus.add(wingRoof);

        const wingGlow = new THREE.Mesh(
          track(new THREE.PlaneGeometry(5.0, 3.3)),
          warmWindowMats[0]
        );
        wingGlow.position.set(10.2, 2.85, 5.53);
        campus.add(wingGlow);

        const wingGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(5.2, 3.5)), glassMat);
        wingGlass.position.set(10.2, 2.85, 5.58);
        campus.add(wingGlass);

        // Vertical timber louver slats on the library wing facade
        const slatGeo = track(new THREE.BoxGeometry(0.1, 3.6, 0.24));
        for (let s = -4; s <= 4; s++) {
          const slat = new THREE.Mesh(slatGeo, woodMat);
          slat.position.set(10.2 + s * 0.56, 2.85, 5.64);
          campus.add(slat);
        }

        // Subtle warm architectural point glow at main entrance & library wing
        const entranceGlow = new THREE.PointLight("#ffb861", 22, 18, 2);
        entranceGlow.position.set(0, 3.2, 4.6);
        campus.add(entranceGlow);

        const wingLight = new THREE.PointLight("#ffad52", 18, 16, 2);
        wingLight.position.set(10.2, 2.8, 7.2);
        campus.add(wingLight);

        // Warm walkway bollards
        const bollardBodyGeo = track(new THREE.CylinderGeometry(0.08, 0.1, 0.85, 8));
        const bollardCapGeo = track(new THREE.CylinderGeometry(0.095, 0.095, 0.16, 8));
        const bollardGlowMat = track(
          new THREE.MeshBasicMaterial({ color: "#ffd591" })
        );
        [
          [-3.8, 6.8],
          [-3.8, 3.6],
          [-3.8, 0.4],
          [7.8, 6.8],
          [7.8, 3.8],
        ].forEach(([bx, bz]) => {
          const post = new THREE.Mesh(bollardBodyGeo, bronzeMat);
          post.position.set(bx, 0.42, bz);
          scene.add(post);

          const cap = new THREE.Mesh(bollardCapGeo, bollardGlowMat);
          cap.position.set(bx, 0.88, bz);
          scene.add(cap);

          if (!isMobile) {
            const p = new THREE.PointLight("#ffbd6b", 2.2, 6, 2);
            p.position.set(bx, 1.05, bz);
            scene.add(p);
          }
        });

        // Natural organic multi-cluster campus trees
        const trunkMat = track(
          new THREE.MeshStandardMaterial({ color: "#3d2f24", roughness: 0.92 })
        );
        const foliageMats = [
          track(new THREE.MeshStandardMaterial({ color: "#2d4530", roughness: 0.86 })),
          track(new THREE.MeshStandardMaterial({ color: "#3a5638", roughness: 0.84 })),
          track(new THREE.MeshStandardMaterial({ color: "#233827", roughness: 0.9 })),
        ];
        const trees = [];

        const makeTree = (x, z, scale = 1) => {
          const g = new THREE.Group();
          g.position.set(x, 0, z);
          const trunk = new THREE.Mesh(
            track(new THREE.CylinderGeometry(0.18 * scale, 0.34 * scale, 2.7 * scale, 7)),
            trunkMat
          );
          trunk.position.y = 1.35 * scale;
          trunk.rotation.z = (Math.random() - 0.5) * 0.08;
          trunk.castShadow = !isMobile;
          g.add(trunk);

          const puffs = [
            [0, 3.4, 0, 1.45],
            [-0.85, 2.9, 0.4, 1.05],
            [0.85, 3.05, -0.35, 1.15],
            [0.2, 4.15, 0.25, 1.0],
            [-0.35, 3.55, -0.75, 0.92],
          ];
          puffs.forEach(([px, py, pz, r], idx) => {
            const puff = new THREE.Mesh(
              track(new THREE.IcosahedronGeometry(r * scale, 1)),
              foliageMats[idx % foliageMats.length]
            );
            puff.position.set(px * scale, py * scale, pz * scale);
            puff.scale.set(1.15, 0.82, 1.05);
            puff.castShadow = !isMobile;
            puff.receiveShadow = true;
            g.add(puff);
          });

          scene.add(g);
          trees.push({ group: g, phase: Math.random() * Math.PI * 2 });
        };

        makeTree(-7.6, -1.8, 1.35);
        makeTree(-10.2, 4.2, 1.1);
        makeTree(1.2, -9.2, 1.45);
        makeTree(14.8, -0.8, 1.45);
        makeTree(13.0, 5.4, 1.05);
        makeTree(-4.2, -10.5, 1.5);
        makeTree(9.2, -10.8, 1.55);

        // Floating golden-hour atmospheric motes / bokeh dust particles
        const particleCount = isMobile ? 45 : 130;
        const pPositions = new Float32Array(particleCount * 3);
        const pSpeeds = new Float32Array(particleCount);
        for (let i = 0; i < particleCount; i++) {
          pPositions[i * 3] = (Math.random() - 0.5) * 32;
          pPositions[i * 3 + 1] = Math.random() * 10 + 0.5;
          pPositions[i * 3 + 2] = (Math.random() - 0.3) * 24 - 2;
          pSpeeds[i] = 0.08 + Math.random() * 0.22;
        }
        const pGeo = track(new THREE.BufferGeometry());
        pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
        const pMat = track(
          new THREE.PointsMaterial({
            map: bokehTex,
            size: isMobile ? 0.24 : 0.3,
            transparent: true,
            opacity: 0.65,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            color: "#ffd694",
          })
        );
        const particles = new THREE.Points(pGeo, pMat);
        scene.add(particles);

        const renderFrame = (elapsed) => {
          pointer.x += (pointer.tx - pointer.x) * 0.04;
          pointer.y += (pointer.ty - pointer.y) * 0.04;

          const scrollP = scrollProgressRef?.current ?? 0;
          const driftX = Math.sin(elapsed * 0.14) * 0.7;
          const driftY = Math.cos(elapsed * 0.18) * 0.2;

          camera.position.x = basePos.x + driftX + pointer.x * 1.1 + scrollP * 4.5;
          camera.position.y = Math.max(1.4, basePos.y + driftY - pointer.y * 0.5 + scrollP * 1.4);
          camera.position.z = basePos.z - scrollP * 4.2;
          camera.lookAt(
            lookAtTarget.x + pointer.x * 0.3,
            lookAtTarget.y - pointer.y * 0.2,
            lookAtTarget.z
          );

          // Gentle tree sway
          for (let i = 0; i < trees.length; i++) {
            const t = trees[i];
            t.group.rotation.z = Math.sin(elapsed * 0.6 + t.phase) * 0.012;
          }

          // Drifting warm pollen/dust motes
          const posAttr = pGeo.getAttribute("position");
          for (let i = 0; i < particleCount; i++) {
            let y = posAttr.getY(i) + pSpeeds[i] * 0.012;
            if (y > 10.5) y = 0.6;
            posAttr.setY(i, y);
            posAttr.setX(i, posAttr.getX(i) + Math.sin(elapsed * 0.35 + i) * 0.002);
          }
          posAttr.needsUpdate = true;

          // Subtle shimmering water highlight
          reflectStripMat.opacity = 0.14 + Math.sin(elapsed * 1.2) * 0.025;

          renderer.render(scene, camera);
        };

        const clock = new THREE.Clock();
        renderFrame(0);
        setWebglReady(true);

        if (!reducedMotion) {
          const animate = () => {
            rafId = window.requestAnimationFrame(animate);
            if (!isVisible || !isTabActive) return;
            renderFrame(clock.getElapsedTime());
          };
          rafId = window.requestAnimationFrame(animate);
        }

        const onResize = () => {
          if (!hostRef.current || !renderer) return;
          const w = Math.max(hostRef.current.clientWidth, 1);
          const h = Math.max(hostRef.current.clientHeight, 1);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
          if (reducedMotion) renderFrame(0);
        };

        window.addEventListener("resize", onResize);
        window.addEventListener("pointermove", onPointerMove, { passive: true });
        document.addEventListener("visibilitychange", onVisibility);

        if ("IntersectionObserver" in window) {
          observer = new IntersectionObserver(
            (entries) => {
              isVisible = entries.some((entry) => entry.isIntersecting);
            },
            { threshold: 0.05 }
          );
          observer.observe(container);
        }

        disposables.push({
          dispose: () => {
            window.removeEventListener("resize", onResize);
            window.removeEventListener("pointermove", onPointerMove);
            document.removeEventListener("visibilitychange", onVisibility);
          },
        });
      })
      .catch(() => {
        // Fallback CSS backdrop remains seamlessly visible
      });

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      disposables.forEach((d) => {
        if (d && typeof d.dispose === "function") d.dispose();
      });
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [variant, scrollProgressRef]);

  return (
    <div
      className={`campus-3d-host${webglReady ? " is-ready" : ""} ${className}`}
      aria-hidden="true"
    >
      <div className="campus-3d-fallback" />
      <div ref={hostRef} className="campus-3d-canvas" />
      <div className="campus-3d-vignette" />
    </div>
  );
}
