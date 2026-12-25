import { variable, type Variable } from "../variable/variable.ts";
import { fieldsOf, valuesOf, type Field } from "./values.ts";

/** One message per field name. */
export type FormErrors<V> = { [K in keyof V]?: string };

/** What `check` and `send` can give back: a message for each wrong field. false and null count as no message. */
export type FormProblems<V> = { [K in keyof V]?: string | false | null } | void | null | undefined;

export interface FormOptions<V> {
  /** Extra rules, run after the browser's own, such as `required`. Gives a message for each wrong field. */
  check?: (values: V) => FormProblems<V>;
}

export interface Form<V> {
  (element: HTMLFormElement): () => void;
  /** The message of each wrong field, by field name. */
  readonly errors: Variable<FormErrors<V>>;
  /** True while `send` runs. */
  readonly sending: Variable<boolean>;
  /** True once `send` has finished without a problem. */
  readonly sent: Variable<boolean>;
  /** The error `send` threw, or null. */
  readonly failed: Variable<Error | null>;
  /** Checks and sends the form, as its submit button does. */
  submit(): void;
  /** Empties the fields and all the state above. */
  reset(): void;
}

/** Checks a form, sends its values and keeps track of both. Put it on the form with `use={...}`. */
export function form<V extends object = Record<string, any>>(
  send: (values: V) => FormProblems<V> | Promise<FormProblems<V>>,
  { check }: FormOptions<V> = {},
): Form<V> {
  const errors = variable<FormErrors<V>>({});
  const sending = variable(false);
  const sent = variable(false);
  const failed = variable<Error | null>(null);
  let element: HTMLFormElement | null = null;
  // Messages show after the first submit, not while a person types for the first time.
  let isChecking = false;

  function showErrors(form: HTMLFormElement, found: FormErrors<V>): Field | undefined {
    errors.value = found;
    let first: Field | undefined;
    for (const field of fieldsOf(form)) {
      const isWrong = field.name in found;
      if (isWrong) {
        field.setAttribute("aria-invalid", "true");
        first ??= field;
      } else field.removeAttribute("aria-invalid");
    }
    return first;
  }

  function findErrors(form: HTMLFormElement): FormErrors<V> {
    const fromCheck = messagesOf(check?.(valuesOf(form) as V));
    return { ...fromCheck, ...browserErrors<V>(form) };
  }

  async function onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (sending.peek()) return;
    const form = event.currentTarget as HTMLFormElement;
    isChecking = true;
    sent.value = false;
    failed.value = null;
    const wrong = showErrors(form, findErrors(form));
    if (wrong) return wrong.focus();
    sending.value = true;
    try {
      const problems = messagesOf(await send(valuesOf(form) as V));
      sent.value = Object.keys(problems).length === 0;
      showErrors(form, problems)?.focus();
    } catch (error) {
      console.error(error);
      failed.value = error instanceof Error ? error : new Error(String(error));
    } finally {
      sending.value = false;
    }
  }

  /** Only the field that was edited is checked again, so a message from the server stays on the others. */
  function onInput({ target, currentTarget }: Event): void {
    const { name } = target as Field;
    if (!isChecking || !name) return;
    const form = currentTarget as HTMLFormElement;
    const { [name as keyof V]: _old, ...others } = errors.peek();
    const message = findErrors(form)[name as keyof V];
    showErrors(form, (message ? { ...others, [name]: message } : others) as FormErrors<V>);
  }

  function clear(): void {
    isChecking = false;
    sent.value = false;
    failed.value = null;
    if (element) showErrors(element, {});
  }

  /** A field or button named "reset" hides `form.reset`, so the method comes from the prototype. */
  function runOwn(method: "requestSubmit" | "reset"): void {
    if (element) HTMLFormElement.prototype[method].call(element);
  }

  const attachTo = (form: HTMLFormElement): (() => void) => {
    element = form;
    // The messages show in the page, so the browser's own pop-ups are off.
    form.noValidate = true;
    form.addEventListener("submit", onSubmit);
    form.addEventListener("input", onInput);
    form.addEventListener("reset", clear);
    return () => {
      form.removeEventListener("submit", onSubmit);
      form.removeEventListener("input", onInput);
      form.removeEventListener("reset", clear);
      if (element === form) element = null;
    };
  };
  return Object.assign(attachTo, {
    errors,
    sending,
    sent,
    failed,
    submit: () => runOwn("requestSubmit"),
    reset: () => runOwn("reset"),
  });
}

/** The browser's own rules and messages, in the language of the browser. */
function browserErrors<V>(form: HTMLFormElement): FormErrors<V> {
  const wrong = fieldsOf(form).filter((field) => field.validationMessage !== "");
  // Reversed, so the first field of a group, such as radio buttons, gives the message.
  const entries = wrong.reverse().map((field) => [field.name, field.validationMessage]);
  return Object.fromEntries(entries) as FormErrors<V>;
}

function messagesOf<V>(problems: FormProblems<V>): FormErrors<V> {
  const entries = Object.entries(problems ?? {}).filter(([, message]) => message);
  return Object.fromEntries(entries) as FormErrors<V>;
}
