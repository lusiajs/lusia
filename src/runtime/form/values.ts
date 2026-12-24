export type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const NOT_FIELDS = new Set(["submit", "button", "reset", "image"]);

/** The fields that are sent: they have a name and are not disabled. */
export function fieldsOf(form: HTMLFormElement): Field[] {
  return ([...form.elements] as Field[]).filter(
    (field) =>
      field.matches("input,select,textarea") &&
      field.name !== "" &&
      !NOT_FIELDS.has(field.type) &&
      !field.matches(":disabled"),
  );
}

/** One value per field name, with the type of its field: a number field gives a number, a checkbox true or false. */
export function valuesOf(form: HTMLFormElement): Record<string, unknown> {
  const byName = Map.groupBy(fieldsOf(form), (field) => field.name);
  return Object.fromEntries([...byName].map(([name, fields]) => [name, valueOf(fields)]));
}

function valueOf(fields: Field[]): unknown {
  const [first] = fields as [Field];
  const inputs = fields as HTMLInputElement[];
  if (first.type === "radio") return inputs.find((input) => input.checked)?.value ?? "";
  if (first.type === "checkbox") {
    if (inputs.length === 1) return inputs[0]!.checked;
    return inputs.filter((input) => input.checked).map((input) => input.value);
  }
  return fields.length === 1 ? singleValue(first) : fields.map(singleValue);
}

function singleValue(field: Field): unknown {
  if (field instanceof HTMLSelectElement && field.multiple) {
    return [...field.selectedOptions].map((option) => option.value);
  }
  if (field.type === "number" || field.type === "range") {
    return field.value === "" ? null : Number(field.value);
  }
  if (field.type === "file") {
    const files = [...((field as HTMLInputElement).files ?? [])];
    return (field as HTMLInputElement).multiple ? files : (files[0] ?? null);
  }
  return field.value;
}
