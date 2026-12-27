<script lang="ts">
  import { onMount } from 'svelte';
  import {
    AmbientLight,
    BoxGeometry,
    Color,
    DirectionalLight,
    GridHelper,
    Mesh,
    MeshStandardMaterial,
    PerspectiveCamera,
    Scene,
    SRGBColorSpace,
    WebGLRenderer,
  } from 'three';
  import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
  import { sceneParts } from '$lib/roblox/scene';

  let container: HTMLDivElement;
  let renderError = $state<string | null>(null);

  onMount(() => {
    let renderer: WebGLRenderer;

    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true });
    } catch (error) {
      renderError = error instanceof Error
        ? `3D preview unavailable: ${error.message}`
        : '3D preview unavailable: this browser could not create a WebGL context.';
      return;
    }

    const scene = new Scene();
    scene.background = new Color(0x111827);

    const camera = new PerspectiveCamera(55, 1, 0.1, 1000);
    camera.position.set(10, 8, 12);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    scene.add(new AmbientLight(0xffffff, 1.5));
    const keyLight = new DirectionalLight(0xffffff, 2);
    keyLight.position.set(8, 12, 6);
    scene.add(keyLight);
    scene.add(new GridHelper(40, 40, 0x64748b, 0x334155));

    const renderedParts: Mesh[] = [];
    const unsubscribe = sceneParts.subscribe((parts) => {
      for (const mesh of renderedParts) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material.dispose();
      }
      renderedParts.length = 0;

      for (const part of parts) {
        const geometry = new BoxGeometry(
          Math.max(0.01, Math.abs(part.size[0])),
          Math.max(0.01, Math.abs(part.size[1])),
          Math.max(0.01, Math.abs(part.size[2])),
        );
        const material = new MeshStandardMaterial({
          color: new Color(
            Math.min(1, Math.max(0, part.color[0])),
            Math.min(1, Math.max(0, part.color[1])),
            Math.min(1, Math.max(0, part.color[2])),
          ),
          roughness: 0.75,
        });
        const mesh = new Mesh(geometry, material);
        mesh.name = part.name;
        mesh.position.set(...part.position);
        mesh.rotation.set(...part.rotation);
        scene.add(mesh);
        renderedParts.push(mesh);
      }
    });

    function resize(): void {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    }

    let animationFrame = 0;
    function animate(): void {
      animationFrame = window.requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }

    window.addEventListener('resize', resize);
    resize();
    animate();

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener('resize', resize);
      unsubscribe();
      controls.dispose();
      for (const mesh of renderedParts) {
        mesh.geometry.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material.dispose();
      }
      renderer.dispose();
      renderer.domElement.remove();
    };
  });
</script>

<div class="flex h-full min-h-0 flex-col bg-slate-950 text-slate-100">
  <div class="flex h-8 shrink-0 items-center justify-between border-b border-slate-700 px-3 text-xs">
    <span class="font-medium">3D Scene</span>
    <span class="text-slate-400">{ $sceneParts.length } parts · drag to orbit · pinch to zoom</span>
  </div>
  <div class="relative min-h-0 flex-1">
    <div class="absolute inset-0" bind:this={container}></div>
    {#if renderError}
      <div class="absolute inset-0 flex items-center justify-center bg-slate-950/90 p-4 text-center text-sm text-amber-200">
        {renderError} The Luau editor still works, but this browser or device does not support the required WebGL renderer.
      </div>
    {:else if $sceneParts.length === 0}
      <div class="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-400">
        Run a script that parents a Part to <code class="mx-1 rounded bg-slate-800 px-1">workspace</code> to preview it.
      </div>
    {/if}
  </div>
</div>
