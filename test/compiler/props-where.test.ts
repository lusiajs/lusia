import { afterAll, describe, expect, test } from "bun:test";
import { compile } from "#compiler/index.ts";
import { removeVersions, version } from "../runtime/dom/hot/versions.ts";

afterAll(removeVersions);

const forms: Record<string, [head: string, read: string]> = {
  destructured: ["const { tone } =", "tone"],
  "an object": ["const p =", "p.tone"],
};

describe("props() errors name the place of the call in a dev build", () => {
  for (const [form, [head, read]] of Object.entries(forms)) {
    const source = `<p>before</p>
<script>
  import { onAttach, props } from "lusiajs";
  ${head} props(class {
    tone = "info";
  });
  onAttach(() => { ${read} = "warn"; });
</script>
<p>{${read}}</p>`;

    test(`writing a read-only prop, ${form}`, async () => {
      const component = await version(`Where${read.length}`, source);
      const target = document.createElement("div");
      expect(() => component(target)).toThrow(
        /tone is read-only in this component \(.*Where\d\.lusia:4:3\)/,
      );
    });

    test(`a production build has no location, ${form}`, () => {
      expect(compile(source, `${process.cwd()}/Tone.lusia`).code).not.toContain("Tone.lusia:");
    });
  }
});
