<script lang="ts">
	import "../common.css";
	import "../customization/background.css";
	import { onMount } from "svelte";
	let el: HTMLElement;

	onMount(async () => {
		const { createEditor } = await import("../rete");
		createEditor(el);
	});
</script>

<svelte:head>
	<title>Rete.js + Svelte</title>
	<meta name="description" content="SvelteKit + Rete.js app" />
</svelte:head>

<section>
	<div class="rete" bind:this={el}></div>
</section>

<style>
	section {
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
	}

	:global(.rete) {
		position: relative;
		width: 80vw;
		height: 90vh;
		font-size: 1rem;
		background: white;
		margin: 1em auto;
		border-radius: 1em;
		text-align: left;
		border: 1px solid #cbd0db;
	}
</style>
