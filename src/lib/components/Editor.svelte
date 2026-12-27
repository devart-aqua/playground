<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import Button from '$lib/components/Button.svelte';
  import { files, activeFile, updateFile } from '$lib/stores/playground';
  import { get } from 'svelte/store';

  let editorContainer: HTMLDivElement;
  let currentFile = $state('');
  let isLoading = $state(true);
  let editorError = $state<string | null>(null);
  
  // Editor module (dynamically imported)
  let editorModule: typeof import('$lib/editor/setup') | null = null;

  async function initializeEditor(): Promise<void> {
    isLoading = true;
    editorError = null;

    try {
      editorModule = await import('$lib/editor/setup');
      editorModule.createEditor(editorContainer, $files[$activeFile] || '', (content) => {
        if ($activeFile) {
          updateFile($activeFile, content);
        }
      });
      currentFile = $activeFile;
      isLoading = false;

      void editorModule.initLuauTextMate().then(() => {
        editorModule?.refreshLuauLanguage();
      });
    } catch (error) {
      isLoading = false;
      editorError = error instanceof Error ? error.message : String(error);
      console.error('[Editor] Failed to initialize:', error);
    }
  }

  onMount(() => {
    void initializeEditor();
  });

  onDestroy(() => {
    editorModule?.destroyEditor();
  });

  // React to active file changes
  $effect(() => {
    const file = $activeFile;
    if (file && file !== currentFile && editorModule) {
      currentFile = file;
      const content = $files[file] || '';
      editorModule.switchFile(file, content);
    }
  });

  // Snapshot for skeleton - computed once, not reactive
  const initialContent = get(files)[get(activeFile)] ?? '';
  const defaultCodeLines = initialContent.split('\n').map(line => {
    const leading = line.match(/^ */)?.[0]?.length ?? 0;
    return { leading, length: line.length };
  });
</script>

<div class="h-full w-full bg-(--bg-editor) relative" bind:this={editorContainer}>
  {#if editorError}
    <div role="alert" class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-(--bg-editor) p-4 text-sm text-(--text-secondary)">
      <p>Could not load the code editor: {editorError}</p>
      <Button size="sm" variant="secondary" onclick={initializeEditor}>Retry editor</Button>
    </div>
  {/if}
  {#if isLoading}
    <div class="absolute inset-0 flex flex-col py-3 px-2 font-mono md:text-sm text-extended-gray-600 animate-pulse">
      <!-- Fake line numbers + code skeleton -->
      <div class="flex gap-5">
        <div class="flex flex-col items-end opacity-50 select-none">
          {#each defaultCodeLines as _, i}
            <span class="leading-[1.4] pl-1.25 pr-0.75 min-w-5 text-right">{i + 1}</span>
          {/each}
        </div>
        <div class="flex-1 flex flex-col gap-1 pt-0.5">
          {#each defaultCodeLines as line}
            <div
              class="h-[18.4px] md:h-[15.6px] bg-extended-gray-600/10 rounded"
              style="
                margin-left: {line.leading}ch;
                width: {line.length - line.leading}ch;
              "
            ></div>
          {/each}
        </div>
      </div>
    </div>
  {/if}
</div>

