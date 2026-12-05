import $ from "jquery";

export function editorField(label, control) {
	return $("<label>", { class: "blog-editor__field" }).append($("<span>", { text: label }), control);
}

export function editorSelect(name, options, selected, placeholder, required = true) {
	const $select = $("<select>", { name, required }).append($("<option>", { value: "", text: placeholder }));
	for (const option of options) {
		$select.append($("<option>", { value: option.id, text: option.name }));
	}
	if (selected != null && !options.some(option => Number(option.id) === selected)) {
		$select.append($("<option>", { value: selected, text: `Unavailable (ID ${selected})` }));
	}
	return $select.val(selected ?? "");
}
