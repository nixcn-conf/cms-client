<script lang="ts">
	import NProgress from 'nprogress';
	import { navigating } from '$app/state';

	NProgress.configure({ showSpinner: false, minimum: 0.1, easing: 'ease', speed: 300 });

	let timer: ReturnType<typeof setTimeout> | null = null;
	let started = false;

	$effect(() => {
		if (navigating.from !== null || navigating.to !== null) {
			timer = setTimeout(() => {
				NProgress.start();
				started = true;
				timer = null;
			}, 200);
		} else {
			if (timer !== null) {
				clearTimeout(timer);
				timer = null;
			}
			if (started) {
				NProgress.done();
				started = false;
			}
		}

		return () => {
			if (timer !== null) {
				clearTimeout(timer);
				timer = null;
			}
		};
	});
</script>
