// Grafik-Test: misst einmal (beim ersten Start, unsichtbar im Hintergrund), wie schnell dieses Gerät mit diesem Browser
// eine anspruchsvolle 3D-Szene zeichnet, und wählt danach die Stufe für „Automatisch“: ultra, high, medium oder low.
// Ergebnis in localStorage „vvBench“ (nur auf diesem Gerät). Nichts wird verschickt.
const KEY = 'vvBench', VER = 1;
export const benchResult = () => { try { const b = JSON.parse(localStorage.getItem(KEY) || 'null'); return b?.v === VER ? b : null; } catch (e) { return null; } };
let running = null;
export function runBench() { return running ||= run().finally(() => { running = null; }); }
async function run() {
  const THREE = await import('three');
  const W = 960, H = 540, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  let r; try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }); } catch (e) { return save({ q: 'low', ms: 999, gpu: 'kein WebGL' }); }
  const gl = r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '').slice(0, 120);
  const soft = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
  r.setPixelRatio(1); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const sc = new THREE.Scene(); sc.fog = new THREE.Fog(0xcfe6f7, 50, 600);
  sc.add(new THREE.HemisphereLight(0xdfefff, 0x4a5a3a, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(40, 80, 30); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, far: 300 }); sc.add(sun);
  // Gelände, viele Bäume und Häuser als Instanzen, ein paar Fahrer: ähnlich einer Ultra-Szene
  const ter = new THREE.Mesh(new THREE.PlaneGeometry(800, 800, 160, 160).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6a9a4a })); const p = ter.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * .03) * 4 + Math.cos(p.getZ(i) * .02) * 5); ter.geometry.computeVertexNormals(); ter.receiveShadow = true; sc.add(ter);
  const tree = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.4, 1), new THREE.MeshLambertMaterial({ color: 0x3f7a32 }), 24000), m = new THREE.Matrix4();
  for (let i = 0; i < tree.count; i++) { m.makeTranslation((Math.random() - .5) * 700, 4 + Math.random() * 3, (Math.random() - .5) * 700); tree.setMatrixAt(i, m); } tree.castShadow = true; sc.add(tree);
  const house = new THREE.InstancedMesh(new THREE.BoxGeometry(8, 9, 10), new THREE.MeshStandardMaterial({ color: 0xe8dccb, roughness: .8 }), 1500);
  for (let i = 0; i < house.count; i++) { m.makeTranslation((Math.random() - .5) * 400, 4.5, (Math.random() - .5) * 400); house.setMatrixAt(i, m); } house.castShadow = true; sc.add(house);
  for (let i = 0; i < 40; i++) { const g = new THREE.Mesh(new THREE.TorusKnotGeometry(.6, .2, 128, 16), new THREE.MeshStandardMaterial({ color: 0xff6a3d, metalness: .3, roughness: .4 })); g.position.set((i % 8) * 3 - 12, 1.5, -Math.floor(i / 8) * 4 - 6); g.castShadow = true; sc.add(g); }
  const cam = new THREE.PerspectiveCamera(62, W / H, .1, 1200), px = new Uint8Array(4);
  const frame = k => { cam.position.set(Math.sin(k * .05) * 10, 3, 14 - k * .3); cam.lookAt(0, 1, -40); r.render(sc, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const times = [];
  try {
    for (let k = 0; k < 4; k++) frame(k); // aufwärmen (Shader übersetzen)
    const t0 = performance.now();
    for (let k = 0; k < 40 && performance.now() - t0 < 3500; k++) { const a = performance.now(); frame(k + 4); times.push(performance.now() - a); await new Promise(res => setTimeout(res, 0)); }
  } catch (e) { }
  r.dispose(); try { r.forceContextLoss(); } catch (e) { }
  times.sort((a, b) => a - b); const ms = times.length ? times[Math.floor(times.length / 2)] : 999;
  const mobile = navigator.userAgentData?.mobile || /Android|Mobi|iPad|Tablet/i.test(navigator.userAgent);
  let q = ms < 9 ? 'ultra' : ms < 18 ? 'high' : ms < 34 ? 'medium' : 'low';
  if (soft) q = 'low'; else if (mobile && q === 'ultra') q = 'high'; // Handys werden warm: höchstens „Hoch“
  return save({ q, ms: Math.round(ms * 10) / 10, gpu });
}
function save(b) { const o = { ...b, v: VER, at: Date.now() }; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } return o; }
export const QNAMES = { ultra: 'Ultra (detailreich)', high: 'Hoch', medium: 'Mittel', low: 'Niedrig' };
