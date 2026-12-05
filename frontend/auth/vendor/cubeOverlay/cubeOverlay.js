import $ from 'jquery';


export class CubeOverlay {
	#active;        // keeps count of how many times start and stop are called. Each start must have a corresponding stop

	constructor (mount = null) {
		this.mount = mount;
		this.element = null;
		this.#active = 0;
	}

	start = async (options = {}) => {
		this.#active ++;
		if (this.#active > 1) return;

		if (!this.element) {
			this.element = $("<div>", {
				class: "loading-overlay d-none",
				"aria-hidden": "true"
			}).appendTo(this.mount ?? "body");
		}

		const overlay = this.element;
		overlay.append(`
			<div class='spinner'>
				<div></div>
				<div></div>
				<div></div>
				<div></div>
				<div></div>
				<div></div>
			</div>
		`);

		const blocking = options.blocking !== false;
		overlay.removeClass ('d-none');

		if (blocking) overlay.removeClass ('non-blocking');
		else overlay.addClass ('non-blocking');

		await new Promise(resolve => {
			requestAnimationFrame(() => {
				if (this.#active > 0) overlay.addClass('show');

				resolve();
			});
		});
	}


	stop = async () => {
		if (this.#active === 0) return;

		this.#active --;
		if (this.#active > 0) return;

		this.element
			.removeClass('show').addClass('d-none non-blocking')
			.empty();
	}
}

const gCubeOverlay = new CubeOverlay ();
export default gCubeOverlay;
