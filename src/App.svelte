<script lang="ts">
  import TabBar from '$lib/components/TabBar.svelte';
  import CodeActions from '$lib/components/CodeActions.svelte';
  import Editor from '$lib/components/Editor.svelte';
  import Output from '$lib/components/Output.svelte';
  import BytecodeView from '$lib/components/BytecodeView.svelte';
  import SceneView from '$lib/components/SceneView.svelte';
  import { settings, showBytecode } from '$lib/stores/settings';
  import { files, activeFile } from '$lib/stores/playground';
  import { showScene } from '$lib/roblox/scene';
  import { isEmbed, embedExpandId, embedHostReady, embedTheme } from '$lib/stores/embed';
  import { initTheme, setTheme } from '$lib/utils/theme';
  import { isStandaloneApp } from '$lib/utils/appMode';
  import { loadLuauWasm } from '$lib/luau/wasm';
  import { parseStateFromHash } from '$lib/utils/decode';
  import { initAnalytics } from '$lib/analytics';
  import { derived } from 'svelte/store';
  import { onMount } from 'svelte';

  let mounted = $state(false);
  let runtimeError = $state<string | null>(null);

  // A single-file embed has nothing to put in a tab bar, so the actions float
  // over the editor instead.
  const overlayActions = $derived($isEmbed && Object.keys($files).length === 1);
  const showPreview = $derived(($showScene && !$isEmbed) || $showBytecode);

  function clearUrlHash(): void {
    if (!window.location.hash) return;
    const url = new URL(window.location.href);
    url.hash = '';
    window.history.replaceState(null, '', url.toString());
  }

  // Changing only the hash doesn't reload the page, so reload only when a 
  // new shared state is pasted in.
  onMount(() => {
    const onHashChange = () => {
      if (parseStateFromHash(window.location.hash) !== null) window.location.reload();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  });

  onMount(() => {
    if ($isEmbed) return;
    if (parseStateFromHash(window.location.hash) === null) return;

    const stateChanges = derived([files, activeFile, settings, showBytecode], (values) => values);
    let isFirstEmission = true;
    let unsubscribe: () => void = () => {};

    unsubscribe = stateChanges.subscribe(() => {
      if (isFirstEmission) {
        isFirstEmission = false;
        return;
      }

      clearUrlHash();
      unsubscribe();
    });

    return unsubscribe;
  });

  // Initialize on mount
  $effect(() => {
    if (!mounted) {
      mounted = true;
      
      // In embed mode, apply the embed theme and add body class
      if ($isEmbed) {
        document.body.classList.add('embed-mode');
        const theme = $embedTheme;
        if (theme === 'light' || theme === 'dark') {
          setTheme(theme);
        } else {
          initTheme();
        }
      } else {
        initTheme();
      }

      if (!$isEmbed && !isStandaloneApp() && navigator.onLine) {
        initAnalytics();
      }

      if (typeof WebAssembly === 'undefined') {
        runtimeError = 'This browser does not support WebAssembly. Update Chrome or Android System WebView to run Luau.';
      } else {
        loadLuauWasm().catch((error: unknown) => {
          runtimeError = `Could not start the Luau runtime: ${error instanceof Error ? error.message : String(error)}`;
          console.error('[Luau] Failed to initialize the runtime:', error);
        });
      }
    }
  });
</script>

<div class="flex flex-col h-full bg-(--bg-primary) overflow-hidden">
  {#if !overlayActions}
    <TabBar />
  {/if}
  {#if runtimeError}
    <div role="alert" class="shrink-0 border-b border-amber-500/40 bg-amber-100 px-3 py-2 text-sm text-amber-950">
      {runtimeError}
    </div>
  {/if}
  
  <main class="flex-1 flex flex-col min-h-0 overflow-hidden">
    <!-- Editor and optional previews: stack on phones and sit side by side on larger screens. -->
    <div class="flex-1 min-h-0 overflow-hidden flex flex-col md:flex-row">
      <div class="relative min-w-0 min-h-0 overflow-hidden {showPreview ? 'h-1/2 md:h-full md:flex-1' : 'h-full w-full'}">
        <Editor />
        {#if overlayActions}
          <CodeActions overlay showCopy showOpen showExpand={!!$embedExpandId && $embedHostReady} expandId={$embedExpandId} />
        {/if}
      </div>

      {#if showPreview}
        <div class="h-1/2 min-w-0 min-h-0 overflow-hidden flex flex-col md:h-full md:w-[min(50%,64ch)] md:shrink-0 md:border-l border-(--border-color)">
          {#if $showScene && !$isEmbed}
            <div class="min-h-0 flex-1">
              <SceneView />
            </div>
          {/if}
          {#if $showBytecode}
            <div class="min-h-0 flex-1">
              <BytecodeView />
            </div>
          {/if}
        </div>
      {/if}
    </div>
    
    <!-- Output panel -->
    <Output />
  </main>
</div>

<style>
  /* Ensure the app fills the viewport on mobile */
  :global(html), :global(body), :global(#app) {
    height: 100%;
    overflow: hidden;
  }
  
  /* iOS safe area support */
  @supports (padding-top: env(safe-area-inset-top)) {
    :global(body) {
      padding-top: env(safe-area-inset-top);
      padding-bottom: env(safe-area-inset-bottom);
      padding-left: env(safe-area-inset-left);
      padding-right: env(safe-area-inset-right);
    }
  }
</style>
