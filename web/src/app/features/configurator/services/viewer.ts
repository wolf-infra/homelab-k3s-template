import { Injectable, signal } from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { type Colors, U } from '../models/rack';

export type View = 'iso' | 'front' | 'side' | 'top' | 'back';
const VIEWS: Record<View, [number, number, number]> = {
  iso: [-1.25, -2.05, 0.9],
  front: [0, -2.7, 0.2],
  side: [2.7, 0, 0.2],
  back: [0, 2.7, 0.2],
  top: [0, -0.03, 2.7],
}; // times the rack diagonal

/** The 3D view: the rack on the page's own stage, with a soft ground shadow. */
@Injectable()
export class ViewerService {
  private renderer?: THREE.WebGLRenderer;
  private canvas?: HTMLCanvasElement;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 1, 6000);
  private controls?: OrbitControls;
  private readonly sun = new THREE.DirectionalLight(0xffffff, 1.4);
  private readonly ground = new THREE.Mesh(
    new THREE.PlaneGeometry(5000, 5000),
    new THREE.ShadowMaterial({ opacity: 0.14 }),
  );
  // the selected U: a translucent band across the rack
  private readonly pick = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({
      color: 0x2f6beb,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
  );
  private readonly meshes: Record<string, THREE.Mesh> = {};
  private readonly loader = new STLLoader();
  private readonly hidden = new Set<string>();
  private colors: Colors = { frame: '#F3F1EC', panel: '#232427', insert: '#F7F7F4' };
  private band: [first: number, n: number] | null = null;
  private resizeObserver?: ResizeObserver;

  /** Outside size of the visible meshes (mm), null while nothing is shown. */
  readonly size = signal<[number, number, number] | null>(null);
  framed = false;
  view: View = 'iso';

  /** Start rendering on the canvas; `onPick` gets the height (mm) of a click on the rack, or null for a miss. */
  attach(canvas: HTMLCanvasElement, onPick: (z: number | null) => void): void {
    this.canvas = canvas;
    const renderer = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    }));
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.environment = new THREE.PMREMGenerator(renderer).fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    this.scene.environmentIntensity = 0.9;
    this.camera.up.set(0, 0, 1);
    const controls = (this.controls = new OrbitControls(this.camera, canvas));
    controls.enableDamping = true;
    const sun = this.sun;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 8;
    sun.shadow.bias = -0.0004;
    Object.assign(sun.shadow.camera, {
      left: -450,
      right: 450,
      top: 450,
      bottom: -450,
      near: 1,
      far: 4000,
    });
    this.scene.add(sun, sun.target);
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    this.pick.visible = false;
    this.scene.add(this.pick);

    // a click on the rack (not an orbit drag) selects the U under the pointer
    const ray = new THREE.Raycaster();
    let downAt: [number, number] | null = null;
    canvas.addEventListener('pointerdown', (e) => {
      downAt = [e.clientX, e.clientY];
    });
    canvas.addEventListener('pointerup', (e) => {
      if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          -((e.clientY - r.top) / r.height) * 2 + 1,
        ),
        this.camera,
      );
      const hit = ray.intersectObjects(Object.values(this.meshes).filter((m) => m.visible))[0];
      onPick(hit ? hit.point.z : null);
    });
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
    renderer.setAnimationLoop(() => {
      controls.update();
      renderer.render(this.scene, this.camera);
    });
  }

  destroy(): void {
    this.resizeObserver?.disconnect();
    this.renderer?.setAnimationLoop(null);
    this.controls?.dispose();
    for (const g of Object.keys(this.meshes)) this.setMesh(g, null);
    this.renderer?.dispose();
  }

  setMesh(group: string, stl: Uint8Array | null | undefined): void {
    const old = this.meshes[group];
    if (old) {
      this.scene.remove(old);
      old.geometry.dispose();
      delete this.meshes[group];
    }
    if (stl) {
      const geom = this.loader.parse(
        stl.buffer.slice(stl.byteOffset, stl.byteOffset + stl.byteLength) as ArrayBuffer,
      );
      geom.computeVertexNormals();
      const metal = group === 'hardware';
      const m = new THREE.Mesh(
        geom,
        new THREE.MeshStandardMaterial({
          color: this.colorOf(group),
          roughness: metal ? 0.3 : 0.6,
          metalness: metal ? 0.8 : 0,
        }),
      );
      m.castShadow = true;
      m.visible = !this.hidden.has(group);
      this.meshes[group] = m;
      this.scene.add(m);
    }
    this.changed();
  }

  setVisible(group: string, on: boolean): void {
    if (on) this.hidden.delete(group);
    else this.hidden.add(group);
    if (this.meshes[group]) this.meshes[group].visible = on;
    this.changed();
  }

  recolor(colors: Colors): void {
    this.colors = colors;
    for (const [g, m] of Object.entries(this.meshes))
      (m.material as THREE.MeshStandardMaterial).color.set(this.colorOf(g));
  }

  /** Highlight the U from `first` (0-based), `n` high; null hides the band. */
  highlight(band: [number, number] | null): void {
    this.band = band;
    const b = this.bounds('frame');
    if (!band || b.isEmpty()) {
      this.pick.visible = false;
      return;
    }
    const [k, n] = band;
    this.pick.scale.set(b.max.x - b.min.x + 4, b.max.y - b.min.y + 4, n * U - 1);
    this.pick.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (k + n / 2) * U);
    this.pick.visible = true;
  }

  frameCamera(view: View = this.view): void {
    this.view = view;
    const box = this.bounds();
    if (box.isEmpty() || !this.controls) return;
    const c = box.getCenter(new THREE.Vector3()),
      size = box.getSize(new THREE.Vector3()).length();
    const d = VIEWS[view];
    this.controls.target.copy(c);
    this.camera.position.set(c.x + size * d[0], c.y + size * d[1], c.z + size * d[2]);
    this.ground.position.z = box.min.z - 0.3;
    this.sun.position.set(c.x - size * 0.6, c.y - size * 0.9, c.z + size * 2.2);
    this.sun.target.position.copy(c);
    this.framed = true;
  }

  private changed(): void {
    const box = this.bounds();
    const s = box.isEmpty() ? null : box.getSize(new THREE.Vector3());
    this.size.set(s ? [s.x, s.y, s.z] : null);
    this.highlight(this.band);
  }

  private colorOf(group: string): string {
    const c = this.colors;
    return group === 'frame'
      ? c.frame
      : group === 'devices'
        ? '#1A1B1D'
        : group === 'hardware'
          ? '#A3A6AA'
          : group === 'inserts'
            ? c.insert || '#F7F7F4'
            : c.panel;
  }

  private bounds(group?: string): THREE.Box3 {
    const box = new THREE.Box3();
    Object.entries(this.meshes)
      .filter(([g, m]) => m.visible && (!group || g === group))
      .forEach(([, m]) => box.expandByObject(m));
    return box;
  }

  // Keep the rack centred in the space between the two panels on wide screens.
  private resize(): void {
    const canvas = this.canvas!,
      renderer = this.renderer!;
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(h, 1);
    const cs = getComputedStyle(document.documentElement);
    const shift =
      w > 900
        ? (parseFloat(cs.getPropertyValue('--pw-r')) - parseFloat(cs.getPropertyValue('--pw-l'))) /
          2
        : 0;
    this.camera.setViewOffset(w, h, shift, 0, w, h);
    this.camera.updateProjectionMatrix();
  }
}
